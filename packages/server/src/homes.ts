import { HOME_PASS_MS, isHomeDoor, type HomeDoor } from "@lumerus/shared";
import { prisma } from "./db.js";
import { guildSeat } from "./guilds.js";
import { findOnline, partyIdOf, presenceOf } from "./parties.js";

/**
 * Visiting each other's Homesteads. The owner sets a door (locked, friends or open); an invite
 * lets one friend in for a while whatever the door says. Passes live in memory, like parties:
 * a restart forgets them, and the friend is simply invited again.
 */

/** owner → guest → when the pass runs out */
const passes = new Map<string, Map<string, number>>();

export function grantPass(ownerId: string, guestId: string): void {
  let mine = passes.get(ownerId);
  if (!mine) passes.set(ownerId, (mine = new Map()));
  mine.set(guestId, Date.now() + HOME_PASS_MS);
}

function hasPass(ownerId: string, guestId: string): boolean {
  return (passes.get(ownerId)?.get(guestId) ?? 0) > Date.now();
}

export async function homeOwner(ownerId: string): Promise<{ id: string; name: string; door: HomeDoor } | null> {
  const c = await prisma.character.findUnique({ where: { id: ownerId }, select: { id: true, name: true, homeDoor: true } });
  return c ? { id: c.id, name: c.name, door: isHomeDoor(c.homeDoor) ? c.homeDoor : "friends" } : null;
}

/** A home's owner by character name: online first (any case), then the database. */
export async function homeOwnerByName(name: string): Promise<{ id: string; name: string; door: HomeDoor } | null> {
  const here = findOnline(name);
  if (here) return homeOwner(here.characterId);
  const c = await prisma.character.findUnique({ where: { name: String(name ?? "").trim() }, select: { id: true } });
  return c ? homeOwner(c.id) : null;
}

export async function setDoor(ownerId: string, door: HomeDoor): Promise<void> {
  await prisma.character.update({ where: { id: ownerId }, data: { homeDoor: door } });
}

async function sameGuild(a: string, b: string): Promise<boolean> {
  const sa = guildSeat(a);
  const sb = guildSeat(b);
  if (sa && sb) return sa.guildId === sb.guildId;
  const rows = await prisma.guildMember.findMany({ where: { characterId: { in: [a, b] } }, select: { characterId: true, guildId: true } });
  return rows.length === 2 && rows[0].guildId === rows[1].guildId;
}

/** Null if the guest may come in, otherwise the reason they can't. */
export async function visitRefusal(ownerId: string, guestId: string): Promise<string | null> {
  if (ownerId === guestId) return null;
  const owner = await homeOwner(ownerId);
  if (!owner) return "That home doesn't exist.";
  if (hasPass(ownerId, guestId)) return null;
  if (owner.door === "open") return null;
  if (owner.door === "locked") return `${owner.name}'s home is locked. Ask them for an invite.`;
  const party = partyIdOf(ownerId);
  if (party && party === partyIdOf(guestId)) return null;
  if (await sameGuild(ownerId, guestId)) return null;
  return `Only ${owner.name}'s party, guild and invited friends can visit. Ask them for an invite.`;
}

/** Invite someone online to your home: they get a pass, and a prompt to come over. */
export function homeInvite(ownerId: string, targetName: string): string {
  const owner = presenceOf(ownerId);
  const target = findOnline(targetName);
  if (!owner) return "";
  if (!target) return `${String(targetName ?? "").trim() || "They"} isn't online.`;
  if (target.characterId === ownerId) return "That's you! Your home is always open to you.";
  grantPass(ownerId, target.characterId);
  target.presence.client.send("home_invite", { ownerId, from: owner.player.name });
  return `Invited ${target.presence.player.name} to your home.`;
}

/** Tell the owner, if they're online, that someone has come by. */
export function tellOwner(ownerId: string, text: string): void {
  presenceOf(ownerId)?.client.send("notice", { text });
}

// forget passes that have run out
setInterval(() => {
  const now = Date.now();
  for (const [owner, guests] of passes) {
    for (const [guest, until] of guests) if (until <= now) guests.delete(guest);
    if (!guests.size) passes.delete(owner);
  }
}, 60_000).unref();

export function revokePass(ownerId: string, guestId: string): void {
  passes.get(ownerId)?.delete(guestId);
}
