/**
 * World-wide tallies shown on the login screen: monsters slain, fish caught and the like.
 * Rooms call `tally` as things happen; the sums are kept in memory and written back in batches,
 * so a kill never waits on the database.
 *
 * This lives in the process. A second game process would add its own batches to the same rows,
 * which is fine: every write is an increment.
 */
import { matchMaker } from "@colyseus/core";
import { prisma } from "./db.js";

export type Tally = "monstersSlain" | "fishCaught";

const totals = new Map<string, number>();
const unsaved = new Map<string, number>();
const FLUSH_MS = 20_000;
let warned = false;

function complain(what: string, e: unknown) {
  if (warned) return;
  warned = true;
  console.warn(`World stats: ${what}. Tallies stay in memory until the WorldStat table exists (pnpm --filter @lumerus/server db:push).`, e instanceof Error ? e.message : e);
}

const loaded = prisma.worldStat
  .findMany()
  .then((rows) => {
    for (const r of rows) totals.set(r.key, (totals.get(r.key) ?? 0) + r.value);
  })
  .catch((e) => complain("could not load", e));

export function tally(key: Tally, n = 1) {
  totals.set(key, (totals.get(key) ?? 0) + n);
  unsaved.set(key, (unsaved.get(key) ?? 0) + n);
}

export async function flushStats() {
  const batch = [...unsaved];
  unsaved.clear();
  for (const [key, n] of batch) {
    try {
      await prisma.worldStat.upsert({ where: { key }, create: { key, value: n }, update: { value: { increment: n } } });
    } catch (e) {
      // keep it for the next round
      unsaved.set(key, (unsaved.get(key) ?? 0) + n);
      complain("could not save", e);
    }
  }
}

setInterval(() => void flushStats(), FLUSH_MS).unref();
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => {
    void flushStats().finally(() => process.exit(0));
  });
}

export interface WorldStats {
  online: number;
  heroes: number;
  guilds: number;
  raidClears: number;
  monstersSlain: number;
  fishCaught: number;
}

let cached: { at: number; stats: WorldStats } | null = null;
const CACHE_MS = 10_000;

/** Everything the login screen shows. Counts only: nothing here names a player. */
export async function worldStats(): Promise<WorldStats> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.stats;
  await loaded;
  const [rooms, heroes, guilds, raidClears] = await Promise.all([
    matchMaker.query({ name: "game" }),
    prisma.character.count(),
    prisma.guild.count(),
    prisma.raidLockout.count(),
  ]);
  const stats: WorldStats = {
    online: rooms.reduce((n, r) => n + r.clients, 0),
    heroes,
    guilds,
    raidClears,
    monstersSlain: totals.get("monstersSlain") ?? 0,
    fishCaught: totals.get("fishCaught") ?? 0,
  };
  cached = { at: Date.now(), stats };
  return stats;
}
