import {
  DERBY_MAP,
  DERBY_PRIZES,
  DERBY_TAKING_PART,
  derbyGoal,
  derbyNow,
  derbySlot,
  nextDerby,
  FISH,
  formatWeight,
  type DerbyEntry,
  type DerbyInfo,
  type DerbySlot,
} from "@lumerus/shared";
import { prisma } from "./db.js";
import { everyoneOnline } from "./parties.js";
import { worldNow } from "./clock.js";

/**
 * The Coral Derby: every two hours, twenty minutes of fishing on Coral Coast, heaviest catch wins.
 * One process-wide board, across every channel of the coast. Prizes go into the database and
 * are claimed by whichever room the winner is in, now or at their next login.
 */

interface Weigh extends DerbyEntry {
  characterId: string;
  at: number;
}

let slot: DerbySlot | null = null;
const board = new Map<string, Weigh>();
let last: DerbyInfo["last"] = null;
let lastSent = "";

/** Rooms register here for the characters they hold, so a prize reaches a winner who is online. */
const prizeHooks = new Map<string, () => void>();
export function onPrize(characterId: string, fn: () => void) {
  prizeHooks.set(characterId, fn);
}
export function offPrize(characterId: string, fn: () => void) {
  if (prizeHooks.get(characterId) === fn) prizeHooks.delete(characterId);
}

function standings(): Weigh[] {
  return [...board.values()].sort((a, b) => b.weight - a.weight || a.at - b.at);
}

export function derbyInfo(): DerbyInfo {
  const now = worldNow();
  const running = derbyNow(now);
  return {
    slot: running ?? nextDerby(now),
    active: !!running,
    now,
    board: running && slot?.index === running.index ? standings().slice(0, 10).map(({ name, weight, species }) => ({ name, weight, species })) : [],
    last,
  };
}

/** A catch on the coast during a derby. Returns your place if it counted. */
export function derbyWeighIn(characterId: string, name: string, mapId: string, species: string, weight: number): number | null {
  const running = derbyNow(worldNow());
  if (!running || mapId !== DERBY_MAP || !slot || slot.index !== running.index) return null;
  if (running.target && running.target !== species) return null;
  const had = board.get(characterId);
  if (!had || weight > had.weight) board.set(characterId, { characterId, name, weight, species, at: Date.now() });
  pushBoard();
  return standings().findIndex((e) => e.characterId === characterId) + 1;
}

function tellAll(text: string) {
  const line = { channel: "global", from: "Coral Derby", text, at: Date.now() };
  for (const [, p] of everyoneOnline()) p.client.send("chat", line);
}

/** Everyone on the coast sees the board change. */
function pushBoard(force = false) {
  const info = derbyInfo();
  const key = JSON.stringify(info);
  if (!force && key === lastSent) return;
  lastSent = key;
  for (const [, p] of everyoneOnline()) if (p.mapId === DERBY_MAP) p.client.send("derby", info);
}

async function finish(done: DerbySlot) {
  const top = standings();
  const goal = derbyGoal(done);
  last = { slot: done, board: top.slice(0, 3).map(({ name, weight, species }) => ({ name, weight, species })) };
  board.clear();
  if (!top.length) {
    tellAll(`The derby is over. Nobody weighed in for "${goal}" this time.`);
    return;
  }
  const podium = top
    .slice(0, 3)
    .map((e, i) => `${i + 1}. ${e.name} (${FISH[e.species]?.name ?? "fish"}, ${formatWeight(e.weight)})`)
    .join("  ");
  tellAll(`The derby is over! ${podium}`);
  const rows = top.map((e, i) => {
    const prize = DERBY_PRIZES[i] ?? DERBY_TAKING_PART;
    return { characterId: e.characterId, place: i + 1, shards: prize.shards, medals: prize.medals, goal };
  });
  await prisma.derbyPrize.createMany({ data: rows });
  for (const r of rows) prizeHooks.get(r.characterId)?.();
}

async function tick() {
  const now = worldNow();
  const running = derbyNow(now);
  if (slot && (!running || running.index !== slot.index)) {
    const done = slot;
    slot = null;
    await finish(done).catch((err) => console.error("derby finish failed", err));
    pushBoard(true);
  }
  if (running && !slot) {
    slot = running;
    board.clear();
    // a derby already under way when the server started is joined quietly
    if (now - running.start < 30_000) tellAll(`The Coral Derby has begun! ${derbyGoal(running)} wins. 20 minutes, on Coral Coast.`);
    pushBoard(true);
  }
  // a reminder five minutes before
  const next = nextDerby(now);
  if (!running && next.start - now <= 5 * 60_000 && next.start - now > 5 * 60_000 - 5_000) tellAll(`The Coral Derby starts in 5 minutes on Coral Coast: ${derbyGoal(next)}.`);
}

setInterval(() => void tick(), 5_000).unref();
void tick();

/** Prizes waiting for this character, taken from the database. */
export async function claimPrizes(characterId: string): Promise<{ place: number; shards: number; medals: number; goal: string }[]> {
  const rows = await prisma.derbyPrize.findMany({ where: { characterId } });
  if (!rows.length) return [];
  await prisma.derbyPrize.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } });
  return rows;
}

export { derbySlot };
