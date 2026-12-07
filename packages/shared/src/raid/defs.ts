import type { MapId } from "../constants.js";

/**
 * Glass Cathedral, the one raid. A room holds exactly RAID_SIZE players; it will not start
 * with fewer. Trash does not respawn, a wipe resets the instance, and a clear is paid once
 * per character per ISO week.
 */
export const RAID_ID = "glass_cathedral";
export const RAID_MAP: MapId = "glass_cathedral";
export const RAID_SIZE = 10;
export const RAID_BOSS = "glass_seraph";
export const RAID_COUNTDOWN_MS = 5000;
/** Sigils a clear pays. Sigils buy core shards and nothing else. */
export const RAID_SIGILS_PER_CLEAR = 3;

export const isRaidMap = (mapId: string) => mapId === RAID_MAP;

/** Where the sealed gates stand, and the room the boss is fought in. Shared so the map and the room agree. */
export const RAID_LAYOUT = {
  gateA: { x0: 22, x1: 26, y0: 2, y1: 5, z: 16 },
  gateB: { x0: 22, x1: 26, y0: 2, y1: 5, z: 44 },
  gateBlock: 7,
  sanctum: { x0: 7, x1: 41, z0: 45, z1: 73 },
  boss: { x: 24.5, y: 2, z: 60.5 },
  /** The four lit circles Requiem leaves safe, one at a time. */
  safeSpots: [
    { x: 14.5, z: 52.5 },
    { x: 34.5, z: 52.5 },
    { x: 14.5, z: 68.5 },
    { x: 34.5, z: 68.5 },
  ],
} as const;

/* -------------------------------------------------------------- telegraphs */

/** Telegraph kinds 1–3 belong to dungeon bosses. The Seraph uses these three. */
export const TELEGRAPH_LANCE = 4;
export const TELEGRAPH_SHATTER = 5;
export const TELEGRAPH_REQUIEM = 6;

export const RAID_ATTACKS = {
  /** A beam from the boss through one player. Step sideways. */
  lance: { windupMs: 1500, length: 28, halfWidth: 1.4, mul: 2.2 },
  /** Circles under several players. Spread out and step off. */
  shatter: { windupMs: 1700, radius: 3, targets: 4, mul: 1.8 },
  /** The whole sanctum burns except one lit circle. Run to it. */
  requiem: { windupMs: 4500, safeRadius: 5, mul: 10 },
} as const;

export type RaidPhase = "gathering" | "countdown" | "trash" | "boss" | "wipe" | "cleared";

/** What the room tells everyone whenever the raid's state changes. */
export interface RaidStatus {
  phase: RaidPhase;
  players: number;
  need: number;
  /** Countdown end, epoch ms. */
  startAt?: number;
  trashLeft: number;
  attempt: number;
}

/** A player's own numbers for the run. Sent only to that player; there is no ladder. */
export interface RaidRecap {
  durationMs: number;
  attempts: number;
  damage: number;
  taken: number;
  deaths: number;
  /** Share of the raid's total damage, 0..1. */
  share: number;
  sigils: number;
  /** False when this character had already cleared this week. */
  paid: boolean;
}

/** ISO 8601 week id, e.g. "2026-W49". Weeks start on Monday, in UTC. */
export function isoWeek(at: number | Date = Date.now()): string {
  const d = new Date(at);
  const day = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  // the Thursday of this week decides which year the week belongs to
  const dow = day.getUTCDay() || 7;
  day.setUTCDate(day.getUTCDate() + 4 - dow);
  const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((day.getTime() - yearStart) / 86_400_000 + 1) / 7);
  return `${day.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/* ------------------------------------------------------------- core shards */

export type CoreFamily = "edge" | "bastion" | "tide";

export const CORE_SLOTS = 4;
export const CORE_SET_SIZE = 3;

export interface CoreDef {
  id: string;
  name: string;
  family: CoreFamily;
  /** Price in sigils. */
  cost: number;
  desc: string;
}

export const CORE_FAMILIES: Record<CoreFamily, { name: string; set: string; color: string }> = {
  edge: { name: "Edge", set: "All skill damage +6%", color: "#ff7a6b" },
  bastion: { name: "Bastion", set: "Damage taken −8%", color: "#7fb4ff" },
  tide: { name: "Tide", set: "Critical hits deal +15%", color: "#6fe0c0" },
};

export const CORES: Record<string, CoreDef> = {
  edge_first: { id: "edge_first", name: "Opening Edge", family: "edge", cost: 2, desc: "Your 1st skill deals +15% damage." },
  edge_second: { id: "edge_second", name: "Second Edge", family: "edge", cost: 2, desc: "Your 2nd skill deals +12% damage." },
  edge_third: { id: "edge_third", name: "Closing Edge", family: "edge", cost: 2, desc: "Your 3rd skill deals +12% damage." },
  bastion_ward: { id: "bastion_ward", name: "Glass Ward", family: "bastion", cost: 2, desc: "Take 6% less damage." },
  bastion_mend: { id: "bastion_mend", name: "Mending Pane", family: "bastion", cost: 2, desc: "A kill heals 5% of your max HP." },
  bastion_vigor: { id: "bastion_vigor", name: "Quiet Vigor", family: "bastion", cost: 2, desc: "HP regenerates twice as fast." },
  tide_flow: { id: "tide_flow", name: "Flowing Light", family: "tide", cost: 2, desc: "A kill restores 20 SP." },
  tide_spark: { id: "tide_spark", name: "Bright Spark", family: "tide", cost: 2, desc: "A critical hit restores 6 EP." },
  tide_stream: { id: "tide_stream", name: "Steady Stream", family: "tide", cost: 2, desc: "SP regenerates 20% faster." },
};

export interface CoreState {
  owned: string[];
  /** CORE_SLOTS entries; an empty slot is null. A core can sit in one slot only. */
  slots: (string | null)[];
}

export function normalizeCores(raw: Partial<CoreState> | null | undefined): CoreState {
  const owned = [...new Set((raw?.owned ?? []).filter((id) => CORES[id]))];
  const seen = new Set<string>();
  const slots = Array.from({ length: CORE_SLOTS }, (_, i) => {
    const id = raw?.slots?.[i];
    if (!id || !owned.includes(id) || seen.has(id)) return null;
    seen.add(id);
    return id;
  });
  return { owned, slots };
}

/** The family that has CORE_SET_SIZE cores equipped, if any. Four slots, so at most one. */
export function coreSet(slots: (string | null)[]): CoreFamily | null {
  const n: Record<string, number> = {};
  for (const id of slots) {
    const f = id ? CORES[id]?.family : undefined;
    if (f) n[f] = (n[f] || 0) + 1;
  }
  return (Object.keys(n).find((f) => n[f] >= CORE_SET_SIZE) as CoreFamily | undefined) ?? null;
}

export interface CoreTotals {
  /** Bonus damage by skill position in the class's list, e.g. { 0: 0.15 }. */
  skillPct: Record<number, number>;
  allPct: number;
  takenPct: number;
  critPct: number;
  healOnKill: number;
  spOnKill: number;
  epOnCrit: number;
  hpRegenMul: number;
  spRegenMul: number;
  set: CoreFamily | null;
}

/** Everything the equipped cores add up to. The server reads this; the client only shows it. */
export function coreTotals(state: CoreState | null | undefined): CoreTotals {
  const slots = state?.slots ?? [];
  const has = (id: string) => slots.includes(id);
  const set = coreSet(slots);
  const skillPct: Record<number, number> = {};
  if (has("edge_first")) skillPct[0] = 0.15;
  if (has("edge_second")) skillPct[1] = 0.12;
  if (has("edge_third")) skillPct[2] = 0.12;
  return {
    skillPct,
    allPct: set === "edge" ? 0.06 : 0,
    takenPct: (has("bastion_ward") ? 0.06 : 0) + (set === "bastion" ? 0.08 : 0),
    critPct: set === "tide" ? 0.15 : 0,
    healOnKill: has("bastion_mend") ? 0.05 : 0,
    spOnKill: has("tide_flow") ? 20 : 0,
    epOnCrit: has("tide_spark") ? 6 : 0,
    hpRegenMul: has("bastion_vigor") ? 2 : 1,
    spRegenMul: has("tide_stream") ? 1.2 : 1,
    set,
  };
}

/** Why a core can't be bought, or null if it can. */
export function coreBuyBlocker(state: CoreState, sigils: number, coreId: string): string | null {
  const def = CORES[coreId];
  if (!def) return "No such core";
  if (state.owned.includes(coreId)) return "You already own that core";
  if (sigils < def.cost) return `Needs ${def.cost} sigils`;
  return null;
}
