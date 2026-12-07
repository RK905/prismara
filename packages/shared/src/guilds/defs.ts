/** Guild rules shared by the server (which enforces them) and the client (which explains them). */

export type GuildRole = "leader" | "officer" | "member";

export const GUILD_CREATE_COST = 500;
export const GUILD_MAX_MEMBERS = 30;
export const GUILD_MAX_LEVEL = 10;
export const GUILD_NOTICE_MAX = 140;
/** Donations come in fixed steps so the daily cap is easy to reason about. */
export const GUILD_DONATION_STEP = 100;
export const GUILD_DONATION_DAILY_CAP = 500;
export const GUILD_CHECKIN_XP = 10;
export const GUILD_INVITE_TTL_MS = 2 * 60 * 1000;

export const ROLE_LABELS: Record<GuildRole, string> = { leader: "Leader", officer: "Officer", member: "Member" };
const ROLE_RANK: Record<GuildRole, number> = { leader: 2, officer: 1, member: 0 };

export interface GuildMemberInfo {
  characterId: string;
  name: string;
  classId: string;
  level: number;
  role: GuildRole;
  contribution: number;
  online: boolean;
  /** Where they are, when online. */
  mapId?: string;
  checkedIn: boolean;
}

export interface GuildInfo {
  id: string;
  name: string;
  level: number;
  xp: number;
  /** Total XP needed for the next level, or null at the cap. */
  xpNext: number | null;
  /** XP at which the current level started. */
  xpFloor: number;
  funds: number;
  notice: string;
  members: GuildMemberInfo[];
  /** About the player this was sent to. */
  me: { role: GuildRole; checkedIn: boolean; donatedToday: number; waitingForReset: boolean };
}

/** Days since the epoch in UTC. Daily guild actions reset when this changes. */
export function guildDay(ms: number): number {
  return Math.floor(ms / 86_400_000);
}

/** Milliseconds until the next daily reset. */
export function msToGuildReset(ms: number): number {
  return (guildDay(ms) + 1) * 86_400_000 - ms;
}

/** Total XP needed to reach `level`. Level 1 is free. */
export function guildXpForLevel(level: number): number {
  const n = Math.max(0, level - 1);
  return 100 * n * n;
}

export function guildLevel(xp: number): number {
  let level = 1;
  while (level < GUILD_MAX_LEVEL && xp >= guildXpForLevel(level + 1)) level++;
  return level;
}

/** Guild XP earned by a donation: a tenth of the shards given. */
export function donationXp(amount: number): number {
  return Math.floor(amount / 10);
}

/** Why a name can't be used, or null if it is fine. */
export function guildNameBlocker(raw: string): string | null {
  const name = raw.trim();
  if (name.length < 3) return "A guild name needs at least 3 characters";
  if (name.length > 20) return "A guild name can be at most 20 characters";
  if (!/^[A-Za-z][A-Za-z0-9 ]*$/.test(name)) return "Use letters, numbers and spaces, starting with a letter";
  if (/ {2,}/.test(name)) return "Use single spaces between words";
  return null;
}

/** Leaders manage everyone; officers manage members. Nobody manages themselves or a peer. */
export function canManage(actor: GuildRole, target: GuildRole): boolean {
  return ROLE_RANK[actor] > ROLE_RANK[target];
}

export function canInvite(role: GuildRole): boolean {
  return role !== "member";
}

/** Why a donation is refused, or null. `donatedToday` is what this member already gave since the reset. */
export function donationBlocker(amount: number, shards: number, donatedToday: number, waitingForReset: boolean): string | null {
  if (waitingForReset) return "You can donate after the next daily reset";
  if (!Number.isInteger(amount) || amount <= 0 || amount % GUILD_DONATION_STEP !== 0)
    return `Donations come in steps of ${GUILD_DONATION_STEP}`;
  if (donatedToday + amount > GUILD_DONATION_DAILY_CAP) return "That is over today's donation cap";
  if (shards < amount) return "Not enough shards";
  return null;
}

export function sortRoster(members: GuildMemberInfo[]): GuildMemberInfo[] {
  return [...members].sort(
    (a, b) =>
      ROLE_RANK[b.role] - ROLE_RANK[a.role] ||
      Number(b.online) - Number(a.online) ||
      b.contribution - a.contribution ||
      a.name.localeCompare(b.name)
  );
}
