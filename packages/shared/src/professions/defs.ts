import { ITEMS } from "../items/defs.js";
import type { InventorySlot } from "../protocol.js";

/**
 * Life skills. The ore loop comes first: mine veins in the field, smith at the forge in town.
 * The server rolls every yield and enforces every limit here; the client only explains and animates.
 */
export type ProfessionId = "mining" | "smithing" | "fishing" | "music";

export const PROFESSIONS: Record<ProfessionId, { name: string; blurb: string }> = {
  mining: { name: "Mining", blurb: "Break ore veins in the field" },
  smithing: { name: "Smithing", blurb: "Work ore into ingots, tools and gear at a forge" },
  fishing: { name: "Fishing", blurb: "Cast at a fishing spot and reel in when something bites" },
  music: { name: "Music", blurb: "Write short scores and perform them for people nearby" },
};

export const PROFESSION_MAX_LEVEL = 10;

/** Total XP needed to reach `level`. Level 1 is free. */
export function professionXpForLevel(level: number): number {
  const n = Math.max(0, level - 1);
  return 30 * n * n;
}

export function professionLevel(xp: number): number {
  let level = 1;
  while (level < PROFESSION_MAX_LEVEL && xp >= professionXpForLevel(level + 1)) level++;
  return level;
}

/** Progress through the current level, for a bar. */
export function professionBar(xp: number): { level: number; into: number; span: number | null } {
  const level = professionLevel(xp);
  if (level >= PROFESSION_MAX_LEVEL) return { level, into: 0, span: null };
  const floor = professionXpForLevel(level);
  return { level, into: xp - floor, span: professionXpForLevel(level + 1) - floor };
}

/** Days since the epoch in UTC. The daily gathering cap resets when this changes. */
export function utcDay(ms: number): number {
  return Math.floor(ms / 86_400_000);
}

/* ------------------------------------------------------------- gathering */

/** Veins a character may break per UTC day, across all maps. */
export const GATHER_DAILY_CAP = 60;
export const GATHER_RANGE = 3.2;

export interface NodeTypeDef {
  id: string;
  name: string;
  profession: ProfessionId;
  /** Profession level needed to work it. */
  level: number;
  xp: number;
  gatherMs: number;
  respawnMs: number;
  yields: { itemId: string; min: number; max: number; chance: number }[];
  /** Colour of the ore flecks in the rock. */
  color: number;
}

export const NODE_TYPES: Record<string, NodeTypeDef> = {
  copper_vein: {
    id: "copper_vein",
    name: "Copper Vein",
    profession: "mining",
    level: 1,
    xp: 6,
    gatherMs: 1600,
    respawnMs: 25_000,
    yields: [
      { itemId: "copper_ore", min: 1, max: 2, chance: 1 },
      { itemId: "shard_core", min: 1, max: 1, chance: 0.12 },
    ],
    color: 0xe08a4a,
  },
  iron_vein: {
    id: "iron_vein",
    name: "Iron Vein",
    profession: "mining",
    level: 3,
    xp: 10,
    gatherMs: 1900,
    respawnMs: 35_000,
    yields: [
      { itemId: "iron_ore", min: 1, max: 2, chance: 1 },
      { itemId: "shard_core", min: 1, max: 1, chance: 0.18 },
    ],
    color: 0xb9c4d6,
  },
  prism_vein: {
    id: "prism_vein",
    name: "Prism Vein",
    profession: "mining",
    level: 5,
    xp: 16,
    gatherMs: 2300,
    respawnMs: 50_000,
    yields: [
      { itemId: "prism_ore", min: 1, max: 1, chance: 1 },
      { itemId: "shard_core", min: 1, max: 2, chance: 0.4 },
    ],
    color: 0x9d7bff,
  },
};

/** A gathering node placed on a map. Like a mob spawn, it is a map object, never a voxel. */
export interface NodeDef {
  id: string;
  type: string;
  position: { x: number; y: number; z: number };
}

/** Chance of one extra piece of the main yield from the best matching tool in the bag. */
export function toolBonus(inventory: InventorySlot[], profession: ProfessionId): { itemId: string | null; bonus: number } {
  let best: { itemId: string | null; bonus: number } = { itemId: null, bonus: 0 };
  for (const s of inventory) {
    const tool = ITEMS[s.itemId]?.tool;
    if (tool && tool.profession === profession && tool.bonus > best.bonus) best = { itemId: s.itemId, bonus: tool.bonus };
  }
  return best;
}

/** Why this character can't work the node right now, or null. */
export function gatherBlocker(node: NodeTypeDef, professionXp: number, gatheredToday: number): string | null {
  const level = professionLevel(professionXp);
  if (level < node.level) return `Needs ${PROFESSIONS[node.profession].name} level ${node.level}`;
  if (gatheredToday >= GATHER_DAILY_CAP) return "You've reached today's gathering limit";
  return null;
}

/* --------------------------------------------------------------- crafting */

/** Time to make one item. Taking damage, moving away or fighting cancels the rest of the batch. */
export const CRAFT_MS = 1000;
export const CRAFT_MAX_BATCH = 20;

export interface RecipeDef {
  id: string;
  /** NPC role that offers it. */
  station: string;
  profession: ProfessionId;
  level: number;
  xp: number;
  output: { itemId: string; qty: number };
  inputs: { itemId: string; qty: number }[];
}

export const RECIPES: Record<string, RecipeDef> = {
  copper_ingot: {
    id: "copper_ingot",
    station: "smith",
    profession: "smithing",
    level: 1,
    xp: 4,
    output: { itemId: "copper_ingot", qty: 1 },
    inputs: [{ itemId: "copper_ore", qty: 3 }],
  },
  copper_pick: {
    id: "copper_pick",
    station: "smith",
    profession: "smithing",
    level: 1,
    xp: 14,
    output: { itemId: "copper_pick", qty: 1 },
    inputs: [{ itemId: "copper_ingot", qty: 3 }],
  },
  whetstone: {
    id: "whetstone",
    station: "smith",
    profession: "smithing",
    level: 2,
    xp: 10,
    output: { itemId: "whetstone", qty: 1 },
    inputs: [
      { itemId: "copper_ingot", qty: 2 },
      { itemId: "shard_core", qty: 1 },
    ],
  },
  forge_station: {
    id: "forge_station",
    station: "smith",
    profession: "smithing",
    level: 2,
    xp: 16,
    output: { itemId: "forge_station", qty: 1 },
    inputs: [
      { itemId: "copper_ingot", qty: 4 },
      { itemId: "shard_core", qty: 2 },
    ],
  },
  iron_ingot: {
    id: "iron_ingot",
    station: "smith",
    profession: "smithing",
    level: 3,
    xp: 7,
    output: { itemId: "iron_ingot", qty: 1 },
    inputs: [{ itemId: "iron_ore", qty: 3 }],
  },
  ward_oil: {
    id: "ward_oil",
    station: "smith",
    profession: "smithing",
    level: 3,
    xp: 14,
    output: { itemId: "ward_oil", qty: 1 },
    inputs: [
      { itemId: "iron_ingot", qty: 2 },
      { itemId: "shard_core", qty: 1 },
    ],
  },
  iron_pick: {
    id: "iron_pick",
    station: "smith",
    profession: "smithing",
    level: 4,
    xp: 30,
    output: { itemId: "iron_pick", qty: 1 },
    inputs: [
      { itemId: "iron_ingot", qty: 4 },
      { itemId: "copper_pick", qty: 1 },
    ],
  },
  iron_band: {
    id: "iron_band",
    station: "smith",
    profession: "smithing",
    level: 4,
    xp: 34,
    output: { itemId: "iron_band", qty: 1 },
    inputs: [
      { itemId: "iron_ingot", qty: 5 },
      { itemId: "shard_core", qty: 4 },
    ],
  },
  prism_ingot: {
    id: "prism_ingot",
    station: "smith",
    profession: "smithing",
    level: 5,
    xp: 12,
    output: { itemId: "prism_ingot", qty: 1 },
    inputs: [{ itemId: "prism_ore", qty: 3 }],
  },
  prism_charm: {
    id: "prism_charm",
    station: "smith",
    profession: "smithing",
    level: 6,
    xp: 60,
    output: { itemId: "prism_charm", qty: 1 },
    inputs: [
      { itemId: "prism_ingot", qty: 4 },
      { itemId: "iron_ingot", qty: 2 },
      { itemId: "shard_core", qty: 8 },
    ],
  },
};

export function recipesFor(station: string): RecipeDef[] {
  return Object.values(RECIPES)
    .filter((r) => r.station === station)
    .sort((a, b) => a.level - b.level);
}

export function countItem(inventory: InventorySlot[], itemId: string): number {
  return inventory.reduce((n, s) => (s.itemId === itemId ? n + s.qty : n), 0);
}

/** How many of this recipe the bag's materials cover. */
export function craftableCount(recipe: RecipeDef, inventory: InventorySlot[]): number {
  return Math.min(...recipe.inputs.map((i) => Math.floor(countItem(inventory, i.itemId) / i.qty)));
}

/** Why the recipe can't be made, or null. */
export function craftBlocker(recipe: RecipeDef, qty: number, inventory: InventorySlot[], professionXp: number): string | null {
  if (professionLevel(professionXp) < recipe.level) return `Needs ${PROFESSIONS[recipe.profession].name} level ${recipe.level}`;
  if (!Number.isInteger(qty) || qty < 1 || qty > CRAFT_MAX_BATCH) return `Make between 1 and ${CRAFT_MAX_BATCH} at a time`;
  if (craftableCount(recipe, inventory) < qty) return "Not enough materials";
  return null;
}

/* ------------------------------------------------------------------ buffs */

export interface BuffDef {
  id: string;
  name: string;
  /** Fraction added to attack. */
  atkPct?: number;
  /** Fraction of incoming damage removed. */
  guardPct?: number;
  durationMs: number;
  description: string;
}

export const BUFFS: Record<string, BuffDef> = {
  honed: { id: "honed", name: "Honed Edge", atkPct: 0.1, durationMs: 10 * 60_000, description: "+10% attack" },
  warded: { id: "warded", name: "Warded Plating", guardPct: 0.1, durationMs: 10 * 60_000, description: "-10% damage taken" },
};

/** Combined effect of the buffs still running. `buffs` maps buff id to its expiry time. */
export function buffTotals(buffs: Record<string, number>, now: number): { atkPct: number; guardPct: number } {
  const t = { atkPct: 0, guardPct: 0 };
  for (const [id, until] of Object.entries(buffs)) {
    const def = BUFFS[id];
    if (!def || until <= now) continue;
    t.atkPct += def.atkPct ?? 0;
    t.guardPct += def.guardPct ?? 0;
  }
  return t;
}

/* ---------------------------------------------------------------- fishing */

/** Node type id of a fishing spot. Spots never run dry; the daily catch cap is the limit. */
export const FISHING_SPOT = "fishing_spot";
/** PlayerState.anim while a line is in the water. */
export const ANIM_FISHING = 6;
export const FISH_DAILY_CAP = 50;
/** A bite comes after a random wait in this range. */
export const FISH_WAIT_MS: [number, number] = [2200, 5500];
/** How long the player has to reel in once it bites. */
export const FISH_BITE_MS = 1400;
/** Character XP per catch, on top of fishing XP. */
export const FISH_CHARACTER_XP = 4;

export interface CatchDef {
  /** Item caught, or null for a pouch of shards. */
  itemId: string | null;
  weight: number;
  /** Fishing level needed; below it this entry is skipped. */
  level: number;
  xp: number;
  shards?: [number, number];
}

export const CATCH_TABLE: CatchDef[] = [
  { itemId: "sunfin", weight: 50, level: 1, xp: 5 },
  { itemId: "pond_perch", weight: 28, level: 1, xp: 7 },
  { itemId: null, weight: 10, level: 1, xp: 4, shards: [12, 28] },
  { itemId: "shard_core", weight: 6, level: 1, xp: 4 },
  { itemId: "prism_koi", weight: 6, level: 3, xp: 16 },
];

/** Pick a catch for this fishing level. `roll` is a number in [0, 1). */
export function rollCatch(fishingXp: number, roll: number): CatchDef {
  const level = professionLevel(fishingXp);
  const pool = CATCH_TABLE.filter((c) => level >= c.level);
  let at = roll * pool.reduce((n, c) => n + c.weight, 0);
  for (const c of pool) {
    at -= c.weight;
    if (at < 0) return c;
  }
  return pool[0];
}

export function fishBlocker(caughtToday: number): string | null {
  return caughtToday >= FISH_DAILY_CAP ? "You've reached today's fishing limit" : null;
}
