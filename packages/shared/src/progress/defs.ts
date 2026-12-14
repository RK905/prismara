import { ACHIEVEMENTS, type StatKey } from "../achievements/defs.js";
import type { ClassId } from "../constants.js";
import { CLASSES, type SkillDef } from "../classes/defs.js";
import { ITEMS, type EquipSlot, type ItemDef } from "../items/defs.js";
import type { AssistantState } from "../professions/assistant.js";
import { normalizeCores, type CoreState } from "../raid/defs.js";
import type { Worn } from "../cashshop/defs.js";
import { normalizeBounties, type BountyState } from "../bounties/defs.js";
import { normalizeFishLog, type FishLog } from "../fishing/defs.js";
import { normalizeRacing, type RacingState } from "../racing/defs.js";

/** Long-term character growth beyond level and gear. Stored as one JSON blob per character. */
export interface CharacterProgress {
  /** Extra ranks bought per skill id (0 = base rank 1). */
  skillRanks: Record<string, number>;
  /** Enchant level of the item equipped in each slot. Unequipping moves it onto the item in the bag. */
  enchants: Partial<Record<EquipSlot, number>>;
  /** Mount ids the character has learned. */
  mounts: string[];
  /** The learned mount V calls, or null for the first one learned. */
  favMount: string | null;
  /** Kart racing: upgrades bought, points, wins. */
  racing: RacingState;
  /** Total XP per life skill. */
  professions: Record<string, number>;
  /** Veins broken on `day` (a UTC day index). A different day means the count is stale. */
  gather: { day: number; count: number };
  /** Running buffs: buff id to the time it ends. */
  buffs: Record<string, number>;
  /** Fish caught on `day` (a UTC day index). */
  fish: { day: number; count: number };
  /** Every species landed: how many, the heaviest, and how many were trophy-sized. */
  fishLog: FishLog;
  /** Saved scores by slot; an empty slot is null. */
  scores: ({ name: string; text: string } | null)[];
  /** Music XP earned on `day`, and the pieces already paid for that day. */
  music: { day: number; xp: number; played: string[] };
  /** The hired housing assistant, or null if there has never been one. */
  assistant: AssistantState | null;
  /** Id of the worn shirt design, or null for the stock outfit. Only the owner's client draws it. */
  design: string | null;
  /** Charges banked from failed enchant attempts. */
  enchantCharges: number;
  /** Core shards owned and the four equipped. */
  cores: CoreState;
  /** Raid currency. Only core shards cost it. */
  sigils: number;
  /** Cash shop cosmetics this character has switched on. */
  worn: Worn;
  /** The bounty board: today's and this week's progress. */
  bounties: BountyState;
  /** Bounty Marks, paid by bounties and spent at the Mark Exchange. */
  marks: number;
  /** Running counts for achievements: monsters slain, fish caught and so on. */
  stats: Partial<Record<StatKey, number>>;
  /** Achievement ids reached. Kept, so a title stays earned. */
  achievements: string[];
  /** The achievement whose title is worn under the name, or null. */
  title: string | null;
}

export function normalizeProgress(raw: Partial<CharacterProgress> | null | undefined): CharacterProgress {
  return {
    skillRanks: { ...(raw?.skillRanks ?? {}) },
    enchants: { ...(raw?.enchants ?? {}) },
    mounts: [...(raw?.mounts ?? [])],
    favMount: typeof raw?.favMount === "string" && raw.mounts?.includes(raw.favMount) ? raw.favMount : null,
    racing: normalizeRacing(raw?.racing),
    professions: { ...(raw?.professions ?? {}) },
    gather: { day: raw?.gather?.day ?? -1, count: raw?.gather?.count ?? 0 },
    buffs: { ...(raw?.buffs ?? {}) },
    fish: { day: raw?.fish?.day ?? -1, count: raw?.fish?.count ?? 0 },
    fishLog: normalizeFishLog(raw?.fishLog),
    scores: Array.from({ length: 5 }, (_, i) => raw?.scores?.[i] ?? null),
    music: { day: raw?.music?.day ?? -1, xp: raw?.music?.xp ?? 0, played: [...(raw?.music?.played ?? [])] },
    assistant: raw?.assistant
      ? {
          hiredUntil: raw.assistant.hiredUntil ?? 0,
          closeness: raw.assistant.closeness ?? 0,
          talkDay: raw.assistant.talkDay ?? -1,
          job: raw.assistant.job ? { ...raw.assistant.job } : null,
        }
      : null,
    design: typeof raw?.design === "string" ? raw.design : null,
    worn: { outfit: raw?.worn?.outfit ?? null, mount: raw?.worn?.mount ?? null, aura: raw?.worn?.aura ?? null },
    enchantCharges: Math.max(0, Math.min(30, Math.floor(raw?.enchantCharges ?? 0))),
    cores: normalizeCores(raw?.cores),
    sigils: Math.max(0, Math.floor(raw?.sigils ?? 0)),
    bounties: normalizeBounties(raw?.bounties),
    marks: Math.max(0, Math.floor(raw?.marks ?? 0)),
    stats: Object.fromEntries(Object.entries(raw?.stats ?? {}).filter(([, n]) => Number.isFinite(n) && (n as number) > 0).map(([k, n]) => [k, Math.floor(n as number)])),
    achievements: (raw?.achievements ?? []).filter((id) => typeof id === "string" && !!ACHIEVEMENTS[id]),
    title: typeof raw?.title === "string" && ACHIEVEMENTS[raw.title] && raw.achievements?.includes(raw.title) ? raw.title : null,
  };
}

/* ------------------------------------------------------------ skill ranks */

export const MAX_SKILL_RANK = 5;

/** One point per level after the first. */
export const skillPointsEarned = (level: number) => Math.max(0, level - 1);

export const skillPointsSpent = (ranks: Record<string, number>) => Object.values(ranks).reduce((n, r) => n + (r || 0), 0);

export const skillPointsFree = (level: number, ranks: Record<string, number>) => skillPointsEarned(level) - skillPointsSpent(ranks);

/** Display rank, 1..MAX_SKILL_RANK. */
export const skillRank = (ranks: Record<string, number>, skillId: string) => 1 + (ranks[skillId] || 0);

/** The skill as it plays at this many extra ranks: harder hits, stronger heals and guards, shorter cooldowns. */
export function rankedSkill(skill: SkillDef, extra: number): SkillDef {
  if (!extra) return skill;
  return {
    ...skill,
    damageMul: +(skill.damageMul * (1 + 0.12 * extra)).toFixed(3),
    healMul: skill.healMul ? +(skill.healMul * (1 + 0.15 * extra)).toFixed(3) : skill.healMul,
    blockReduction: skill.blockReduction ? Math.min(0.85, +(skill.blockReduction + 0.05 * extra).toFixed(3)) : skill.blockReduction,
    cooldownMs: skill.isFiller ? skill.cooldownMs : Math.round(skill.cooldownMs * (1 - 0.04 * extra)),
  };
}

/** What the next rank changes, as short lines for the UI. */
export function rankUpPreview(skill: SkillDef, extra: number): string[] {
  const now = rankedSkill(skill, extra);
  const next = rankedSkill(skill, extra + 1);
  const out: string[] = [];
  if (next.damageMul !== now.damageMul) out.push(`Damage ${Math.round(now.damageMul * 100)}% → ${Math.round(next.damageMul * 100)}%`);
  if (next.healMul && next.healMul !== now.healMul) out.push(`Heal ${Math.round(now.healMul! * 100)}% → ${Math.round(next.healMul * 100)}% of max HP`);
  if (next.blockReduction && next.blockReduction !== now.blockReduction)
    out.push(`Damage blocked ${Math.round(now.blockReduction! * 100)}% → ${Math.round(next.blockReduction * 100)}%`);
  const cd = (ms: number) => (ms / 1000).toFixed(ms < 2000 ? 2 : 1);
  if (cd(next.cooldownMs) !== cd(now.cooldownMs)) out.push(`Cooldown ${cd(now.cooldownMs)}s → ${cd(next.cooldownMs)}s`);
  return out;
}

/** Why a skill can't be ranked up right now, or null if it can. */
export function skillUpgradeBlocker(classId: ClassId, skillId: string, level: number, ranks: Record<string, number>): string | null {
  const skill = CLASSES[classId]?.skills.find((s) => s.id === skillId);
  if (!skill) return "Unknown skill";
  if (level < skill.unlockLevel) return `Unlocks at level ${skill.unlockLevel}`;
  if (skillRank(ranks, skillId) >= MAX_SKILL_RANK) return "Max rank";
  if (skillPointsFree(level, ranks) < 1) return "No skill points";
  return null;
}

/* ---------------------------------------------------------------- enchant */

/** Weapon and chest go to +10. The other slots stop at +5. */
export const MAX_ENCHANT = 10;
export const MAX_ENCHANT_MINOR = 5;
export const ENCHANT_MATERIAL = "shard_core";
/** Made by dismantling unwanted gear. Needed from +4 up. */
export const ENCHANT_DUST = "prism_dust";
/** Banked from failed attempts. Each one spent adds a point of success chance to one attempt. */
export const ENCHANT_CHARGE_CAP = 30;

export function maxEnchant(slot: EquipSlot): number {
  return slot === "weapon" || slot === "chest" ? MAX_ENCHANT : MAX_ENCHANT_MINOR;
}

const ENCHANT_SHARDS = [60, 120, 200, 300, 450, 650, 900, 1250, 1700, 2300];

/**
 * Cost of one attempt at taking an item from `level` to `level + 1`, paid whether or not it
 * succeeds. Better gear costs more: the price climbs with the item's level requirement, so each
 * new tier of gear means farming again to bring it up.
 */
export function enchantCost(level: number, def?: ItemDef): { shards: number; cores: number; dust: number } {
  const tier = Math.max(1, def?.level ?? 1);
  const mul = 1 + tier / 4;
  return {
    shards: Math.round(((ENCHANT_SHARDS[level] ?? ENCHANT_SHARDS[ENCHANT_SHARDS.length - 1]) * mul) / 10) * 10,
    cores: Math.min(level + 1, 8) + Math.floor(tier / 6),
    dust: level < 3 ? 0 : Math.round((level - 2) * 3 * (1 + tier / 8)),
  };
}

const ENCHANT_CHANCE = [1, 1, 1, 0.9, 0.8, 0.65, 0.5, 0.4, 0.3, 0.2];

/** Chance in percent that an attempt from `level` succeeds, with `charges` spent on it. */
export function enchantChance(level: number, charges = 0): number {
  const base = Math.round((ENCHANT_CHANCE[level] ?? 0) * 100);
  return Math.min(100, base + Math.max(0, Math.floor(charges)));
}

/** The most charges worth spending on an attempt from `level`: enough to reach 100%, or all there are. */
export function usefulCharges(level: number, banked: number): number {
  return Math.max(0, Math.min(Math.floor(banked), 100 - enchantChance(level)));
}

/** Dust from dismantling one piece of gear, or 0 for anything that can't be dismantled. An enchanted piece gives back a little more. */
export function dismantleYield(def: ItemDef | undefined, enchant = 0): number {
  if (!def || !def.slot || (def.type !== "weapon" && def.type !== "armor")) return 0;
  return ({ common: 1, uncommon: 3, rare: 8, epic: 20 }[def.rarity] ?? 0) + Math.max(0, enchant) * 3;
}

/** The highest enchant a piece of gear can hold, from the slot it is worn in. */
export function maxEnchantFor(def: ItemDef | undefined): number {
  return def?.slot ? maxEnchant(def.slot) : 0;
}

/** Extra stats an item gains from its enchant level: 10% per level, at least +1 per level on each stat it has. */
export function enchantBonus(def: ItemDef | undefined, level: number): { atk: number; def: number; hp: number } {
  const up = (v?: number) => (v && level > 0 ? Math.max(level, Math.round(v * 0.1 * level)) : 0);
  return { atk: up(def?.atk), def: up(def?.def), hp: up(def?.hp) };
}

/** Stat totals from equipped gear, including the enchants on it (`enchants` is keyed by the slot each item is worn in). */
export function gearTotalsEnchanted(
  equipment: Partial<Record<EquipSlot, string>>,
  enchants: Partial<Record<EquipSlot, number>> = {}
): { atk: number; def: number; hp: number } {
  const t = { atk: 0, def: 0, hp: 0 };
  for (const [slot, id] of Object.entries(equipment) as [EquipSlot, string | undefined][]) {
    const d = id ? ITEMS[id] : undefined;
    if (!d) continue;
    const b = enchantBonus(d, enchants[slot] || 0);
    t.atk += (d.atk || 0) + b.atk;
    t.def += (d.def || 0) + b.def;
    t.hp += (d.hp || 0) + b.hp;
  }
  return t;
}

/** Why the item in a slot can't be enchanted right now, or null if it can. `enchants` holds the level of what is equipped in each slot. */
export function enchantBlocker(
  slot: EquipSlot,
  equipment: Partial<Record<EquipSlot, string>>,
  enchants: Partial<Record<EquipSlot, number>>,
  shards: number,
  inventory: { itemId: string; qty: number }[]
): string | null {
  if (!equipment[slot]) return "Nothing equipped";
  const level = enchants[slot] || 0;
  if (level >= maxEnchant(slot)) return "Max enchant";
  const cost = enchantCost(level, ITEMS[equipment[slot] ?? ""]);
  if (shards < cost.shards) return "Not enough shards";
  if (countOf(inventory, ENCHANT_MATERIAL) < cost.cores) return "Not enough Shard Cores";
  if (countOf(inventory, ENCHANT_DUST) < cost.dust) return "Not enough Prism Dust. Dismantle gear you don't need.";
  return null;
}

function countOf(inventory: { itemId: string; qty: number }[], itemId: string): number {
  return inventory.reduce((n, s) => (s.itemId === itemId ? n + s.qty : n), 0);
}

/* ------------------------------------------------------------- gear score */

/** One number for how strong a piece of gear is, from the stats it gives. */
export function itemScore(def: ItemDef | undefined): number {
  if (!def?.slot) return 0;
  return Math.round((def.atk ?? 0) * 4 + (def.def ?? 0) * 5 + (def.hp ?? 0) * 0.6);
}

/** Score an item adds at an enchant level: 5% of its own score per level, at least 1 per level. */
export function enchantScore(def: ItemDef | undefined, level: number): number {
  const base = itemScore(def);
  return base && level > 0 ? Math.max(level, Math.round(base * 0.05 * level)) : 0;
}

/** Gear score: the equipped items' scores plus what their slots' enchants add. */
export function gearScore(equipment: Partial<Record<EquipSlot, string>>, enchants: Partial<Record<EquipSlot, number>> = {}): number {
  let total = 0;
  for (const [slot, id] of Object.entries(equipment) as [EquipSlot, string | undefined][]) {
    const def = id ? ITEMS[id] : undefined;
    if (def) total += itemScore(def) + enchantScore(def, enchants[slot] || 0);
  }
  return total;
}

/**
 * Gear score doors. A soft door only warns: the player is told once and may walk in anyway.
 * A hard door refuses entry, at the portal and again when the room is joined.
 */
export interface GearGate {
  score: number;
  hard: boolean;
}

export const GEAR_GATES: Partial<Record<string, GearGate>> = {
  cinder_vault: { score: 260, hard: false },
  glass_cathedral: { score: 450, hard: true },
};

/** How a character's score stands against a map's door: null when the map has none or the score is enough. */
export function gearGateStatus(mapId: string, score: number): (GearGate & { short: number }) | null {
  const gate = Object.hasOwn(GEAR_GATES, mapId) ? GEAR_GATES[mapId] : undefined;
  if (!gate || score >= gate.score) return null;
  return { ...gate, short: gate.score - score };
}

/* ----------------------------------------------------------------- mounts */

export interface MountDef {
  id: string;
  name: string;
  /** Multiplier on run speed while riding. */
  speedMul: number;
  /** Body and accent colours for the simple mount model. */
  color: number;
  accent: number;
  /** Item that teaches it. Empty for a cash shop mount, which the account owns instead. */
  itemId: string;
  /** Which model to draw; the plain four-legged one when missing. */
  model?: "reindeer" | "kart" | "car";
  /** Only ever ridden on a race track; it cannot be learned or called anywhere else. */
  raceOnly?: boolean;
  description: string;
}

export const MOUNTS: Record<string, MountDef> = {
  prism_fox: {
    id: "prism_fox",
    name: "Prism Fox",
    speedMul: 1.6,
    color: 0xff9a4d,
    accent: 0xfff3e0,
    itemId: "fox_whistle",
    description: "A quick-footed fox that answers a silver whistle.",
  },
  moonlit_fox: {
    id: "moonlit_fox",
    name: "Moonlit Fox",
    speedMul: 1.6,
    color: 0x3b4a9e,
    accent: 0xe4ecff,
    itemId: "",
    description: "A night-blue fox with a silver tail, for 28 days of login rewards.",
  },
  kindred_lynx: {
    id: "kindred_lynx",
    name: "Kindred Lynx",
    speedMul: 1.6,
    color: 0x2f9e8f,
    accent: 0xfff1d6,
    itemId: "",
    description: "A teal lynx, for bringing three friends to Lumerus.",
  },
  reindeer: {
    id: "reindeer",
    name: "Reindeer",
    speedMul: 1.6,
    color: 0x9a6a44,
    accent: 0xf3e2c8,
    itemId: "",
    model: "reindeer",
    description: "A red-nosed reindeer from the cash shop.",
  },
  race_kart: {
    id: "race_kart",
    name: "Rally Kart",
    speedMul: 1,
    color: 0xff5d73,
    accent: 0xfff4d6,
    itemId: "",
    model: "kart",
    raceOnly: true,
    description: "The kart every racer is lent on the track.",
  },
  prism_roadster: {
    id: "prism_roadster",
    name: "Prism Roadster",
    speedMul: 1.6,
    color: 0x6a5cff,
    accent: 0xffd97a,
    itemId: "",
    model: "car",
    description: "A little open-top car, for winning 100 kart races. As fast as any other mount.",
  },
};

/** Minimum level to ride. */
export const MOUNT_LEVEL = 3;

/* ----------------------------------------------------------- party finder */

export interface LfgListing {
  characterId: string;
  name: string;
  classId: ClassId;
  level: number;
  mapId: string;
  activity: string;
  note: string;
  at: number;
}

export const LFG_ACTIVITIES = ["Anything", "Hollow Prism", "Cinder Vault", "Sunveil Meadows", "Emberfall Ridge", "Frostmere Reach"] as const;
export const LFG_TTL_MS = 15 * 60 * 1000;
