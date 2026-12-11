import type { Client } from "@colyseus/core";
import {
  MAX_PARTY_SIZE,
  PARTY_INVITE_TTL_MS,
  PARTY_OFFLINE_GRACE_MS,
  PARTY_OFFLINE_SHOW_MS,
  type ClassId,
  type PartyInfo,
} from "@lumerus/shared";
import type { PlayerState } from "./rooms/schema.js";

/**
 * Parties span rooms: a party survives portals and channel switches, and members on other maps
 * still see each other's health and chat. Everything is keyed by character, never by session,
 * because a map change gives the player a new session in a new room.
 *
 * In-process state, like guilds.ts: a second game process needs this moved to shared presence.
 */

/** Where an online character is right now. Registered by the room they are in. */
export interface PartyPresence {
  client: Client;
  player: PlayerState;
  mapId: string;
  channel?: number;
  /** Whether party members may "go to" this room: open maps and dungeons, never a home or the raid. */
  reachable: boolean;
}

interface Member {
  characterId: string;
  name: string;
  classId: ClassId;
  level: number;
  /** Set while the character is not in any room. */
  offlineSince?: number;
}

interface Party {
  id: string;
  leader: string;
  /** In joining order, so the longest-serving member takes over from a leader who leaves. */
  members: Member[];
  /** What was last sent, so unchanged parties stay quiet. */
  lastSent: string;
}

const online = new Map<string, PartyPresence>();
const parties = new Map<string, Party>();
const memberOf = new Map<string, string>();
const invites = new Map<string, { from: string; fromName: string; at: number }>();
const asks = new Map<string, number>();
let nextId = 1;

const notice = (characterId: string, text: string) => online.get(characterId)?.client.send("notice", { text });

function memberFrom(characterId: string, p: PlayerState): Member {
  return { characterId, name: p.name, classId: p.classId as ClassId, level: p.level };
}

function setPartyTag(characterId: string, partyId: string) {
  const here = online.get(characterId);
  if (here) here.player.partyId = partyId;
}

function info(party: Party): PartyInfo {
  const now = Date.now();
  return {
    id: party.id,
    leader: party.leader,
    members: party.members.map((m) => {
      const here = online.get(m.characterId);
      if (here) {
        // keep the stored copy fresh for when they go offline
        m.name = here.player.name;
        m.level = here.player.level;
      }
      return {
        characterId: m.characterId,
        name: m.name,
        classId: m.classId,
        level: m.level,
        hp: here?.player.hp ?? 0,
        maxHp: here?.player.maxHp ?? 1,
        dead: here?.player.dead ?? false,
        // a map change leaves one room before it enters the next: don't flash "offline" for that
        online: !!here || (m.offlineSince !== undefined && now - m.offlineSince < PARTY_OFFLINE_SHOW_MS),
        mapId: here?.mapId ?? "",
        channel: here?.channel,
      };
    }),
  };
}

/** Send the party to whichever of its members are online, if anything changed (or always, with `force`). */
function push(party: Party, force = false) {
  const data = info(party);
  const key = JSON.stringify(data);
  if (!force && key === party.lastSent) return;
  party.lastSent = key;
  for (const m of party.members) online.get(m.characterId)?.client.send("party_update", { party: data });
}

function clearFor(characterId: string) {
  memberOf.delete(characterId);
  setPartyTag(characterId, "");
  online.get(characterId)?.client.send("party_update", { party: null });
}

function removeMember(party: Party, characterId: string) {
  party.members = party.members.filter((m) => m.characterId !== characterId);
  clearFor(characterId);
  if (party.members.length <= 1) {
    // a party of one is no party
    for (const m of party.members) {
      notice(m.characterId, "Your party has disbanded.");
      clearFor(m.characterId);
    }
    parties.delete(party.id);
    return;
  }
  if (party.leader === characterId) {
    party.leader = party.members.find((m) => m.offlineSince === undefined)?.characterId ?? party.members[0].characterId;
    const leader = party.members.find((m) => m.characterId === party.leader);
    for (const m of party.members) notice(m.characterId, `${leader?.name} now leads the party.`);
  }
  push(party, true);
}

/* ------------------------------------------------------------------ rooms */

/** A character entered a room. Puts them back into their party, and shows any invite still waiting. */
export function partyOnJoin(characterId: string, presence: PartyPresence): void {
  online.set(characterId, presence);
  const party = parties.get(memberOf.get(characterId) ?? "");
  if (party) {
    const me = party.members.find((m) => m.characterId === characterId);
    if (me) delete me.offlineSince;
    presence.player.partyId = party.id;
    push(party, true);
  } else presence.client.send("party_update", { party: null });
  const invite = invites.get(characterId);
  if (invite && Date.now() - invite.at < PARTY_INVITE_TTL_MS) presence.client.send("party_invite", { from: invite.fromName });
}

/** A character left a room. Only drops the entry that room made: on a map change the next room may already have one. */
export function partyOnLeave(characterId: string, client: Client): void {
  const here = online.get(characterId);
  if (!here || here.client !== client) return;
  online.delete(characterId);
  const party = parties.get(memberOf.get(characterId) ?? "");
  const me = party?.members.find((m) => m.characterId === characterId);
  if (me) me.offlineSince = Date.now();
}

/* -------------------------------------------------------------- messages */

export function partyInvite(fromId: string, targetName: string): void {
  const from = online.get(fromId);
  if (!from) return;
  const name = String(targetName ?? "").trim().toLowerCase();
  const targetId = [...online.entries()].find(([, p]) => p.player.name.toLowerCase() === name)?.[0];
  if (!targetId) return notice(fromId, `${targetName} isn't online.`);
  if (targetId === fromId) return notice(fromId, "You can't invite yourself.");
  const party = parties.get(memberOf.get(fromId) ?? "");
  if (party && party.leader !== fromId) return notice(fromId, "Only the party leader can invite.");
  if (party && party.members.length >= MAX_PARTY_SIZE) return notice(fromId, `Your party is full (${MAX_PARTY_SIZE}).`);
  const target = online.get(targetId)!;
  if (memberOf.has(targetId)) return notice(fromId, `${target.player.name} is already in a party.`);
  invites.set(targetId, { from: fromId, fromName: from.player.name, at: Date.now() });
  target.client.send("party_invite", { from: from.player.name });
  notice(fromId, `Invited ${target.player.name} to your party.`);
}

export function partyAccept(characterId: string): void {
  const invite = invites.get(characterId);
  invites.delete(characterId);
  const me = online.get(characterId);
  if (!me) return;
  if (!invite || Date.now() - invite.at > PARTY_INVITE_TTL_MS) return notice(characterId, "That invite has expired.");
  if (memberOf.has(characterId)) partyLeave(characterId);
  let party = parties.get(memberOf.get(invite.from) ?? "");
  if (!party) {
    const leader = online.get(invite.from);
    if (!leader) return notice(characterId, `${invite.fromName} is no longer online.`);
    party = { id: `party_${nextId++}`, leader: invite.from, members: [memberFrom(invite.from, leader.player)], lastSent: "" };
    parties.set(party.id, party);
    memberOf.set(invite.from, party.id);
    setPartyTag(invite.from, party.id);
  }
  if (party.members.length >= MAX_PARTY_SIZE) return notice(characterId, "That party is already full.");
  party.members.push(memberFrom(characterId, me.player));
  memberOf.set(characterId, party.id);
  setPartyTag(characterId, party.id);
  for (const m of party.members) if (m.characterId !== characterId) notice(m.characterId, `${me.player.name} joined the party.`);
  push(party, true);
}

export function partyDecline(characterId: string): void {
  const invite = invites.get(characterId);
  invites.delete(characterId);
  const me = online.get(characterId);
  if (invite && me) notice(invite.from, `${me.player.name} declined your party invite.`);
}

export function partyLeave(characterId: string): void {
  const party = parties.get(memberOf.get(characterId) ?? "");
  if (!party) return;
  const name = party.members.find((m) => m.characterId === characterId)?.name ?? "Someone";
  for (const m of party.members) if (m.characterId !== characterId) notice(m.characterId, `${name} left the party.`);
  removeMember(party, characterId);
}

export function partyKick(leaderId: string, targetId: string): void {
  const party = parties.get(memberOf.get(leaderId) ?? "");
  if (!party || party.leader !== leaderId || targetId === leaderId) return;
  const target = party.members.find((m) => m.characterId === targetId);
  if (!target) return;
  notice(targetId, "You were removed from the party.");
  for (const m of party.members) if (m.characterId !== targetId) notice(m.characterId, `${target.name} was removed from the party.`);
  removeMember(party, targetId);
}

export function partyPromote(leaderId: string, targetId: string): void {
  const party = parties.get(memberOf.get(leaderId) ?? "");
  if (!party || party.leader !== leaderId) return;
  const target = party.members.find((m) => m.characterId === targetId);
  if (!target || targetId === leaderId) return;
  party.leader = targetId;
  for (const m of party.members) notice(m.characterId, `${target.name} now leads the party.`);
  push(party, true);
}

/** Someone in the party finder wants in: tell the poster, who can invite them with one click. */
export function partyAsk(fromId: string, posterId: string): void {
  const from = online.get(fromId);
  const poster = online.get(posterId);
  if (!from || fromId === posterId) return;
  if (!poster) return notice(fromId, "They aren't online right now.");
  const key = `${fromId}>${posterId}`;
  if (Date.now() - (asks.get(key) ?? 0) < 30_000) return notice(fromId, "You already asked. Give them a moment.");
  asks.set(key, Date.now());
  poster.client.send("party_ask", { from: from.player.name, level: from.player.level, classId: from.player.classId });
  notice(fromId, `Asked ${poster.player.name} to invite you.`);
}

/** Party chat reaches members on any map. Returns false when the sender has no party. */
export function partyChat(characterId: string, from: string, text: string): boolean {
  const party = parties.get(memberOf.get(characterId) ?? "");
  if (!party) return false;
  const line = { channel: "party", from, text, at: Date.now() };
  for (const m of party.members) online.get(m.characterId)?.client.send("chat", line);
  return true;
}

/* --------------------------------------------------------------- queries */

/** The party a character is in, or "". */
export function partyIdOf(characterId: string): string {
  return memberOf.get(characterId) ?? "";
}

/** Where a fellow party member is, for "go to". Null unless both are in the same party and the member is online. */
export function partyMemberPresence(characterId: string, memberId: string): PartyPresence | null {
  const partyId = memberOf.get(characterId);
  if (!partyId || memberOf.get(memberId) !== partyId) return null;
  return online.get(memberId) ?? null;
}

/** Where an online character is, if they are online. */
export function presenceOf(characterId: string): PartyPresence | null {
  return online.get(characterId) ?? null;
}

/** Everyone online, wherever they are. */
export function everyoneOnline(): IterableIterator<[string, PartyPresence]> {
  return online.entries();
}

/** An online character by name, ignoring case. */
export function findOnline(name: string): { characterId: string; presence: PartyPresence } | null {
  const want = String(name ?? "").trim().toLowerCase();
  if (!want) return null;
  for (const [characterId, presence] of online) if (presence.player.name.toLowerCase() === want) return { characterId, presence };
  return null;
}

/* ------------------------------------------------------------------ tick */

// health bars, levels and locations, at most twice a second and only when something changed;
// also where offline members are finally dropped and old invites forgotten
setInterval(() => {
  const now = Date.now();
  for (const party of [...parties.values()]) {
    const gone = party.members.filter((m) => m.offlineSince !== undefined && now - m.offlineSince > PARTY_OFFLINE_GRACE_MS);
    for (const m of gone) {
      if (!parties.has(party.id)) break;
      for (const o of party.members) if (o.characterId !== m.characterId) notice(o.characterId, `${m.name} was away too long and left the party.`);
      removeMember(party, m.characterId);
    }
    if (parties.has(party.id)) push(party);
  }
  for (const [id, inv] of invites) if (now - inv.at > PARTY_INVITE_TTL_MS) invites.delete(id);
  for (const [key, at] of asks) if (now - at > 60_000) asks.delete(key);
}, 500).unref();
