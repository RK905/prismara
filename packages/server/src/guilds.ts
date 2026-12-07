import type { Prisma } from "@prisma/client";
import type { Client } from "@colyseus/core";
import {
  canInvite,
  canManage,
  donationBlocker,
  donationXp,
  GUILD_CHECKIN_XP,
  GUILD_CREATE_COST,
  GUILD_INVITE_TTL_MS,
  GUILD_MAX_MEMBERS,
  GUILD_NOTICE_MAX,
  guildDay,
  guildLevel,
  guildNameBlocker,
  guildXpForLevel,
  GUILD_MAX_LEVEL,
  sortRoster,
  type ClientMessage,
  type GuildInfo,
  type GuildRole,
  type MapId,
  getMap,
} from "@lumerus/shared";
import { prisma } from "./db.js";
import type { PlayerState } from "./rooms/schema.js";

/**
 * Guilds span rooms: members on different maps share a roster and a chat channel.
 * Every connected character registers here so guild traffic can reach them wherever they are.
 * This is in-process state; it moves to shared presence when a second game process exists.
 */
interface OnlineEntry {
  client: Client;
  player: PlayerState;
  mapId: string;
  guildId: string | null;
  role: GuildRole | null;
}

const online = new Map<string, OnlineEntry>();
const invites = new Map<string, { guildId: string; guildName: string; from: string; at: number }>();

const notice = (client: Client, text: string) => client.send("notice", { text });

/** Called when a character enters a room. Returns their guild name for the nameplate. */
export async function guildOnJoin(characterId: string, client: Client, player: PlayerState, mapId: string): Promise<void> {
  const membership = await prisma.guildMember.findUnique({ where: { characterId }, include: { guild: true } });
  player.guild = membership?.guild.name ?? "";
  online.set(characterId, { client, player, mapId, guildId: membership?.guildId ?? null, role: (membership?.role as GuildRole) ?? null });
  if (membership) await pushGuild(membership.guildId);
  else client.send("guild", { guild: null });
  const invite = invites.get(characterId);
  if (invite && Date.now() - invite.at < GUILD_INVITE_TTL_MS)
    client.send("guild_invite", { guildName: invite.guildName, from: invite.from });
}

/** Called when a character leaves a room. A map transfer joins the new room first, so only drop our own entry. */
export function guildOnLeave(characterId: string, client: Client): void {
  const entry = online.get(characterId);
  if (!entry || entry.client !== client) return;
  online.delete(characterId);
  if (entry.guildId) void pushGuild(entry.guildId);
}

async function buildInfo(guildId: string): Promise<Omit<GuildInfo, "me"> & { raw: Map<string, { role: GuildRole; checkedIn: boolean; donatedToday: number; waitingForReset: boolean }> } | null> {
  const guild = await prisma.guild.findUnique({
    where: { id: guildId },
    include: { members: { include: { character: { select: { name: true, classId: true, level: true } } } } },
  });
  if (!guild) return null;
  const today = guildDay(Date.now());
  const level = guildLevel(guild.xp);
  const raw = new Map<string, { role: GuildRole; checkedIn: boolean; donatedToday: number; waitingForReset: boolean }>();
  const members = guild.members.map((m) => {
    const on = online.get(m.characterId);
    const checkedIn = m.checkInDay === today;
    raw.set(m.characterId, {
      role: m.role as GuildRole,
      checkedIn,
      donatedToday: m.donatedDay === today ? m.donatedToday : 0,
      waitingForReset: !m.founder && guildDay(m.joinedAt.getTime()) >= today,
    });
    return {
      characterId: m.characterId,
      name: m.character.name,
      classId: m.character.classId,
      // a connected member's live level is fresher than the last save
      level: on?.player.level ?? m.character.level,
      role: m.role as GuildRole,
      contribution: m.contribution,
      online: !!on,
      mapId: on?.mapId,
      checkedIn,
    };
  });
  return {
    id: guild.id,
    name: guild.name,
    level,
    xp: guild.xp,
    xpNext: level >= GUILD_MAX_LEVEL ? null : guildXpForLevel(level + 1),
    xpFloor: guildXpForLevel(level),
    funds: guild.funds,
    notice: guild.notice,
    members: sortRoster(members),
    raw,
  };
}

/** Send every connected member a fresh copy of the guild. */
async function pushGuild(guildId: string): Promise<void> {
  const info = await buildInfo(guildId);
  if (!info) return;
  const { raw, ...rest } = info;
  for (const [characterId, me] of raw) {
    const entry = online.get(characterId);
    if (!entry) continue;
    entry.guildId = guildId;
    entry.role = me.role;
    entry.player.guild = rest.name;
    entry.client.send("guild", { guild: { ...rest, me } satisfies GuildInfo });
  }
}

/** A character is no longer in any guild: clear their tag and window. */
function clearMember(characterId: string): void {
  const entry = online.get(characterId);
  if (!entry) return;
  entry.guildId = null;
  entry.role = null;
  entry.player.guild = "";
  entry.client.send("guild", { guild: null });
  // the hall is members only: anyone who leaves or is removed while inside is shown out
  if (entry.mapId === "guild_house") entry.client.send("transfer", { mapId: "solhaven" });
}

/** The guild and role of a connected character, as of the last roster push. */
export function guildSeat(characterId: string): { guildId: string; role: GuildRole } | null {
  const entry = online.get(characterId);
  return entry?.guildId && entry.role ? { guildId: entry.guildId, role: entry.role } : null;
}

function tellGuild(guildId: string, text: string): void {
  for (const entry of online.values()) {
    if (entry.guildId === guildId) entry.client.send("chat", { channel: "guild", from: "Guild", text, at: Date.now() });
  }
}

/** Guild chat reaches members on every map. Returns false if the sender has no guild. */
export function guildChat(characterId: string, from: string, text: string): boolean {
  const guildId = online.get(characterId)?.guildId;
  if (!guildId) return false;
  const at = Date.now();
  for (const entry of online.values()) {
    if (entry.guildId === guildId) entry.client.send("chat", { channel: "guild", from, text, at });
  }
  return true;
}

type GuildMessage = Extract<ClientMessage, { type: `guild_${string}` }>;

export function isGuildMessage(msg: ClientMessage): msg is GuildMessage {
  return msg.type.startsWith("guild_");
}

// One guild action per character at a time, so two quick clicks can't both pass the same check.
const busy = new Set<string>();

/** Saves the character in one transaction with the given writes, and returns their results. */
type Commit = (ops: Prisma.PrismaPromise<unknown>[]) => Promise<unknown[]>;

export async function handleGuildMessage(characterId: string, client: Client, player: PlayerState, msg: GuildMessage, commit: Commit): Promise<void> {
  if (busy.has(characterId)) return;
  busy.add(characterId);
  try {
    await run(characterId, client, player, msg, commit);
  } catch (err) {
    console.error("guild action failed", msg.type, err);
    notice(client, "That guild action failed. Try again.");
  } finally {
    busy.delete(characterId);
  }
}

async function run(characterId: string, client: Client, player: PlayerState, msg: GuildMessage, commit: Commit): Promise<void> {
  const me = await prisma.guildMember.findUnique({ where: { characterId } });
  const role = me?.role as GuildRole | undefined;
  const today = guildDay(Date.now());

  switch (msg.type) {
    case "guild_house": {
      if (!me) return notice(client, "You are not in a guild");
      const from = online.get(characterId)?.mapId;
      if (from === "guild_house") return;
      if (!from || !getMap(from as MapId).safeZone) return notice(client, "Head back to town to visit the guild hall");
      client.send("transfer", { mapId: "guild_house", housingOwnerId: me.guildId });
      return;
    }

    case "guild_info": {
      if (me) await pushGuild(me.guildId);
      else client.send("guild", { guild: null });
      return;
    }

    case "guild_create": {
      if (me) return notice(client, "Leave your guild before founding a new one");
      const name = String(msg.name ?? "").trim();
      const blocker = guildNameBlocker(name);
      if (blocker) return notice(client, blocker);
      if (player.shards < GUILD_CREATE_COST) return notice(client, `Founding a guild costs ${GUILD_CREATE_COST} shards`);
      // SQLite compares case-sensitively; guild names should not differ only by case
      const all = await prisma.guild.findMany({ select: { name: true } });
      if (all.some((g) => g.name.toLowerCase() === name.toLowerCase())) return notice(client, "That guild name is taken");
      // the fee leaves with the guild's creation or not at all
      player.shards -= GUILD_CREATE_COST;
      let guild: { id: string };
      try {
        [guild] = (await commit([prisma.guild.create({ data: { name, members: { create: { characterId, role: "leader", founder: true } } } })])) as [{ id: string }];
      } catch (err) {
        player.shards += GUILD_CREATE_COST;
        throw err;
      }
      invites.delete(characterId);
      await pushGuild(guild.id);
      notice(client, `You founded ${name}`);
      return;
    }

    case "guild_invite": {
      if (!me || !role) return notice(client, "You are not in a guild");
      if (!canInvite(role)) return notice(client, "Only the leader and officers can invite");
      const targetName = String(msg.targetName ?? "").trim().toLowerCase();
      let targetId: string | null = null;
      for (const [id, e] of online) if (e.player.name.toLowerCase() === targetName) targetId = id;
      if (!targetId) return notice(client, "That player is not online");
      if (targetId === characterId) return notice(client, "You can't invite yourself");
      const target = online.get(targetId)!;
      if (target.guildId) return notice(client, `${target.player.name} is already in a guild`);
      const count = await prisma.guildMember.count({ where: { guildId: me.guildId } });
      if (count >= GUILD_MAX_MEMBERS) return notice(client, "Your guild is full");
      const guild = await prisma.guild.findUnique({ where: { id: me.guildId } });
      if (!guild) return;
      invites.set(targetId, { guildId: guild.id, guildName: guild.name, from: player.name, at: Date.now() });
      target.client.send("guild_invite", { guildName: guild.name, from: player.name });
      notice(client, `Invited ${target.player.name} to ${guild.name}`);
      return;
    }

    case "guild_decline": {
      invites.delete(characterId);
      return;
    }

    case "guild_accept": {
      const invite = invites.get(characterId);
      invites.delete(characterId);
      if (!invite || Date.now() - invite.at > GUILD_INVITE_TTL_MS) return notice(client, "That invite has expired");
      if (me) return notice(client, "You are already in a guild");
      const count = await prisma.guildMember.count({ where: { guildId: invite.guildId } });
      if (count === 0) return notice(client, "That guild no longer exists");
      if (count >= GUILD_MAX_MEMBERS) return notice(client, "That guild is full");
      await prisma.guildMember.create({ data: { characterId, guildId: invite.guildId } });
      const entry = online.get(characterId);
      if (entry) entry.guildId = invite.guildId;
      await pushGuild(invite.guildId);
      tellGuild(invite.guildId, `${player.name} joined the guild`);
      return;
    }

    case "guild_leave": {
      if (!me) return;
      const count = await prisma.guildMember.count({ where: { guildId: me.guildId } });
      if (role === "leader" && count > 1) return notice(client, "Pass leadership to someone before you leave");
      if (count <= 1) {
        await prisma.guild.delete({ where: { id: me.guildId } });
        clearMember(characterId);
        notice(client, "Your guild has been disbanded");
        return;
      }
      await prisma.guildMember.delete({ where: { characterId } });
      clearMember(characterId);
      tellGuild(me.guildId, `${player.name} left the guild`);
      await pushGuild(me.guildId);
      return;
    }

    case "guild_kick": {
      if (!me || !role) return;
      const target = await prisma.guildMember.findUnique({ where: { characterId: String(msg.characterId) }, include: { character: { select: { name: true } } } });
      if (!target || target.guildId !== me.guildId) return;
      if (!canManage(role, target.role as GuildRole)) return notice(client, "You can't remove that member");
      await prisma.guildMember.delete({ where: { characterId: target.characterId } });
      const kicked = online.get(target.characterId);
      clearMember(target.characterId);
      if (kicked) notice(kicked.client, "You were removed from the guild");
      tellGuild(me.guildId, `${target.character.name} was removed from the guild`);
      await pushGuild(me.guildId);
      return;
    }

    case "guild_role": {
      if (!me || role !== "leader") return notice(client, "Only the leader can change roles");
      const next = msg.role;
      if (next !== "leader" && next !== "officer" && next !== "member") return;
      const target = await prisma.guildMember.findUnique({ where: { characterId: String(msg.characterId) }, include: { character: { select: { name: true } } } });
      if (!target || target.guildId !== me.guildId || target.characterId === characterId) return;
      if (next === "leader") {
        // there is exactly one leader: handing it over demotes the old one to officer
        await prisma.$transaction([
          prisma.guildMember.update({ where: { characterId: target.characterId }, data: { role: "leader" } }),
          prisma.guildMember.update({ where: { characterId }, data: { role: "officer" } }),
        ]);
        tellGuild(me.guildId, `${target.character.name} is now the guild leader`);
      } else {
        await prisma.guildMember.update({ where: { characterId: target.characterId }, data: { role: next } });
        tellGuild(me.guildId, `${target.character.name} is now ${next === "officer" ? "an officer" : "a member"}`);
      }
      await pushGuild(me.guildId);
      return;
    }

    case "guild_checkin": {
      if (!me) return;
      if (!me.founder && guildDay(me.joinedAt.getTime()) >= today) return notice(client, "You can check in after the next daily reset");
      if (me.checkInDay === today) return notice(client, "You already checked in today");
      await prisma.$transaction([
        prisma.guildMember.update({ where: { characterId }, data: { checkInDay: today, contribution: { increment: GUILD_CHECKIN_XP } } }),
        prisma.guild.update({ where: { id: me.guildId }, data: { xp: { increment: GUILD_CHECKIN_XP } } }),
      ]);
      await pushGuild(me.guildId);
      notice(client, `Checked in: +${GUILD_CHECKIN_XP} contribution`);
      return;
    }

    case "guild_donate": {
      if (!me) return;
      const amount = Number(msg.amount);
      const donatedToday = me.donatedDay === today ? me.donatedToday : 0;
      const waiting = !me.founder && guildDay(me.joinedAt.getTime()) >= today;
      const blocker = donationBlocker(amount, Math.floor(player.shards), donatedToday, waiting);
      if (blocker) return notice(client, blocker);
      const before = await prisma.guild.findUnique({ where: { id: me.guildId }, select: { xp: true } });
      const gained = donationXp(amount);
      // the shards leave the character in the same write that credits the guild
      player.shards -= amount;
      try {
        await commit([
          prisma.guildMember.update({
            where: { characterId },
            data: { donatedDay: today, donatedToday: donatedToday + amount, contribution: { increment: gained } },
          }),
          prisma.guild.update({ where: { id: me.guildId }, data: { funds: { increment: amount }, xp: { increment: gained } } }),
        ]);
      } catch (err) {
        player.shards += amount;
        throw err;
      }
      if (before && guildLevel(before.xp + gained) > guildLevel(before.xp))
        tellGuild(me.guildId, `The guild reached level ${guildLevel(before.xp + gained)}!`);
      await pushGuild(me.guildId);
      notice(client, `Donated ${amount} shards: +${gained} contribution`);
      return;
    }

    case "guild_notice": {
      if (!me || !role || !canInvite(role)) return notice(client, "Only the leader and officers can set the notice");
      const text = String(msg.text ?? "").replace(/\s+/g, " ").trim().slice(0, GUILD_NOTICE_MAX);
      await prisma.guild.update({ where: { id: me.guildId }, data: { notice: text } });
      await pushGuild(me.guildId);
      return;
    }
  }
}
