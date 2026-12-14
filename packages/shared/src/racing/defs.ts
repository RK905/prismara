import type { MapId } from "../constants.js";

/**
 * Kart racing: every hub has a circuit of its own. Racers queue with the Rally Marshal, are
 * carried to the track together, and race three laps against each other and against NPC
 * racers who fill the empty grid slots. Everything that decides a result lives here, so the
 * server and the client agree on it and the rules can be tested without a room.
 */

export const RACE_MAPS = ["race_solhaven", "race_coral", "race_ember", "race_frost"] as const;
export type RaceMapId = (typeof RACE_MAPS)[number];
export const isRaceMap = (mapId: string): mapId is RaceMapId => (RACE_MAPS as readonly string[]).includes(mapId);

export const RACE_GRID = 8;
export const RACE_LAPS = 3;
/** Gates per lap, shown on the HUD. Progress itself is tracked continuously along the centre line. */
export const RACE_CHECKPOINTS = 8;
/** From the last entrant arriving to the lights going out. */
export const RACE_COUNTDOWN_MS = 5_000;
/** How long the room waits for queued racers to arrive before starting without them. */
export const RACE_ARRIVE_MS = 12_000;
/** Once the first racer is home, everyone else has this long to finish. */
export const RACE_GRACE_MS = 40_000;
/** No race runs longer than this, whatever happens. */
export const RACE_MAX_MS = 5 * 60_000;
/** The results stay up this long, then everyone is taken back to town. */
export const RACE_RESULTS_MS = 14_000;
/** A queue starts this long after its first entrant, or at once when everyone in it is ready. */
export const RACE_QUEUE_MS = 30_000;
/** The mount every racer sits in on a track. It cannot be ridden anywhere else. */
export const RACE_KART = "race_kart";
/** The car earned with RACE_MOUNT_WINS wins. An ordinary mount: as fast as any other. */
export const RACE_MOUNT = "prism_roadster";
export const RACE_MOUNT_WINS = 100;
/** Role of the NPC who takes entries. */
export const RACE_NPC_ROLE = "race";

/* ------------------------------------------------------------------ karts */

export const KART_STAT_IDS = ["speed", "accel", "handling", "boost"] as const;
export type KartStatId = (typeof KART_STAT_IDS)[number];
export type KartUpgrades = Record<KartStatId, number>;
export const KART_MAX_TIER = 5;
/** Shards for tier 1, 2, ... of any one part. */
export const KART_UPGRADE_COSTS = [120, 300, 650, 1300, 2400] as const;

export const KART_PARTS: Record<KartStatId, { name: string; description: string; perTier: string }> = {
  speed: { name: "Engine", description: "Top speed on the straights.", perTier: "+2% top speed" },
  accel: { name: "Gearbox", description: "How quickly the kart gets back up to speed.", perTier: "+7% acceleration" },
  handling: { name: "Tyres", description: "Sharper steering, and less speed lost off the road.", perTier: "+4% steering, better off-road" },
  boost: { name: "Booster", description: "Boost pads, drift boosts and Zip Sparks last longer.", perTier: "+6% boost time" },
};

export const NO_UPGRADES: KartUpgrades = { speed: 0, accel: 0, handling: 0, boost: 0 };

const tier = (n: unknown) => Math.max(0, Math.min(KART_MAX_TIER, Math.floor(Number(n) || 0)));

export function normalizeUpgrades(raw: Partial<KartUpgrades> | null | undefined): KartUpgrades {
  return { speed: tier(raw?.speed), accel: tier(raw?.accel), handling: tier(raw?.handling), boost: tier(raw?.boost) };
}

/** What the next tier of a part costs, or null when it is as good as it gets. */
export function kartUpgradeCost(upgrades: KartUpgrades, stat: KartStatId): number | null {
  const have = tier(upgrades[stat]);
  return have >= KART_MAX_TIER ? null : KART_UPGRADE_COSTS[have];
}

/** Why a part can't be upgraded right now, or null if it can. */
export function kartUpgradeBlocker(upgrades: KartUpgrades, stat: string, shards: number): string | null {
  if (!(KART_STAT_IDS as readonly string[]).includes(stat)) return "Unknown part";
  const cost = kartUpgradeCost(upgrades, stat as KartStatId);
  if (cost === null) return "Fully upgraded";
  if (shards < cost) return `Needs ${cost} shards`;
  return null;
}

export const kartTierTotal = (u: KartUpgrades) => KART_STAT_IDS.reduce((n, id) => n + tier(u[id]), 0);

export interface KartStats {
  /** Blocks a second flat out on the road. */
  topSpeed: number;
  /** Blocks a second gained each second. */
  accel: number;
  /** Radians a second at full lock. */
  turn: number;
  /** Share of top speed kept off the road. */
  offroad: number;
  /** Speed multiplier while boosting. */
  boostMul: number;
  /** Multiplier on every boost's length. */
  boostTime: number;
}

export function kartStats(upgrades: KartUpgrades): KartStats {
  const u = normalizeUpgrades(upgrades);
  return {
    topSpeed: 14 * (1 + 0.02 * u.speed),
    accel: 9 * (1 + 0.07 * u.accel),
    turn: 2.3 * (1 + 0.04 * u.handling),
    offroad: 0.5 + 0.03 * u.handling,
    boostMul: 1.38,
    boostTime: 1 + 0.06 * u.boost,
  };
}

/** Boost lengths before the Booster's multiplier. */
export const BOOST_PAD_MS = 1300;
export const BOOST_DRIFT_MS = 700;
export const BOOST_SPARK_MS = 2200;
/** A drift has to be held this long to pay out a boost, and one cannot follow another sooner than DRIFT_EVERY_MS. */
export const DRIFT_CHARGE_MS = 700;
export const DRIFT_EVERY_MS = 2500;
/** Hit by something: the kart spins and crawls for this long. */
export const SPIN_MS = 1300;
export const SPIN_SPEED = 0.3;
export const WARD_MS = 10_000;
/** Driving over a boost pad or an item box counts from this far away. */
export const PAD_RADIUS = 2.2;
export const BOX_RADIUS = 1.7;
export const BOX_RESPAWN_MS = 5_000;
export const PUDDLE_RADIUS = 1.5;
export const PUDDLE_LIFE_MS = 45_000;
export const GALE_RADIUS = 9;
export const WISP_DELAY_MS = 1100;

/* ------------------------------------------------------------------ items */

export type RaceItemId = "spark" | "ward" | "puddle" | "wisp" | "gale";

export const RACE_ITEMS: Record<RaceItemId, { name: string; description: string; color: string }> = {
  spark: { name: "Zip Spark", description: "A burst of speed.", color: "#ffd23f" },
  ward: { name: "Bubble Ward", description: "Shrugs off the next thing that hits you.", color: "#7ad8ff" },
  puddle: { name: "Jelly Puddle", description: "Dropped behind you. Whoever drives through it spins.", color: "#b78bff" },
  wisp: { name: "Seeker Wisp", description: "Chases the racer ahead of you and spins them.", color: "#ff7ab0" },
  gale: { name: "Gale Horn", description: "Spins every racer close to you.", color: "#8fe6a0" },
};

/** Odds of each item for a racer in the lead and for one at the back; places in between blend the two. */
const ITEM_ODDS: Record<RaceItemId, [number, number]> = {
  spark: [2, 6],
  ward: [4, 1],
  puddle: [5, 1],
  wisp: [0.5, 5],
  gale: [1, 3],
};

/** What an item box gives. The further back you are, the better your luck. `rnd` is 0..1. */
export function rollRaceItem(place: number, field: number, rnd: number): RaceItemId {
  const back = field > 1 ? Math.max(0, Math.min(1, (place - 1) / (field - 1))) : 0;
  const ids = Object.keys(ITEM_ODDS) as RaceItemId[];
  const weights = ids.map((id) => ITEM_ODDS[id][0] * (1 - back) + ITEM_ODDS[id][1] * back);
  let pick = rnd * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ids.length; i++) {
    pick -= weights[i];
    if (pick < 0) return ids[i];
  }
  return ids[ids.length - 1];
}

/* ---------------------------------------------------------------- rewards */

/** Race points and shards by finishing place, first to eighth. */
export const RACE_POINTS = [10, 8, 6, 5, 4, 3, 2, 1] as const;
export const RACE_SHARDS = [90, 65, 50, 40, 32, 26, 22, 18] as const;
/** Each other player (not NPC) in the race adds this share to the shards, up to RACE_CROWD_CAP of them. */
export const RACE_CROWD_BONUS = 0.1;
export const RACE_CROWD_CAP = 5;
/** Races a day that pay shards in full. After that they pay RACE_TIRED_SHARE; points and wins are never cut. */
export const RACE_DAILY_FULL = 20;
export const RACE_TIRED_SHARE = 0.25;

export interface RaceReward {
  points: number;
  shards: number;
  win: boolean;
}

/**
 * What a place pays. A racer who did not finish before the flag is paid a token for taking
 * part, and only if they got round at least once: standing on the grid earns nothing.
 */
export function raceReward(o: { place: number; finished: boolean; lapsDone: number; humans: number; racesToday: number }): RaceReward {
  if (!o.finished) return o.lapsDone >= 1 ? { points: 1, shards: 10, win: false } : { points: 0, shards: 0, win: false };
  const i = Math.max(0, Math.min(RACE_POINTS.length - 1, Math.floor(o.place) - 1));
  const crowd = 1 + RACE_CROWD_BONUS * Math.max(0, Math.min(RACE_CROWD_CAP, o.humans - 1));
  const tired = o.racesToday >= RACE_DAILY_FULL ? RACE_TIRED_SHARE : 1;
  return { points: RACE_POINTS[i], shards: Math.round(RACE_SHARDS[i] * crowd * tired), win: i === 0 };
}

/* --------------------------------------------------------------- progress */

/** A character's racing career, kept in their progress. */
export interface RacingState {
  upgrades: KartUpgrades;
  points: number;
  wins: number;
  races: number;
  /** Races finished on `day` (a UTC day index), for the daily shard allowance. */
  day: number;
  today: number;
  /** Best race time per track, in milliseconds. */
  best: Record<string, number>;
}

const count = (n: unknown) => Math.max(0, Math.floor(Number(n) || 0));

export function normalizeRacing(raw: Partial<RacingState> | null | undefined): RacingState {
  const best: Record<string, number> = {};
  for (const [id, ms] of Object.entries(raw?.best ?? {})) if (isRaceMap(id) && count(ms) > 0) best[id] = count(ms);
  return {
    upgrades: normalizeUpgrades(raw?.upgrades),
    points: count(raw?.points),
    wins: count(raw?.wins),
    races: count(raw?.races),
    day: Number.isFinite(raw?.day) ? Math.floor(raw!.day!) : -1,
    today: count(raw?.today),
    best,
  };
}

/** Why the roadster can't be claimed, or null if it can. */
export function roadsterBlocker(racing: RacingState, mounts: readonly string[]): string | null {
  if (mounts.includes(RACE_MOUNT)) return "Already yours";
  if (racing.wins < RACE_MOUNT_WINS) return `Win ${RACE_MOUNT_WINS - racing.wins} more race${RACE_MOUNT_WINS - racing.wins === 1 ? "" : "s"}`;
  return null;
}

/* ------------------------------------------------------------------- bots */

/** NPC racers, slowest to quickest. `skill` is the share of a kart's pace they hold through a lap. */
export const RACE_BOTS: { name: string; skill: number; classId: "bladewarden" | "embermage" | "pathfinder" | "duskblade"; look: [number, number, number, number] }[] = [
  { name: "Pip", skill: 0.84, classId: "pathfinder", look: [0, 1, 2, 0] },
  { name: "Nettle", skill: 0.87, classId: "embermage", look: [1, 3, 5, 1] },
  { name: "Brass", skill: 0.9, classId: "bladewarden", look: [2, 0, 1, 2] },
  { name: "Clove", skill: 0.925, classId: "duskblade", look: [0, 4, 6, 3] },
  { name: "Juno", skill: 0.95, classId: "pathfinder", look: [1, 2, 3, 4] },
  { name: "Tansy", skill: 0.97, classId: "embermage", look: [2, 5, 7, 5] },
  { name: "Rook", skill: 0.99, classId: "bladewarden", look: [0, 3, 0, 1] },
];

/* ---------------------------------------------------------------- network */

export type RacePhase = "waiting" | "countdown" | "racing" | "results";

export interface RacerInfo {
  /** Session id of a player, or a bot's id. */
  id: string;
  name: string;
  bot: boolean;
  place: number;
  /** 1..laps */
  lap: number;
  checkpoint: number;
  /** Race time when they crossed the line for the last time, or null while still racing. */
  finishMs: number | null;
  /** Grid slot, which also picks the kart's colour. */
  slot: number;
  spun: boolean;
  warded: boolean;
}

/** What every racer is told a few times a second. */
export interface RaceStatus {
  phase: RacePhase;
  trackId: RaceMapId;
  laps: number;
  /** Server clock when this was sent, when the lights go out, and when the race is called off. */
  now: number;
  goAt: number;
  endsAt: number;
  racers: RacerInfo[];
  /** One flag per item box: still there? */
  boxes: boolean[];
  puddles: { id: number; x: number; z: number }[];
  wisps: { id: number; from: string; to: string; hitAt: number }[];
  /** About the racer this was sent to. */
  me: { item: RaceItemId | null; boostUntil: number; spinUntil: number; wardUntil: number; offCourse: boolean; wrongWay: boolean };
}

export interface RaceResultRow {
  id: string;
  name: string;
  bot: boolean;
  place: number;
  finishMs: number | null;
  points: number;
  shards: number;
}

export interface RaceResults {
  trackId: RaceMapId;
  rows: RaceResultRow[];
  /** Your own line, with your career totals after this race. */
  you: { place: number; finishMs: number | null; points: number; shards: number; win: boolean; wins: number; totalPoints: number; best: boolean; record: boolean } | null;
  /** When everyone is taken back to town (server clock). */
  leaveAt: number;
}

export interface RaceQueueInfo {
  trackId: RaceMapId;
  entrants: { name: string; ready: boolean; tiers: number }[];
  /** Server clock when the race leaves, and now. */
  startsAt: number;
  now: number;
  /** Whether the player this was sent to is in it. */
  joined: boolean;
}

export interface RaceBoardRow {
  name: string;
  points: number;
  wins: number;
  races: number;
}

export interface RaceBoard {
  byPoints: RaceBoardRow[];
  byWins: RaceBoardRow[];
  records: { trackId: string; ms: number; name: string }[];
  /** Where you stand, 1-based, or null if you have not finished a race. */
  rank: { points: number | null; wins: number | null };
}

/** m:ss.cc */
export function formatRaceTime(ms: number): string {
  const t = Math.max(0, Math.round(ms / 10));
  const m = Math.floor(t / 6000);
  const s = Math.floor((t % 6000) / 100);
  return `${m}:${String(s).padStart(2, "0")}.${String(t % 100).padStart(2, "0")}`;
}

export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th"}`;

/** Which hub a track belongs to. Filled in by tracks.ts; here so defs has no cycle with it. */
export type RaceHome = Extract<MapId, "solhaven" | "coral_coast" | "emberfall" | "frostmere">;
