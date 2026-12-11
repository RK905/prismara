import { ITEMS } from "../items/defs.js";
import type { InventorySlot } from "../protocol.js";
import { FISH, FISH_LIST, type FishRarity, type FishSpecies, type Water } from "./species.js";

export * from "./species.js";

/**
 * Fishing: where you cast decides the water, the water and your level decide what can bite,
 * your rod decides how well you fight it. The server rolls every catch and weight; the client
 * only plays the reeling game and shows the result.
 */

/* ----------------------------------------------------------------- waters */

export interface SpotDef {
  water: Water;
  label: string;
  /** Fishing level to cast here. */
  level: number;
  /** Rod tier to cast here (1 is the driftwood rod everyone has). */
  tier: number;
}

/** Fishing spot node types and the water each one fishes. */
export const FISH_SPOTS: Record<string, SpotDef> = {
  fishing_spot: { water: "pond", label: "Pond", level: 1, tier: 1 },
  fish_shore: { water: "shore", label: "Shore", level: 1, tier: 1 },
  fish_tidepool: { water: "tidepool", label: "Tide pool", level: 1, tier: 1 },
  fish_reef: { water: "reef", label: "Reef", level: 3, tier: 2 },
  fish_deep: { water: "deep", label: "Deep water", level: 5, tier: 3 },
};

export const isFishingSpot = (type: string) => type in FISH_SPOTS;

/* ------------------------------------------------------------------- rods */

export interface RodStats {
  itemId: string | null;
  name: string;
  tier: number;
  /** How fast the catch meter fills while the fish is in your zone. */
  power: number;
  /** Better odds of rare fish and heavier weights. */
  luck: number;
}

export const DRIFTWOOD_ROD: RodStats = { itemId: null, name: "Driftwood Rod", tier: 1, power: 1, luck: 0 };

/** The best rod in the bag this fishing level may use; the driftwood rod without one. */
export function bestRod(inventory: InventorySlot[], fishingLevel: number): RodStats {
  let best = DRIFTWOOD_ROD;
  for (const s of inventory) {
    const r = ITEMS[s.itemId]?.rod;
    if (r && fishingLevel >= r.level && r.tier > best.tier) best = { itemId: s.itemId, name: ITEMS[s.itemId].name, tier: r.tier, power: r.power, luck: r.luck };
  }
  return best;
}

/** Why you can't cast at this spot, or null. */
export function spotBlocker(spotType: string, fishingLevel: number, rod: RodStats): string | null {
  const spot = FISH_SPOTS[spotType];
  if (!spot) return "That isn't a fishing spot";
  if (fishingLevel < spot.level) return `${spot.label} fishing needs Fishing level ${spot.level}`;
  if (rod.tier < spot.tier) return `${spot.label} fishing needs a ${spot.tier >= 3 ? "Coral Rod" : "Bamboo Rod"} or better. Marin on Coral Coast sells them`;
  return null;
}

/* ---------------------------------------------------------------- catches */

const RARITY_WEIGHT: Record<FishRarity, number> = { common: 60, uncommon: 26, rare: 9, epic: 3, legendary: 0.6 };
/** Legendary fish only bite on a rod that can hold them. */
const LEGENDARY_TIER = 4;

export type Catch =
  | { kind: "fish"; species: FishSpecies }
  | { kind: "item"; itemId: string }
  | { kind: "shards"; min: number; max: number; label: string };

interface Entry {
  weight: number;
  c: Catch;
}

/** Everything that can come up from this water, with its chance. */
export function catchPool(water: Water, fishingLevel: number, rod: RodStats): Entry[] {
  const pool: Entry[] = [];
  for (const sp of FISH_LIST) {
    if (!sp.waters.includes(water) || fishingLevel < sp.level) continue;
    if (sp.rarity === "legendary" && rod.tier < LEGENDARY_TIER) continue;
    const lucky = sp.rarity === "common" || sp.rarity === "uncommon" ? 1 : 1 + rod.luck * 1.6;
    pool.push({ weight: RARITY_WEIGHT[sp.rarity] * lucky, c: { kind: "fish", species: sp } });
  }
  pool.push({ weight: 7, c: { kind: "shards", min: 12, max: 28, label: "a pouch of" } });
  pool.push({ weight: 4, c: { kind: "item", itemId: "shard_core" } });
  if (water === "pond" || water === "shore") pool.push({ weight: 3, c: { kind: "item", itemId: "old_boot" } });
  if (water === "reef" || water === "deep") pool.push({ weight: 3 + rod.luck * 4, c: { kind: "shards", min: 60, max: 160, label: "a sunken chest of" } });
  return pool;
}

export function rollCatch(water: Water, fishingLevel: number, rod: RodStats, roll: number): Catch {
  const pool = catchPool(water, fishingLevel, rod);
  let at = roll * pool.reduce((n, e) => n + e.weight, 0);
  for (const e of pool) {
    at -= e.weight;
    if (at < 0) return e.c;
  }
  return pool[0].c;
}

/** A weight in the species' range, small ones far more common; luck tips it heavier. Two decimals. */
export function rollWeight(sp: FishSpecies, rod: RodStats, roll: number): number {
  const [lo, hi] = sp.weight;
  const w = lo + (hi - lo) * Math.pow(roll, 1.8 - rod.luck * 0.7);
  return Math.round(w * 100) / 100;
}

/** A trophy is a fish in the top 15% of its species' range. */
export const TROPHY_AT = 0.85;
export function isTrophy(sp: FishSpecies, weight: number): boolean {
  const [lo, hi] = sp.weight;
  return (weight - lo) / (hi - lo) >= TROPHY_AT;
}

export function formatWeight(kg: number): string {
  return kg >= 100 ? `${Math.round(kg)} kg` : kg >= 10 ? `${kg.toFixed(1)} kg` : `${kg.toFixed(2)} kg`;
}

/* ------------------------------------------------------------- the fight */

/** How the reeling game plays for this fish on this rod. Both sides use it: the server for the minimum time. */
export interface FightParams {
  /** How fast the fish swims across the bar, in bar widths a second. */
  speed: number;
  /** How often it changes its mind, a second. */
  jitter: number;
  /** Width of your catch zone, as a share of the bar. */
  zone: number;
  /** Meter filled a second with the fish in your zone. */
  gain: number;
  /** Meter lost a second with it outside. */
  drain: number;
  /** Where the meter starts. */
  start: number;
  /** Seconds at the start when the meter doesn't drain, to get a grip. */
  grace: number;
  /** Shortest fight the server believes. */
  minMs: number;
  /** Longest before the line snaps. */
  maxMs: number;
}

export function fightParams(difficulty: number, rod: RodStats, fishingLevel: number): FightParams {
  const zone = Math.max(0.14, Math.min(0.38, 0.3 - difficulty * 0.028 + (rod.tier - 1) * 0.022 + fishingLevel * 0.004));
  const gain = 0.16 * rod.power;
  const start = 0.4;
  return {
    speed: 0.25 + difficulty * 0.14,
    jitter: 0.6 + difficulty * 0.3,
    zone,
    gain,
    drain: 0.07 + difficulty * 0.03,
    start,
    grace: 1.2,
    // a perfect fight fills the rest of the meter at full gain; anything faster isn't real
    minMs: Math.floor(((1 - start) / gain) * 1000 * 0.85),
    maxMs: 45_000,
  };
}

/* ------------------------------------------------------------ fish log */

export interface FishLogEntry {
  /** How many landed. */
  n: number;
  /** Heaviest, in kg. */
  best: number;
  /** Trophy-sized ones landed. */
  trophies: number;
}

export type FishLog = Record<string, FishLogEntry>;

export function normalizeFishLog(raw: unknown): FishLog {
  const out: FishLog = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, e] of Object.entries(raw as Record<string, Partial<FishLogEntry>>)) {
    if (!FISH[id] || !e) continue;
    out[id] = { n: Math.max(0, Math.floor(e.n ?? 0)), best: Math.max(0, Number(e.best) || 0), trophies: Math.max(0, Math.floor(e.trophies ?? 0)) };
  }
  return out;
}

export const fishSpeciesCaught = (log: FishLog) => Object.values(log).filter((e) => e.n > 0).length;
export const fishTrophies = (log: FishLog) => Object.values(log).reduce((n, e) => n + e.trophies, 0);

/** A server-wide record: the heaviest of a species anyone has landed. */
export interface FishRecordInfo {
  species: string;
  weight: number;
  name: string;
  at: number;
}

/* ----------------------------------------------------------- the derby */

/** A Coral Derby starts every two hours on the even UTC hour and runs twenty minutes. */
export const DERBY_EVERY_MS = 2 * 60 * 60_000;
export const DERBY_LENGTH_MS = 20 * 60_000;
export const DERBY_MAP = "coral_coast";

/** Species a derby may ask for: the ones anyone on the coast can catch. */
const DERBY_TARGETS = ["tidefin_mackerel", "sand_dab", "sea_bream", "pebble_crab", "star_urchin"];

export interface DerbySlot {
  index: number;
  start: number;
  end: number;
  /** Species to weigh, or null for the heaviest fish of any kind. */
  target: string | null;
}

export function derbySlot(index: number): DerbySlot {
  const start = index * DERBY_EVERY_MS;
  // every other derby is "heaviest fish of any kind"; the rest pick a species in turn
  const target = index % 2 === 0 ? null : DERBY_TARGETS[Math.floor(index / 2) % DERBY_TARGETS.length];
  return { index, start, end: start + DERBY_LENGTH_MS, target };
}

/** The derby running at `now`, if any. */
export function derbyNow(now: number): DerbySlot | null {
  const slot = derbySlot(Math.floor(now / DERBY_EVERY_MS));
  return now < slot.end ? slot : null;
}

/** The next derby to start after `now`. */
export function nextDerby(now: number): DerbySlot {
  return derbySlot(Math.floor(now / DERBY_EVERY_MS) + 1);
}

export const derbyGoal = (slot: { target: string | null }) => (slot.target ? `Heaviest ${FISH[slot.target]?.name ?? "fish"}` : "Heaviest fish of any kind");

/** Places paid at the end; everyone who weighed in gets the last entry. */
export const DERBY_PRIZES = [
  { shards: 600, medals: 5 },
  { shards: 350, medals: 3 },
  { shards: 200, medals: 2 },
];
export const DERBY_TAKING_PART = { shards: 50, medals: 1 };

export interface DerbyEntry {
  name: string;
  weight: number;
  species: string;
}

/** What players see of a derby: running or next, and the standings. */
export interface DerbyInfo {
  slot: DerbySlot;
  active: boolean;
  board: DerbyEntry[];
  /** The server's clock when this was sent, so countdowns match it. */
  now: number;
  /** The last finished derby's top three. */
  last: { slot: DerbySlot; board: DerbyEntry[] } | null;
}

/** Old Tully's medal exchange. */
export const DERBY_SHOP: { itemId: string; medals: number }[] = [
  { itemId: "leviathan_rod", medals: 12 },
  { itemId: "tidecaller_rod", medals: 7 },
  { itemId: "coral_rod", medals: 3 },
];
