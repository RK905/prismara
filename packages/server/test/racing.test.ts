import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import {
  KART_MAX_TIER,
  KART_STAT_IDS,
  KART_UPGRADE_COSTS,
  NO_UPGRADES,
  RACE_BOTS,
  RACE_CHECKPOINTS,
  RACE_COUNTDOWN_MS,
  RACE_GRID,
  RACE_LAPS,
  RACE_MAPS,
  RACE_MOUNT,
  RACE_MOUNT_WINS,
  RACE_POINTS,
  RACE_QUEUE_MS,
  RACE_RESULTS_MS,
  RACE_SHARDS,
  RACE_DAILY_FULL,
  SPEED_BURST_S,
  TRACK_OF_HOME,
  TRACK_SPECS,
  advanceProgress,
  checkpointOf,
  getMap,
  kartStats,
  kartTierTotal,
  kartUpgradeBlocker,
  kartUpgradeCost,
  lapOf,
  lapsDone,
  nearestOnPath,
  normalizeRacing,
  normalizeUpgrades,
  raceFinished,
  raceOrder,
  raceReward,
  roadsterBlocker,
  rollRaceItem,
  spendSpeedBudget,
  startProgress,
  trackLayout,
  type RaceResults,
  type RaceStatus,
} from "@lumerus/shared";
import { RaceDirector, type RaceHost, type RacePay } from "../src/rooms/race.js";
import { pendingRace, pendingRaceIds, raceJoin, raceLeave, raceQueueInfo, raceQueueTick, raceReady, resetRaceQueues, type RaceEntrant } from "../src/racing.js";

const layout = trackLayout("race_solhaven");
const N = layout.path.length;

/** Drive a progress record along the centre line from path index `from`, `blocks` points on, a step at a time. */
function driveAlong(p: ReturnType<typeof startProgress>, from: number, blocks: number, step = 1) {
  for (let k = step; k <= blocks; k += step) {
    const q = layout.path[(((from + k) % N) + N) % N];
    advanceProgress(layout, p, q.x, q.z);
  }
}

describe("tracks", () => {
  it("every hub has a circuit of its own", () => {
    assert.deepEqual(Object.values(TRACK_OF_HOME).sort(), [...RACE_MAPS].sort());
    for (const id of RACE_MAPS) assert.equal(TRACK_OF_HOME[TRACK_SPECS[id].home], id);
  });

  for (const id of RACE_MAPS) {
    it(`${id} is a closed loop a kart can drive`, () => {
      const l = trackLayout(id);
      const n = l.path.length;
      assert.ok(n > 250, "long enough to be a lap");
      for (let i = 0; i < n; i++) {
        const a = l.path[i], b = l.path[(i + 1) % n];
        const gap = Math.hypot(b.x - a.x, b.z - a.z);
        assert.ok(gap > 0.6 && gap < 1.4, `points a block apart (${gap} at ${i})`);
        // the whole road, kerbs and verge fit on the map
        assert.ok(a.x > l.halfWidth + 3 && a.z > l.halfWidth + 3 && a.x < l.size - l.halfWidth - 3 && a.z < l.size - l.halfWidth - 3);
      }
      // no leg of the track comes close enough to another for a racer to hop across
      for (let i = 0; i < n; i += 3)
        for (let j = i + 40; j < n; j += 3) {
          if (n - j + i < 40) continue;
          assert.ok(Math.hypot(l.path[i].x - l.path[j].x, l.path[i].z - l.path[j].z) > l.halfWidth * 2 + 6, `legs ${i} and ${j} are apart`);
        }
      assert.equal(l.grid.length, RACE_GRID);
      for (const g of l.grid) {
        assert.ok(nearestOnPath(l.path, g.x, g.z, g.idx, 3, 3).dist < l.halfWidth, "grid slot is on the road");
        assert.ok(g.idx < n && g.idx > n - 30, "grid is just behind the line");
      }
      assert.equal(new Set(l.grid.map((g) => `${g.x.toFixed(1)},${g.z.toFixed(1)}`)).size, RACE_GRID);
      for (const p of [...l.pads, ...l.boxes]) assert.ok(nearestOnPath(l.path, p.x, p.z, p.idx, 3, 3).dist < l.halfWidth);
    });
  }
});

describe("progress, checkpoints and laps", () => {
  it("starts behind the line on lap 1 with nothing done", () => {
    const p = startProgress(layout, 0);
    assert.ok(p.total < 0);
    assert.equal(lapsDone(layout, p), 0);
    assert.equal(lapOf(layout, p), 1);
    assert.equal(raceFinished(layout, p), false);
  });

  it("counts a lap each time the whole circuit is driven, and finishes after the last", () => {
    const p = startProgress(layout, 3);
    const from = layout.grid[3].idx;
    driveAlong(p, from, N - from + 2);
    assert.equal(lapsDone(layout, p), 0);
    assert.equal(lapOf(layout, p), 1);
    let at = 2;
    for (let lap = 1; lap <= RACE_LAPS; lap++) {
      driveAlong(p, at, N - 6);
      assert.equal(lapsDone(layout, p), lap - 1, "not counted before the line");
      at += N - 6;
      driveAlong(p, at, 6);
      at += 6;
      assert.equal(lapsDone(layout, p), lap);
      assert.equal(raceFinished(layout, p), lap === RACE_LAPS);
    }
    assert.equal(lapOf(layout, p), RACE_LAPS, "the lap shown never passes the last");
  });

  it("passes the checkpoints in order through a lap", () => {
    const p = startProgress(layout, 0);
    driveAlong(p, layout.grid[0].idx, N - layout.grid[0].idx);
    const seen: number[] = [];
    for (let k = 1; k < N; k++) {
      const q = layout.path[k];
      advanceProgress(layout, p, q.x, q.z);
      const c = checkpointOf(layout, p);
      if (seen[seen.length - 1] !== c) seen.push(c);
    }
    assert.deepEqual(seen, Array.from({ length: RACE_CHECKPOINTS }, (_, i) => i));
  });

  it("gives nothing for turning up further round than a kart could have driven", () => {
    const p = startProgress(layout, 0);
    driveAlong(p, layout.grid[0].idx, N - layout.grid[0].idx + 10);
    const before = p.total;
    // straight to the far side of the circuit, then to the last corner before the line
    for (const jump of [Math.floor(N / 2), N - 40]) {
      const q = layout.path[jump];
      advanceProgress(layout, p, q.x, q.z);
      assert.ok(p.total <= before + 1, `a jump to ${jump} is not progress`);
      assert.equal(lapsDone(layout, p), 0);
    }
    assert.equal(p.onCourse, false);
    // back where they left the road, the count carries on from there
    const back = layout.path[12];
    advanceProgress(layout, p, back.x, back.z);
    assert.equal(p.onCourse, true);
    assert.ok(Math.abs(p.total - 12) <= 1);
  });

  it("cannot be skipped through: a whole lap needs every part of the track", () => {
    const p = startProgress(layout, 0);
    driveAlong(p, layout.grid[0].idx, N - layout.grid[0].idx + 5);
    // hop a quarter of the track at a time, as a teleporting client would
    for (let k = 1; k <= 4 * RACE_LAPS; k++) {
      const q = layout.path[(5 + Math.floor((N * k) / 4)) % N];
      advanceProgress(layout, p, q.x, q.z);
    }
    assert.equal(lapsDone(layout, p), 0);
    assert.equal(raceFinished(layout, p), false);
  });

  it("gains nothing from crossing the line backwards and forwards", () => {
    const p = startProgress(layout, 0);
    driveAlong(p, layout.grid[0].idx, N - layout.grid[0].idx + 4);
    for (let i = 0; i < 20; i++) {
      for (const idx of [2, 0, N - 2, N - 4, N - 2, 0, 2, 4]) advanceProgress(layout, p, layout.path[idx].x, layout.path[idx].z);
    }
    assert.equal(lapsDone(layout, p), 0);
    assert.ok(p.total <= 5);
  });

  it("does not count from well off the road", () => {
    const p = startProgress(layout, 0);
    const q = layout.path[layout.grid[0].idx + 3];
    advanceProgress(layout, p, q.x + 40, q.z + 40);
    assert.equal(p.onCourse, false);
  });
});

describe("placement", () => {
  it("puts finishers first by time, then the rest by distance, ties to the lower slot", () => {
    const order = raceOrder([
      { id: "far", finishMs: null, total: 700, slot: 0 },
      { id: "slow", finishMs: 91_000, total: 936, slot: 1 },
      { id: "near", finishMs: null, total: 120, slot: 2 },
      { id: "quick", finishMs: 84_500, total: 936, slot: 7 },
      { id: "tieB", finishMs: null, total: 300, slot: 5 },
      { id: "tieA", finishMs: null, total: 300, slot: 4 },
    ]);
    assert.deepEqual(order.map((r) => r.id), ["quick", "slow", "far", "tieA", "tieB", "near"]);
  });
});

describe("rewards", () => {
  it("pays points and shards by place, falling all the way down", () => {
    for (let place = 1; place <= RACE_GRID; place++) {
      const r = raceReward({ place, finished: true, lapsDone: RACE_LAPS, humans: 1, racesToday: 0 });
      assert.equal(r.points, RACE_POINTS[place - 1]);
      assert.equal(r.shards, RACE_SHARDS[place - 1]);
      assert.equal(r.win, place === 1);
      if (place > 1) assert.ok(RACE_POINTS[place - 1] < RACE_POINTS[place - 2] && RACE_SHARDS[place - 1] < RACE_SHARDS[place - 2]);
    }
  });

  it("pays a token for a race not finished, and nothing for sitting on the grid", () => {
    assert.deepEqual(raceReward({ place: 1, finished: false, lapsDone: 2, humans: 1, racesToday: 0 }), { points: 1, shards: 10, win: false });
    assert.deepEqual(raceReward({ place: 1, finished: false, lapsDone: 0, humans: 4, racesToday: 0 }), { points: 0, shards: 0, win: false });
  });

  it("pays more shards in company, up to a cap, and never more points", () => {
    const alone = raceReward({ place: 2, finished: true, lapsDone: 3, humans: 1, racesToday: 0 });
    const three = raceReward({ place: 2, finished: true, lapsDone: 3, humans: 3, racesToday: 0 });
    const full = raceReward({ place: 2, finished: true, lapsDone: 3, humans: 8, racesToday: 0 });
    assert.equal(three.shards, Math.round(alone.shards * 1.2));
    assert.equal(full.shards, Math.round(alone.shards * 1.5));
    assert.equal(full.points, alone.points);
  });

  it("cuts shards, not points or wins, after the day's allowance", () => {
    const fresh = raceReward({ place: 1, finished: true, lapsDone: 3, humans: 1, racesToday: RACE_DAILY_FULL - 1 });
    const tired = raceReward({ place: 1, finished: true, lapsDone: 3, humans: 1, racesToday: RACE_DAILY_FULL });
    assert.equal(fresh.shards, RACE_SHARDS[0]);
    assert.ok(tired.shards < fresh.shards / 2);
    assert.equal(tired.points, fresh.points);
    assert.equal(tired.win, true);
  });
});

describe("kart upgrades", () => {
  it("cost more each tier and stop at the cap", () => {
    for (let i = 1; i < KART_UPGRADE_COSTS.length; i++) assert.ok(KART_UPGRADE_COSTS[i] > KART_UPGRADE_COSTS[i - 1]);
    assert.equal(KART_UPGRADE_COSTS.length, KART_MAX_TIER);
    for (const stat of KART_STAT_IDS) {
      const u = { ...NO_UPGRADES };
      for (let t = 0; t < KART_MAX_TIER; t++) {
        assert.equal(kartUpgradeCost(u, stat), KART_UPGRADE_COSTS[t]);
        u[stat] += 1;
      }
      assert.equal(kartUpgradeCost(u, stat), null);
      assert.equal(kartUpgradeBlocker(u, stat, 1e9), "Fully upgraded");
    }
  });

  it("are refused without the shards, or for a part that does not exist", () => {
    assert.equal(kartUpgradeBlocker(NO_UPGRADES, "speed", KART_UPGRADE_COSTS[0] - 1), `Needs ${KART_UPGRADE_COSTS[0]} shards`);
    assert.equal(kartUpgradeBlocker(NO_UPGRADES, "speed", KART_UPGRADE_COSTS[0]), null);
    assert.equal(kartUpgradeBlocker(NO_UPGRADES, "rockets", 1e9), "Unknown part");
    assert.equal(kartUpgradeBlocker(NO_UPGRADES, "__proto__", 1e9), "Unknown part");
  });

  it("are clamped when read, whatever was saved", () => {
    assert.deepEqual(normalizeUpgrades({ speed: 99, accel: -3, handling: 2.9, boost: Number.NaN }), { speed: KART_MAX_TIER, accel: 0, handling: 2, boost: 0 });
    assert.deepEqual(normalizeUpgrades(null), NO_UPGRADES);
    assert.equal(kartTierTotal({ speed: 1, accel: 2, handling: 3, boost: 4 }), 10);
  });

  it("make the kart better, a little at a time", () => {
    const base = kartStats(NO_UPGRADES);
    const max = kartStats({ speed: 5, accel: 5, handling: 5, boost: 5 });
    assert.ok(max.topSpeed > base.topSpeed && max.topSpeed <= base.topSpeed * 1.12, "top speed is an edge, not another class");
    assert.ok(max.accel > base.accel && max.turn > base.turn && max.offroad > base.offroad && max.boostTime > base.boostTime);
    assert.ok(max.offroad < 1);
  });
});

describe("the hundred-win car", () => {
  const career = (wins: number) => normalizeRacing({ wins });
  it("is locked below 100 wins and says how many are left", () => {
    assert.equal(roadsterBlocker(career(0), []), `Win ${RACE_MOUNT_WINS} more races`);
    assert.equal(roadsterBlocker(career(RACE_MOUNT_WINS - 1), []), "Win 1 more race");
  });
  it("opens at 100, once", () => {
    assert.equal(RACE_MOUNT_WINS, 100);
    assert.equal(roadsterBlocker(career(100), ["spirit_fox"]), null);
    assert.equal(roadsterBlocker(career(250), []), null);
    assert.equal(roadsterBlocker(career(250), [RACE_MOUNT]), "Already yours");
  });
  it("reads a damaged career as an empty one", () => {
    const r = normalizeRacing({ wins: -5, points: Number.NaN, best: { race_solhaven: 80_000, nowhere: 5 } as Record<string, number> });
    assert.equal(r.wins, 0);
    assert.equal(r.points, 0);
    assert.deepEqual(r.best, { race_solhaven: 80_000 });
  });
});

describe("the speed limit", () => {
  it("holds a kart that reports itself too fast to what it could have driven", () => {
    const b = { left: 0, at: 0 };
    let moved = 0;
    // ten seconds of claiming 40 blocks a second in a 14 a second kart
    for (let t = 50; t <= 10_000; t += 50) moved += spendSpeedBudget(b, t, 14, 2);
    assert.ok(moved <= 14 * 10 * 1.13, `moved ${moved}`);
    assert.ok(moved >= 14 * 10 * 0.99);
  });
  it("lets an honest kart through in full, late reports and all", () => {
    const b = { left: 0, at: 0 };
    let asked = 0, moved = 0;
    for (let t = 50; t <= 10_000; t += 50) {
      // every so often a batch arrives late
      if (t % 1000 === 500 || t % 1000 === 550) continue;
      const d = t % 1000 === 600 ? 14 * 0.15 : 14 * 0.05;
      asked += d;
      moved += spendSpeedBudget(b, t, 14, d);
    }
    assert.ok(Math.abs(asked - moved) < 0.001);
  });
  it("saves up no more than a moment's driving", () => {
    const b = { left: 0, at: 0 };
    assert.ok(spendSpeedBudget(b, 60_000, 14, 500) <= 14 * SPEED_BURST_S + 0.001);
  });
});

describe("item boxes", () => {
  it("favour the back of the field", () => {
    const count = (place: number) => {
      const got: Record<string, number> = {};
      for (let i = 0; i < 1000; i++) {
        const id = rollRaceItem(place, 8, (i + 0.5) / 1000);
        got[id] = (got[id] ?? 0) + 1;
      }
      return got;
    };
    const first = count(1), last = count(8);
    assert.ok((last.wisp ?? 0) > (first.wisp ?? 0) * 3);
    assert.ok((last.spark ?? 0) > (first.spark ?? 0));
    assert.ok((first.ward ?? 0) > (last.ward ?? 0));
  });
});

/* ------------------------------------------------------------- the queue */

describe("the queue at the Rally Marshal", () => {
  beforeEach(() => resetRaceQueues());
  const sent: Record<string, { type: string; msg: any }[]> = {};
  const entrant = (id: string, channel = 1): RaceEntrant => {
    sent[id] = [];
    return { characterId: id, name: id, upgrades: { ...NO_UPGRADES }, channel, ready: false, send: (type, msg) => sent[id].push({ type, msg }) };
  };
  const transfers = (id: string) => sent[id].filter((m) => m.type === "transfer");

  it("leaves when its clock runs out, sending everyone to the same race", () => {
    assert.equal(raceJoin("race_solhaven", entrant("a", 1), 1000), null);
    assert.equal(raceJoin("race_solhaven", entrant("b", 2), 5000), null);
    const info = raceQueueInfo("race_solhaven", "a", 6000);
    assert.equal(info.entrants.length, 2);
    assert.equal(info.joined, true);
    assert.equal(info.startsAt, 1000 + RACE_QUEUE_MS);
    raceQueueTick(1000 + RACE_QUEUE_MS - 1);
    assert.equal(transfers("a").length, 0);
    raceQueueTick(1000 + RACE_QUEUE_MS);
    assert.equal(transfers("a").length, 1);
    assert.equal(transfers("b").length, 1);
    const raceId = transfers("a")[0].msg.raceId;
    assert.equal(transfers("b")[0].msg.raceId, raceId);
    assert.equal(transfers("a")[0].msg.mapId, "race_solhaven");
    const race = pendingRace(raceId, "race_solhaven");
    assert.deepEqual(race?.entrants, [{ characterId: "a", channel: 1 }, { characterId: "b", channel: 2 }]);
    assert.equal(raceQueueInfo("race_solhaven", "a").entrants.length, 0, "the queue is empty again");
  });

  it("leaves at once when everyone in it is ready, and not before", () => {
    raceJoin("race_frost", entrant("a"), 0);
    raceJoin("race_frost", entrant("b"), 0);
    raceReady("a", 100);
    assert.equal(transfers("a").length, 0);
    raceReady("b", 200);
    assert.equal(transfers("a").length, 1);
    assert.equal(transfers("b").length, 1);
  });

  it("only opens a race for the track it was made for, and only to an id it issued", () => {
    raceJoin("race_coral", entrant("a"), 0);
    raceReady("a", 0);
    const [raceId] = pendingRaceIds();
    assert.ok(pendingRace(raceId, "race_coral"));
    assert.equal(pendingRace(raceId, "race_ember"), null);
    assert.equal(pendingRace("made-up", "race_coral"), null);
    assert.equal(pendingRace(undefined, "race_coral"), null);
  });

  it("takes no more than a grid's worth, and one queue per racer", () => {
    for (let i = 0; i < RACE_GRID; i++) assert.equal(raceJoin("race_ember", entrant(`p${i}`), 0), null);
    assert.match(raceJoin("race_ember", entrant("late"), 0) ?? "", /full/);
    // signing up somewhere else takes you out of the first queue
    assert.equal(raceJoin("race_coral", entrant("p0"), 0), null);
    assert.equal(raceQueueInfo("race_ember", "p0").entrants.length, RACE_GRID - 1);
    assert.equal(raceQueueInfo("race_ember", "p0").joined, false);
    assert.equal(raceJoin("race_ember", entrant("late"), 0), null);
  });

  it("forgets a racer who leaves, and does not launch an empty queue", () => {
    raceJoin("race_solhaven", entrant("a"), 0);
    raceLeave("a");
    raceQueueTick(RACE_QUEUE_MS * 2);
    assert.equal(transfers("a").length, 0);
    assert.equal(pendingRaceIds().length, 0);
  });
});

/* -------------------------------------------------------------- the race */

interface Rig {
  director: RaceDirector;
  now: number;
  sent: Record<string, { type: string; msg: any }[]>;
  paid: { sid: string; result: RacePay }[];
  home: string[];
  bots: string[];
  locked: number;
  /** Run the race clock on, in 50 ms ticks. */
  run(ms: number): void;
  last<T>(sid: string, type: string): T | undefined;
}

function rig(expected: number, wins = 0): Rig {
  const sent: Rig["sent"] = {};
  const r: Rig = {
    director: undefined as unknown as RaceDirector,
    now: 1_000_000,
    sent,
    paid: [],
    home: [],
    bots: [],
    locked: 0,
    run(ms) {
      for (let t = 0; t < ms; t += 50) {
        r.now += 50;
        r.director.tick(r.now, 0.05);
      }
    },
    last(sid, type) {
      const all = (sent[sid] ?? []).filter((m) => m.type === type);
      return all[all.length - 1]?.msg;
    },
  };
  const host: RaceHost = {
    addBot: (id) => void r.bots.push(id),
    moveBot: () => {},
    send: (sid, type, msg) => void (sent[sid] ??= []).push({ type, msg }),
    place: () => {},
    onRoad: () => true,
    pay: async (sid, result) => {
      r.paid.push({ sid, result });
      const reward = raceReward({ place: result.place, finished: result.finishMs !== null, lapsDone: result.lapsDone, humans: result.humans, racesToday: 0 });
      return { points: reward.points, shards: reward.shards, wins: wins + (reward.win ? 1 : 0), totalPoints: reward.points, best: true, record: false };
    },
    sendHome: (sid) => void r.home.push(sid),
    lock: () => void r.locked++,
  };
  // a fixed dice roll, so no test turns on luck
  r.director = new RaceDirector(host, layout, expected, r.now, () => 0.5);
  return r;
}

/** Drive a player round the centre line at `speed` blocks a second for `ms`, reporting every 50 ms as a client does. */
function drive(r: Rig, sid: string, speed: number, ms: number, state: { s: number }) {
  for (let t = 0; t < ms; t += 50) {
    r.now += 50;
    state.s += speed * 0.05;
    const i = ((Math.floor(state.s) % N) + N) % N;
    r.director.move(sid, layout.path[i].x, layout.path[i].z, 0, r.now);
    r.director.tick(r.now, 0.05);
    if (r.director.phase !== "racing") return;
  }
}

const flush = () => new Promise<void>((res) => setImmediate(res));

describe("a race", () => {
  it("waits for its field, counts down, and fills the empty slots with NPC racers", () => {
    const r = rig(2);
    assert.ok(r.director.join("a", "Ada", NO_UPGRADES, r.now));
    r.run(1000);
    assert.equal(r.director.phase, "waiting", "one of two has arrived");
    assert.ok(r.director.join("b", "Bo", NO_UPGRADES, r.now));
    r.run(100);
    assert.equal(r.director.phase, "countdown");
    assert.equal(r.locked, 1);
    assert.equal(r.bots.length, RACE_GRID - 2);
    assert.equal(r.director.ids().length, RACE_GRID);
    assert.equal(r.director.join("c", "Late", NO_UPGRADES, r.now), null, "the grid is closed once the lights start");
    const slots = r.director.ids().map((id) => r.director.peek(id)!.slot);
    assert.equal(new Set(slots).size, RACE_GRID);
    const status = r.last<RaceStatus>("a", "race")!;
    assert.equal(status.racers.length, RACE_GRID);
    assert.equal(status.racers.filter((x) => x.bot).length, RACE_GRID - 2);
    r.run(RACE_COUNTDOWN_MS);
    assert.equal(r.director.phase, "racing");
  });

  it("starts without a racer who never arrives", () => {
    const r = rig(3);
    r.director.join("a", "Ada", NO_UPGRADES, r.now);
    r.run(13_000);
    assert.notEqual(r.director.phase, "waiting");
    assert.equal(r.bots.length, RACE_GRID - 1);
  });

  it("holds every kart on the grid until the lights go out", () => {
    const r = rig(1);
    const at = r.director.join("a", "Ada", NO_UPGRADES, r.now)!;
    r.run(100);
    assert.equal(r.director.phase, "countdown");
    const ahead = layout.path[40];
    assert.deepEqual(r.director.move("a", ahead.x, ahead.z, 0, r.now), { x: at.x, z: at.z });
    r.run(RACE_COUNTDOWN_MS - 500);
    assert.deepEqual(r.director.move("a", ahead.x, ahead.z, 0, r.now), { x: at.x, z: at.z });
    assert.ok(r.director.peek("a")!.progress.total < 0);
  });

  it("gives NPC racers the players' kart, and a spread of skill", () => {
    const r = rig(1);
    const tuned = { speed: 5, accel: 0, handling: 0, boost: 5 };
    r.director.join("a", "Ada", tuned, r.now);
    r.run(200);
    const bots = r.bots.map((id) => r.director.peek(id)!);
    for (const b of bots) assert.equal(b.stats.topSpeed, kartStats(tuned).topSpeed);
    assert.ok(new Set(bots.map((b) => b.skill)).size === bots.length);
    assert.ok(Math.max(...bots.map((b) => b.skill)) < 1, "no NPC drives a perfect lap");
    assert.equal(bots.length, Math.min(RACE_BOTS.length, RACE_GRID - 1));
  });

  it("runs to the flag: laps, a finishing place, pay, results, and the trip home", async () => {
    const r = rig(1);
    r.director.join("a", "Ada", NO_UPGRADES, r.now);
    r.run(100 + RACE_COUNTDOWN_MS);
    assert.equal(r.director.phase, "racing");
    const state = { s: layout.grid[r.director.peek("a")!.slot].idx - N };
    const top = kartStats(NO_UPGRADES).topSpeed;
    // a clean, honest drive a touch under flat out
    drive(r, "a", top * 0.97, 30_000, state);
    const mid = r.director.peek("a")!;
    assert.ok(mid.lap >= 2, "a lap is behind us after half a minute");
    assert.equal(mid.finishMs, null);
    drive(r, "a", top * 0.97, 120_000, state);
    await flush();
    assert.equal(r.director.phase, "results");
    const me = r.director.peek("a")!;
    assert.ok(me.finishMs !== null && me.finishMs > 60_000 && me.finishMs < 80_000, `finished in ${me.finishMs}`);
    assert.equal(r.paid.length, 1, "paid once");
    assert.equal(r.paid[0].sid, "a");
    assert.equal(r.paid[0].result.finishMs, me.finishMs);
    assert.equal(r.paid[0].result.lapsDone, RACE_LAPS);
    assert.equal(r.paid[0].result.humans, 1);
    const results = r.last<RaceResults>("a", "race_results")!;
    assert.equal(results.rows.length, RACE_GRID);
    assert.deepEqual(results.rows.map((x) => x.place), [1, 2, 3, 4, 5, 6, 7, 8]);
    assert.equal(results.you!.place, r.paid[0].result.place);
    assert.equal(results.you!.points, RACE_POINTS[results.you!.place - 1]);
    assert.equal(results.you!.win, results.you!.place === 1);
    // NPCs take places but never prizes
    for (const row of results.rows.filter((x) => x.bot)) assert.equal(row.points + row.shards, 0);
    // finishers are listed by time
    const times = results.rows.filter((x) => x.finishMs !== null).map((x) => x.finishMs!);
    assert.deepEqual(times, [...times].sort((a, b) => a - b));
    assert.equal(r.home.length, 0);
    r.run(RACE_RESULTS_MS + 100);
    assert.deepEqual(r.home, ["a"]);
    r.run(5000);
    assert.equal(r.paid.length, 1);
    assert.deepEqual(r.home, ["a"], "sent home once");
  });

  it("does not let a kart that reports the finish line get there any faster", async () => {
    const r = rig(1);
    r.director.join("a", "Ada", NO_UPGRADES, r.now);
    r.run(100 + RACE_COUNTDOWN_MS);
    // every report claims to be somewhere round the track, hopping a third of a lap at a time
    for (let k = 1; k <= 200; k++) {
      r.now += 50;
      const q = layout.path[(k * Math.floor(N / 3)) % N];
      r.director.move("a", q.x, q.z, 0, r.now);
      r.director.tick(r.now, 0.05);
    }
    const me = r.director.peek("a")!;
    assert.equal(me.finishMs, null);
    assert.ok(me.progress.total < N, "ten seconds of teleporting is not a lap");
  });

  it("holds a speeding kart to its kart's pace", () => {
    const r = rig(1);
    r.director.join("a", "Ada", NO_UPGRADES, r.now);
    r.run(100 + RACE_COUNTDOWN_MS);
    const start = r.director.peek("a")!.progress.total;
    const state = { s: layout.grid[r.director.peek("a")!.slot].idx - N };
    const top = kartStats(NO_UPGRADES).topSpeed;
    drive(r, "a", top * 3, 10_000, state);
    const gained = r.director.peek("a")!.progress.total - start;
    assert.ok(gained <= top * 10 * 1.2, `covered ${gained} blocks in ten seconds`);
  });

  it("pays a racer who is still out when everyone else is home only a token, and one who left nothing", async () => {
    const r = rig(3);
    for (const id of ["a", "b", "c"]) r.director.join(id, id, NO_UPGRADES, r.now);
    r.run(100 + RACE_COUNTDOWN_MS);
    const top = kartStats(NO_UPGRADES).topSpeed;
    const sa = { s: layout.grid[r.director.peek("a")!.slot].idx - N };
    const sb = { s: layout.grid[r.director.peek("b")!.slot].idx - N };
    r.director.leave("c");
    // a drives the race; b drives one lap and parks
    for (let t = 0; t < 200_000 && r.director.phase === "racing"; t += 50) {
      r.now += 50;
      sa.s += top * 0.97 * 0.05;
      if (sb.s < N + 20) sb.s += top * 0.9 * 0.05;
      for (const [id, st] of [["a", sa], ["b", sb]] as const) {
        const i = ((Math.floor(st.s) % N) + N) % N;
        r.director.move(id, layout.path[i].x, layout.path[i].z, 0, r.now);
      }
      r.director.tick(r.now, 0.05);
    }
    await flush();
    assert.equal(r.director.phase, "results");
    const a = r.paid.find((p) => p.sid === "a")!;
    const b = r.paid.find((p) => p.sid === "b")!;
    assert.ok(a.result.finishMs !== null);
    assert.equal(b.result.finishMs, null);
    assert.equal(b.result.lapsDone, 1);
    assert.equal(a.result.humans, 3, "the crowd bonus counts who took the start");
    assert.ok(b.result.place > a.result.place);
    assert.equal(r.paid.find((p) => p.sid === "c"), undefined, "a racer who left is not paid");
    assert.deepEqual(raceReward({ place: b.result.place, finished: false, lapsDone: 1, humans: 3, racesToday: 0 }), { points: 1, shards: 10, win: false });
    const results = r.last<RaceResults>("b", "race_results")!;
    assert.equal(results.you!.win, false);
    assert.equal(results.rows.find((x) => x.id === "c"), undefined);
  });

  it("is called off at the time limit even if nobody finishes", async () => {
    const r = rig(1);
    r.director.join("a", "Ada", NO_UPGRADES, r.now);
    r.run(100 + RACE_COUNTDOWN_MS);
    r.run(5 * 60_000 + 1000);
    await flush();
    assert.equal(r.director.phase, "results");
    assert.equal(r.paid.length, 1);
    assert.equal(r.paid[0].result.finishMs, null);
    assert.equal(r.paid[0].result.lapsDone, 0);
  });
});

describe("rally marshals", () => {
  // the client's reach: E talks to someone within 3.2 blocks, and a gate prompts within its radius + 1.2
  const TALK = 3.2;
  const GATE = 1.2;
  for (const home of Object.keys(TRACK_OF_HOME) as (keyof typeof TRACK_OF_HOME)[]) {
    it(`${home}: nowhere within reach of the marshal is also within reach of a gate`, () => {
      const map = getMap(home);
      const marshal = map.npcs.find((n) => n.role === "race");
      assert.ok(marshal, "the hub has a Rally Marshal");
      for (const p of map.portals) {
        const d = Math.hypot(p.position.x - marshal.position.x, p.position.y - marshal.position.y, p.position.z - marshal.position.z);
        assert.ok(d >= TALK + p.radius + GATE, `${marshal.name} stands ${d.toFixed(1)} from the gate to ${p.label}`);
      }
    });
  }
});
