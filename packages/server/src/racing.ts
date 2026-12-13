import { randomUUID } from "node:crypto";
import {
  RACE_GRID,
  RACE_QUEUE_MS,
  TRACK_SPECS,
  kartTierTotal,
  type KartUpgrades,
  type RaceBoard,
  type RaceBoardRow,
  type RaceMapId,
  type RaceQueueInfo,
} from "@lumerus/shared";
import { prisma } from "./db.js";

/**
 * Kart racing outside the race itself: the queues at each Rally Marshal, the races that are
 * about to open, and the leaderboard. One process-wide copy, across every channel of a hub, so
 * players on different channels land on the same grid.
 */

export interface RaceEntrant {
  characterId: string;
  name: string;
  upgrades: KartUpgrades;
  /** The hub channel they queued on, to send them back to. */
  channel: number | undefined;
  ready: boolean;
  send: (type: string, msg: unknown) => void;
}

interface Queue {
  entrants: Map<string, RaceEntrant>;
  startsAt: number;
}

export interface PendingRace {
  trackId: RaceMapId;
  entrants: { characterId: string; channel: number | undefined }[];
  createdAt: number;
}

const queues = new Map<RaceMapId, Queue>();
const pending = new Map<string, PendingRace>();
/** A race nobody turned up for is forgotten after this. */
const PENDING_TTL_MS = 60_000;

function queueOf(characterId: string): [RaceMapId, Queue] | null {
  for (const [id, q] of queues) if (q.entrants.has(characterId)) return [id, q];
  return null;
}

export function raceQueueInfo(trackId: RaceMapId, characterId: string, now = Date.now()): RaceQueueInfo {
  const q = queues.get(trackId);
  return {
    trackId,
    entrants: q ? [...q.entrants.values()].map((e) => ({ name: e.name, ready: e.ready, tiers: kartTierTotal(e.upgrades) })) : [],
    startsAt: q?.startsAt ?? 0,
    now,
    joined: !!q?.entrants.has(characterId),
  };
}

function tell(trackId: RaceMapId) {
  const q = queues.get(trackId);
  if (!q) return;
  for (const e of q.entrants.values()) e.send("race_queue", raceQueueInfo(trackId, e.characterId));
}

/** Sign up for a track. Returns why not, or null when you are in. */
export function raceJoin(trackId: RaceMapId, entrant: RaceEntrant, now = Date.now()): string | null {
  if (!TRACK_SPECS[trackId]) return "No such track";
  const had = queueOf(entrant.characterId);
  if (had && had[0] === trackId) return null;
  if (had) raceLeave(entrant.characterId);
  let q = queues.get(trackId);
  if (!q) queues.set(trackId, (q = { entrants: new Map(), startsAt: now + RACE_QUEUE_MS }));
  if (q.entrants.size >= RACE_GRID) return "This race is full. The next one opens in a moment.";
  if (!q.entrants.size) q.startsAt = now + RACE_QUEUE_MS;
  q.entrants.set(entrant.characterId, { ...entrant, ready: false });
  tell(trackId);
  return null;
}

/** Drop out of whatever queue this character is in: they asked to, or they walked away. */
export function raceLeave(characterId: string) {
  const had = queueOf(characterId);
  if (!had) return;
  const [trackId, q] = had;
  const e = q.entrants.get(characterId);
  q.entrants.delete(characterId);
  e?.send("race_queue", raceQueueInfo(trackId, characterId));
  if (!q.entrants.size) queues.delete(trackId);
  else tell(trackId);
}

/** "Start now": when every entrant has said so, the race leaves without waiting out the clock. */
export function raceReady(characterId: string, now = Date.now()) {
  const had = queueOf(characterId);
  if (!had) return;
  const [trackId, q] = had;
  const e = q.entrants.get(characterId);
  if (!e) return;
  e.ready = true;
  if ([...q.entrants.values()].every((x) => x.ready)) launch(trackId, q, now);
  else tell(trackId);
}

function launch(trackId: RaceMapId, q: Queue, now: number) {
  queues.delete(trackId);
  const raceId = randomUUID();
  pending.set(raceId, { trackId, entrants: [...q.entrants.values()].map((e) => ({ characterId: e.characterId, channel: e.channel })), createdAt: now });
  for (const e of q.entrants.values()) {
    e.send("race_queue", { trackId, entrants: [], startsAt: 0, now, joined: false } satisfies RaceQueueInfo);
    e.send("transfer", { mapId: trackId, raceId });
  }
}

/** Launch every queue whose clock has run out, and forget races nobody came to. */
export function raceQueueTick(now = Date.now()) {
  for (const [trackId, q] of queues) if (q.entrants.size && now >= q.startsAt) launch(trackId, q, now);
  for (const [id, p] of pending) if (now - p.createdAt > PENDING_TTL_MS) pending.delete(id);
}

setInterval(() => raceQueueTick(), 500).unref();

/** The race a room was opened for, if there is one waiting under that id on that track. */
export function pendingRace(raceId: string | undefined, trackId: string): PendingRace | null {
  const p = raceId ? pending.get(raceId) : undefined;
  return p && p.trackId === trackId ? p : null;
}

/** For tests. */
export function resetRaceQueues() {
  queues.clear();
  pending.clear();
}
export const pendingRaceIds = () => [...pending.keys()];

/* ------------------------------------------------------------ leaderboard */

const BOARD_ROWS = 20;
const BOARD_TTL_MS = 10_000;
let board: { at: number; byPoints: RaceBoardRow[]; byWins: RaceBoardRow[]; records: RaceBoard["records"] } | null = null;

/**
 * The write that puts a character's career on the leaderboard. Totals are written whole, not
 * added to, so a write that was lost is made good by the next race.
 */
export function standingWrite(characterId: string, name: string, racing: { points: number; wins: number; races: number }) {
  board = null;
  const data = { name, points: racing.points, wins: racing.wins, races: racing.races };
  return prisma.raceStanding.upsert({ where: { characterId }, create: { characterId, ...data }, update: data });
}

/** Put a race time up against the track's record. True if it beat it (or there was none). */
export async function offerTrackRecord(trackId: string, ms: number, characterId: string, name: string): Promise<boolean> {
  const had = await prisma.raceRecord.findUnique({ where: { trackId } });
  if (had && had.ms <= ms) return false;
  board = null;
  const at = new Date();
  await prisma.raceRecord.upsert({ where: { trackId }, create: { trackId, ms, characterId, name, at }, update: { ms, characterId, name, at } });
  return true;
}

export async function raceBoard(characterId: string): Promise<RaceBoard> {
  const now = Date.now();
  if (!board || now - board.at > BOARD_TTL_MS) {
    const pick = { name: true, points: true, wins: true, races: true } as const;
    const [byPoints, byWins, records] = await Promise.all([
      prisma.raceStanding.findMany({ orderBy: [{ points: "desc" }, { updatedAt: "asc" }], take: BOARD_ROWS, select: pick }),
      prisma.raceStanding.findMany({ orderBy: [{ wins: "desc" }, { points: "desc" }], take: BOARD_ROWS, select: pick }),
      prisma.raceRecord.findMany({ select: { trackId: true, ms: true, name: true } }),
    ]);
    board = { at: now, byPoints, byWins, records };
  }
  const mine = await prisma.raceStanding.findUnique({ where: { characterId }, select: { points: true, wins: true } });
  const rank = mine
    ? {
        points: (await prisma.raceStanding.count({ where: { points: { gt: mine.points } } })) + 1,
        wins: (await prisma.raceStanding.count({ where: { wins: { gt: mine.wins } } })) + 1,
      }
    : { points: null, wins: null };
  return { byPoints: board.byPoints, byWins: board.byWins, records: board.records, rank };
}
