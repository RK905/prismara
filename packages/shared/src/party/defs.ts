import type { ClassId } from "../constants.js";

/** Party members near a kill, alive and on the same map, share its XP, shards and quest credit. */
export const PARTY_SHARE_RANGE = 40;
/** Each extra member sharing a kill adds this much to its total XP, so grouping pays more than soloing. */
export const PARTY_XP_BONUS = 0.1;
/** A party's drops can only be picked up by that party for this long, then by anyone. */
export const PARTY_LOOT_LOCK_MS = 30_000;
/** A member who logs off stays in the party this long before they are dropped from it. */
export const PARTY_OFFLINE_GRACE_MS = 5 * 60_000;
/** A member who just left a room shows as offline only after this, so a map change never flickers. */
export const PARTY_OFFLINE_SHOW_MS = 5_000;
export const PARTY_INVITE_TTL_MS = 2 * 60_000;
/** "Go to" a party member: not more often than this, and not within PARTY_GOTO_COMBAT_MS of taking a hit. */
export const PARTY_GOTO_COOLDOWN_MS = 60_000;
export const PARTY_GOTO_COMBAT_MS = 5_000;

export interface PartyMemberInfo {
  characterId: string;
  name: string;
  classId: ClassId;
  level: number;
  hp: number;
  maxHp: number;
  dead: boolean;
  online: boolean;
  mapId: string;
  channel?: number;
}

export interface PartyInfo {
  id: string;
  leader: string;
  /** In the order they joined; the leader is among them. */
  members: PartyMemberInfo[];
}

/** XP (or shards) each of `n` sharers gets from a kill worth `amount`. */
export function partyShare(amount: number, n: number): number {
  if (n <= 1) return amount;
  return Math.ceil((amount * (1 + PARTY_XP_BONUS * (n - 1))) / n);
}
