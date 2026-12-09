/**
 * Bounties: three daily jobs and one weekly job from the board in Solhaven. Which ones a character
 * gets is worked out from their id, the day and their level, so nothing is stored until they make
 * progress. Party kills count for everyone who shares them.
 */

export type BountyKind = "kill" | "hunt" | "collect" | "fish" | "gather";

export interface BountyDef {
  id: string;
  /** 1..5: which level band offers it (see `bountyTier`). */
  tier: number;
  kind: BountyKind;
  /** Mob type for kill, map id for hunt (any monster there), item id for collect. Unused for fish and gather. */
  target: string;
  count: number;
  label: string;
}

/** Level bands: 1–4, 5–8, 9–12, 13–16, 17–20. */
export function bountyTier(level: number): number {
  return Math.max(1, Math.min(5, Math.ceil(level / 4)));
}

const b = (id: string, tier: number, kind: BountyKind, target: string, count: number, label: string): BountyDef => ({ id, tier, kind, target, count, label });

export const BOUNTIES: Record<string, BountyDef> = Object.fromEntries(
  [
    // tier 1: Sunveil's edge
    b("t1_slimes", 1, "kill", "cube_slime", 12, "Defeat Cube Slimes"),
    b("t1_sprouts", 1, "kill", "meadow_sprout", 10, "Defeat Meadow Sprouts"),
    b("t1_meadow", 1, "hunt", "sunveil", 20, "Defeat monsters in Sunveil Meadows"),
    b("t1_gel", 1, "collect", "slime_gel", 6, "Bring Slime Gel"),
    b("t1_fish", 1, "fish", "", 3, "Catch fish"),
    b("t1_ore", 1, "gather", "", 4, "Mine ore veins"),
    // tier 2: deeper Sunveil and the Hollow Prism
    b("t2_mites", 2, "kill", "prism_mite", 15, "Defeat Prism Mites"),
    b("t2_brute", 2, "kill", "sunveil_brute", 2, "Defeat the Sunveil Brute"),
    b("t2_meadow", 2, "hunt", "sunveil", 35, "Defeat monsters in Sunveil Meadows"),
    b("t2_hollow", 2, "hunt", "hollow_prism", 15, "Clear monsters in the Hollow Prism"),
    b("t2_fish", 2, "fish", "", 5, "Catch fish"),
    b("t2_ore", 2, "gather", "", 6, "Mine ore veins"),
    // tier 3: Emberfall's foothills, the Hollow Warden
    b("t3_wisps", 3, "kill", "ember_wisp", 15, "Defeat Ember Wisps"),
    b("t3_crawlers", 3, "kill", "ash_crawler", 12, "Defeat Ash Crawlers"),
    b("t3_warden", 3, "kill", "hollow_warden", 1, "Defeat the Hollow Warden"),
    b("t3_ash", 3, "collect", "ember_ash", 10, "Bring Ember Ash"),
    b("t3_ember", 3, "hunt", "emberfall", 30, "Defeat monsters in Emberfall"),
    b("t3_fish", 3, "fish", "", 6, "Catch fish"),
    b("t3_ore", 3, "gather", "", 8, "Mine ore veins"),
    // tier 4: the golems, the drake, the Cinder Vault, Frostmere's edge
    b("t4_golems", 4, "kill", "magma_golem", 10, "Defeat Magma Golems"),
    b("t4_drake", 4, "kill", "cinder_drake", 1, "Defeat the Cinder Drake"),
    b("t4_vault", 4, "hunt", "cinder_vault", 20, "Clear monsters in the Cinder Vault"),
    b("t4_hares", 4, "kill", "frost_hare", 12, "Defeat Frost Hares"),
    b("t4_ash", 4, "collect", "ember_ash", 16, "Bring Ember Ash"),
    b("t4_fish", 4, "fish", "", 8, "Catch fish"),
    b("t4_ore", 4, "gather", "", 10, "Mine ore veins"),
    // tier 5: Frostmere and the Forge Tyrant
    b("t5_shardlings", 5, "kill", "ice_shardling", 12, "Defeat Ice Shardlings"),
    b("t5_stalkers", 5, "kill", "snow_stalker", 10, "Defeat Snow Stalkers"),
    b("t5_colossus", 5, "kill", "frost_colossus", 1, "Defeat the Frost Colossus"),
    b("t5_tyrant", 5, "kill", "forge_tyrant", 1, "Defeat the Forge Tyrant"),
    b("t5_crystal", 5, "collect", "frost_crystal", 12, "Bring Frost Crystals"),
    b("t5_frost", 5, "hunt", "frostmere", 40, "Defeat monsters in Frostmere"),
    b("t5_fish", 5, "fish", "", 10, "Catch fish"),
    b("t5_ore", 5, "gather", "", 12, "Mine ore veins"),
  ].map((d) => [d.id, d])
);

/** Weekly jobs, one per tier band: bigger, and worth a lot more. */
export const WEEKLY_BOUNTIES: Record<string, BountyDef> = Object.fromEntries(
  [
    b("w1_meadow", 1, "hunt", "sunveil", 150, "Defeat 150 monsters in Sunveil Meadows"),
    b("w2_hollow", 2, "kill", "hollow_warden", 3, "Defeat the Hollow Warden 3 times"),
    b("w3_ember", 3, "hunt", "emberfall", 150, "Defeat 150 monsters in Emberfall"),
    b("w4_vault", 4, "kill", "forge_tyrant", 2, "Defeat the Forge Tyrant twice"),
    b("w5_frost", 5, "hunt", "frostmere", 200, "Defeat 200 monsters in Frostmere"),
  ].map((d) => [d.id, d])
);

export const BOUNTIES_PER_DAY = 3;
/** Marks for one daily bounty, by tier. */
export const BOUNTY_MARKS = [0, 3, 3, 4, 4, 5];
/** Shards for one daily bounty, by tier. */
export const BOUNTY_SHARDS = [0, 40, 80, 140, 220, 320];
/** Share of the XP to the next level a daily bounty pays. */
export const BOUNTY_XP_PCT = 0.18;
/** Finishing all of today's bounties. */
export const BOUNTY_CHEST = { marks: 5, xpPct: 0.15 };
/** The weekly bounty. */
export const WEEKLY_REWARD = { marks: 25, xpPct: 0.6, enchantCharges: 3 };
/** The first reroll each day is free; the next ones cost this many shards each, rising. */
export const BOUNTY_REROLL_SHARDS = [0, 150, 300, 600];

/** UTC day and week numbers. Bounties turn over at midnight UTC, and weeklies on Thursday 00:00 UTC (day 0 was a Thursday). */
export const bountyDay = (ms: number) => Math.floor(ms / 86_400_000);
export const bountyWeek = (ms: number) => Math.floor(bountyDay(ms) / 7);
export const msToBountyReset = (ms: number) => (bountyDay(ms) + 1) * 86_400_000 - ms;

/** Small, stable string hash (FNV-1a). */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * The character's bounties for the day: from their tier and the one below, never two of a kind,
 * and the same answer every time for the same day. `rerolls` changes only the slots rerolled.
 */
export function dailyBounties(characterId: string, day: number, level: number, rerolls: number[] = []): BountyDef[] {
  const tier = bountyTier(level);
  const pool = Object.values(BOUNTIES).filter((d) => d.tier === tier || d.tier === tier - 1);
  const ranked = (salt: string) => [...pool].sort((a, b) => hash(`${characterId}:${day}:${salt}:${a.id}`) - hash(`${characterId}:${day}:${salt}:${b.id}`));
  const picks: BountyDef[] = [];
  for (let slot = 0; slot < BOUNTIES_PER_DAY; slot++) {
    const order = ranked(`${slot}:${rerolls[slot] ?? 0}`);
    // prefer your own tier, a different kind from the others, and nothing already picked
    const pick =
      order.find((d) => d.tier === tier && !picks.some((p) => p.id === d.id || p.kind === d.kind)) ??
      order.find((d) => !picks.some((p) => p.id === d.id || p.kind === d.kind)) ??
      order.find((d) => !picks.some((p) => p.id === d.id))!;
    picks.push(pick);
  }
  return picks;
}

export function weeklyBounty(level: number): BountyDef {
  const tier = bountyTier(level);
  return Object.values(WEEKLY_BOUNTIES).find((d) => d.tier === tier)!;
}

/** What a character has done on the board. Lives in CharacterProgress. */
export interface BountyState {
  day: number;
  /** Today's bounty ids, fixed at the day's first look so a level-up mid-day doesn't swap them. */
  picks: string[];
  /** Rerolls used per slot today. */
  rerolls: number[];
  /** Kill/hunt/fish/gather progress by bounty id, for today. */
  progress: Record<string, number>;
  /** Bounty ids claimed today. */
  claimed: string[];
  chestClaimed: boolean;
  week: number;
  /** The weekly bounty is fixed when the week starts, so levelling up mid-week doesn't swap it. */
  weeklyId: string;
  weeklyProgress: number;
  weeklyClaimed: boolean;
}

export const NO_BOUNTIES: BountyState = {
  day: -1,
  picks: [],
  rerolls: [],
  progress: {},
  claimed: [],
  chestClaimed: false,
  week: -1,
  weeklyId: "",
  weeklyProgress: 0,
  weeklyClaimed: false,
};

export function normalizeBounties(raw: Partial<BountyState> | null | undefined): BountyState {
  return {
    day: raw?.day ?? -1,
    picks: (raw?.picks ?? []).filter((id) => !!BOUNTIES[id]),
    rerolls: [...(raw?.rerolls ?? [])],
    progress: { ...(raw?.progress ?? {}) },
    claimed: [...(raw?.claimed ?? [])],
    chestClaimed: !!raw?.chestClaimed,
    week: raw?.week ?? -1,
    weeklyId: raw?.weeklyId ?? "",
    weeklyProgress: raw?.weeklyProgress ?? 0,
    weeklyClaimed: !!raw?.weeklyClaimed,
  };
}

/** Roll the board over to `now`: a new day clears the dailies, a new week sets a new weekly. */
export function freshBounties(state: BountyState, now: number, level: number, characterId: string): BountyState {
  const day = bountyDay(now);
  const week = bountyWeek(now);
  let s = state;
  if (s.day !== day || s.picks.length !== BOUNTIES_PER_DAY)
    s = { ...s, day, picks: dailyBounties(characterId, day, level).map((d) => d.id), rerolls: [], progress: {}, claimed: [], chestClaimed: false };
  if (s.week !== week || !WEEKLY_BOUNTIES[s.weeklyId]) s = { ...s, week, weeklyId: weeklyBounty(level).id, weeklyProgress: 0, weeklyClaimed: false };
  return s;
}

/** Does an event move a bounty on? `key` is the mob type for kills, plus the map for hunts. */
export function bountyMatches(def: BountyDef, kind: "kill" | "fish" | "gather", mobType: string, mapId: string): boolean {
  if (kind === "fish" || kind === "gather") return def.kind === kind;
  return (def.kind === "kill" && def.target === mobType) || (def.kind === "hunt" && def.target === mapId);
}

/** How far along a bounty is. Collect bounties read the bag, like quests. */
export function bountyProgress(def: BountyDef, state: BountyState, inventory: { itemId: string; qty: number }[], weekly = false): number {
  if (def.kind === "collect") return Math.min(def.count, inventory.filter((s) => s.itemId === def.target).reduce((n, s) => n + s.qty, 0));
  return Math.min(def.count, weekly ? state.weeklyProgress : state.progress[def.id] ?? 0);
}

/** The Mark Exchange beside the board. `charges` entries bank enchant charges instead of giving an item. */
export interface BountyShopEntry {
  id: string;
  itemId?: string;
  charges?: number;
  qty: number;
  marks: number;
  label: string;
}

export const BOUNTY_SHOP: BountyShopEntry[] = [
  { id: "vials", itemId: "health_vial", qty: 5, marks: 3, label: "5 Health Vials" },
  { id: "greater", itemId: "greater_vial", qty: 3, marks: 6, label: "3 Greater Vials" },
  { id: "cores", itemId: "shard_core", qty: 5, marks: 5, label: "5 Shard Cores" },
  { id: "whetstones", itemId: "whetstone", qty: 2, marks: 6, label: "2 Whetstones" },
  { id: "wood", itemId: "block_pack_wood", qty: 1, marks: 4, label: "Wood block pack" },
  { id: "crystal", itemId: "block_pack_crystal", qty: 1, marks: 8, label: "Crystal block pack" },
  { id: "charge", charges: 1, qty: 1, marks: 12, label: "Enchant charge" },
  { id: "hunter_hat", itemId: "hunter_hat", qty: 1, marks: 60, label: "Bounty Hunter's Hat" },
];

/** A new bounty for one slot: from the same tiers, not one already on the board. Same answer for the same reroll. */
export function rerollBounty(characterId: string, day: number, level: number, picks: string[], slot: number, n: number): BountyDef | null {
  const tier = bountyTier(level);
  const pool = Object.values(BOUNTIES).filter((d) => (d.tier === tier || d.tier === tier - 1) && !picks.includes(d.id));
  if (!pool.length) return null;
  const others = picks.filter((_, i) => i !== slot).map((id) => BOUNTIES[id]?.kind);
  const fresh = pool.filter((d) => !others.includes(d.kind));
  const from = fresh.length ? fresh : pool;
  return [...from].sort((a, b) => hash(`${characterId}:${day}:r${slot}:${n}:${a.id}`) - hash(`${characterId}:${day}:r${slot}:${n}:${b.id}`))[0];
}

/** Shards the next reroll costs, given how many have been used today. */
export const rerollCost = (used: number) => BOUNTY_REROLL_SHARDS[Math.min(used, BOUNTY_REROLL_SHARDS.length - 1)];
