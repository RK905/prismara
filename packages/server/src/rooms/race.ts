import {
  BOOST_DRIFT_MS,
  BOOST_PAD_MS,
  BOOST_SPARK_MS,
  BOX_RADIUS,
  BOX_RESPAWN_MS,
  DRIFT_EVERY_MS,
  GALE_RADIUS,
  NO_UPGRADES,
  PAD_RADIUS,
  PUDDLE_LIFE_MS,
  PUDDLE_RADIUS,
  RACE_ARRIVE_MS,
  RACE_BOTS,
  RACE_COUNTDOWN_MS,
  RACE_GRACE_MS,
  RACE_GRID,
  RACE_MAX_MS,
  RACE_RESULTS_MS,
  SPIN_MS,
  SPIN_SPEED,
  WARD_MS,
  WISP_DELAY_MS,
  advanceProgress,
  checkpointOf,
  kartStats,
  lapOf,
  lapsDone,
  normalizeUpgrades,
  raceFinished,
  raceOrder,
  raceReward,
  rollRaceItem,
  spendSpeedBudget,
  startProgress,
  trackHeading,
  type KartStats,
  type KartUpgrades,
  type RaceItemId,
  type RacePhase,
  type RaceProgress,
  type RaceResultRow,
  type RaceResults,
  type RaceStatus,
  type RacerInfo,
  type SpeedBudget,
  type TrackLayout,
} from "@lumerus/shared";

/** What the room does for a race. Everything else about a race is decided in here. */
export interface RaceHost {
  /** Put an NPC racer on the grid. */
  addBot(id: string, bot: (typeof RACE_BOTS)[number], x: number, z: number, yaw: number): void;
  moveBot(id: string, x: number, z: number, yaw: number, moving: boolean): void;
  send(sid: string, type: string, msg: unknown): void;
  /** Stand a player somewhere and tell their client so. */
  place(sid: string, x: number, z: number, yaw: number): void;
  /** Is this spot on the road (rather than the grass beside it)? */
  onRoad(x: number, z: number): boolean;
  /** Pay a player for their race and write it down. Resolves to their career after it, or null if it could not be saved. */
  pay(sid: string, result: RacePay): Promise<RacePaid | null>;
  /** Take a player back to the hub they queued in. */
  sendHome(sid: string): void;
  /** No more arrivals: the race has its field. */
  lock(): void;
}

export interface RacePay {
  place: number;
  finishMs: number | null;
  lapsDone: number;
  /** Players (not NPCs) who took the start. */
  humans: number;
}

export interface RacePaid {
  /** What was actually paid: the room knows how many races the player has had today. */
  points: number;
  shards: number;
  wins: number;
  totalPoints: number;
  best: boolean;
  record: boolean;
}

interface Racer {
  id: string;
  name: string;
  bot: boolean;
  slot: number;
  stats: KartStats;
  progress: RaceProgress;
  finishMs: number | null;
  /** A player who left before the flag. */
  gone: boolean;
  x: number;
  z: number;
  yaw: number;
  budget: SpeedBudget;
  item: RaceItemId | null;
  boostUntil: number;
  spinUntil: number;
  wardUntil: number;
  driftAt: number;
  resetAt: number;
  /** When the racer was last somewhere their position counted. */
  onCourseAt: number;
  /* bots only */
  skill: number;
  /** Distance along the lap, in blocks, and across the road. */
  s: number;
  lane: number;
  speed: number;
  useAt: number;
}

const STATUS_EVERY_MS = 250;
/** A boost a racer's own client started is honoured for a moment after the server thinks it ended. */
const BOOST_GRACE_MS = 350;
/** Off the course this long, a racer is put back on it. */
const OFF_COURSE_MS = 3500;
const RESET_EVERY_MS = 3000;

export class RaceDirector {
  phase: RacePhase = "waiting";
  private racers = new Map<string, Racer>();
  private createdAt: number;
  goAt = 0;
  endsAt = 0;
  private leaveAt = 0;
  private boxes: number[];
  private puddles: { id: number; x: number; z: number; by: string; armedAt: number; until: number }[] = [];
  private wisps: { id: number; from: string; to: string; hitAt: number }[] = [];
  private seq = 1;
  private statusAt = 0;
  private dirty = false;
  private humansAtStart = 0;
  private settled = false;
  /** How sharply the track bends at each path point, 0 (straight) upward. */
  private bend: number[];

  constructor(
    private host: RaceHost,
    readonly layout: TrackLayout,
    /** How many players were sent here from the queue. */
    private expected: number,
    now: number,
    private rnd: () => number = Math.random,
  ) {
    this.createdAt = now;
    this.boxes = layout.boxes.map(() => 0);
    const n = layout.path.length;
    this.bend = layout.path.map((_, i) => {
      const a = trackHeading(layout.path, i).yaw, b = trackHeading(layout.path, (i + 8) % n).yaw;
      let d = Math.abs(b - a);
      if (d > Math.PI) d = Math.PI * 2 - d;
      return d;
    });
  }

  get size() {
    return this.racers.size;
  }

  has(sid: string) {
    return this.racers.has(sid);
  }

  private humans(): Racer[] {
    return [...this.racers.values()].filter((r) => !r.bot && !r.gone);
  }

  private freeSlot(): number {
    const used = new Set([...this.racers.values()].map((r) => r.slot));
    for (let s = 0; s < RACE_GRID; s++) if (!used.has(s)) return s;
    return -1;
  }

  private makeRacer(id: string, name: string, bot: boolean, slot: number, upgrades: KartUpgrades, now: number): Racer {
    const g = this.layout.grid[slot];
    return {
      id,
      name,
      bot,
      slot,
      stats: kartStats(upgrades),
      progress: startProgress(this.layout, slot),
      finishMs: null,
      gone: false,
      x: g.x,
      z: g.z,
      yaw: g.yaw,
      budget: { left: 0, at: now },
      item: null,
      boostUntil: 0,
      spinUntil: 0,
      wardUntil: 0,
      driftAt: 0,
      resetAt: 0,
      onCourseAt: now,
      skill: 1,
      s: g.idx,
      lane: slot % 2 === 0 ? -2.2 : 2.2,
      speed: 0,
      useAt: 0,
    };
  }

  /** A player arrived from the queue. Returns where they start, or null if the race has already gone. */
  join(sid: string, name: string, upgrades: KartUpgrades, now: number): { x: number; z: number; yaw: number } | null {
    if (this.phase !== "waiting") return null;
    const slot = this.freeSlot();
    if (slot < 0) return null;
    const r = this.makeRacer(sid, name, false, slot, normalizeUpgrades(upgrades), now);
    this.racers.set(sid, r);
    this.dirty = true;
    return { x: r.x, z: r.z, yaw: r.yaw };
  }

  /** A player left the room. Before the lights their slot is simply free again; after, they are out of the race. */
  leave(sid: string) {
    const r = this.racers.get(sid);
    if (!r) return;
    if (this.phase === "waiting") this.racers.delete(sid);
    else r.gone = true;
    this.dirty = true;
  }

  /* ------------------------------------------------------------ the phases */

  tick(now: number, dt: number) {
    if (this.phase === "waiting") {
      const here = this.humans().length;
      if (here > 0 && (here >= this.expected || now - this.createdAt >= RACE_ARRIVE_MS)) this.startCountdown(now);
    } else if (this.phase === "countdown") {
      if (now >= this.goAt) {
        this.phase = "racing";
        for (const r of this.racers.values()) r.budget = { left: 0, at: now };
        this.dirty = true;
      }
    } else if (this.phase === "racing") {
      for (const r of this.racers.values()) if (r.bot) this.driveBot(r, now, dt);
      this.tickTrack(now);
      const out = this.humans().filter((r) => r.finishMs === null);
      if (!out.length || now >= this.endsAt) void this.finish(now);
    } else if (this.phase === "results" && this.settled && now >= this.leaveAt) {
      this.settled = false;
      for (const r of this.humans()) this.host.sendHome(r.id);
    }
    if (this.dirty || now - this.statusAt >= STATUS_EVERY_MS) this.pushStatus(now);
  }

  private startCountdown(now: number) {
    this.phase = "countdown";
    this.goAt = now + RACE_COUNTDOWN_MS;
    this.endsAt = this.goAt + RACE_MAX_MS;
    this.host.lock();
    const humans = this.humans();
    this.humansAtStart = humans.length;
    // NPC racers drive what the players drive, part for part on average, so upgrades are an edge
    // over other players' karts and not a way to leave the NPCs standing
    const avg = (pick: (u: KartStats) => number) => humans.reduce((n, r) => n + pick(r.stats), 0) / humans.length;
    const botStats: KartStats = { ...kartStats(NO_UPGRADES), topSpeed: avg((s) => s.topSpeed), boostTime: avg((s) => s.boostTime) };
    // the quickest NPCs take the first free slots, so a lone player starts among them, not ahead
    const field = [...RACE_BOTS].sort((a, b) => b.skill - a.skill).slice(0, RACE_GRID - this.racers.size);
    for (const bot of field) {
      const slot = this.freeSlot();
      if (slot < 0) break;
      const id = `bot_${slot}`;
      const r = this.makeRacer(id, bot.name, true, slot, NO_UPGRADES, now);
      r.stats = botStats;
      r.skill = bot.skill;
      this.racers.set(id, r);
      this.host.addBot(id, bot, r.x, r.z, r.yaw);
    }
    this.dirty = true;
  }

  /* ---------------------------------------------------------------- racers */

  /** How fast a kart may go right now. */
  private allowedSpeed(r: Racer, now: number, grace = 0): number {
    let v = r.stats.topSpeed;
    const boosting = r.boostUntil + grace > now;
    if (boosting) v *= r.stats.boostMul;
    else if (!this.host.onRoad(r.x, r.z)) v *= Math.min(1, r.stats.offroad + (grace ? 0.15 : 0));
    if (r.spinUntil > now) v *= SPIN_SPEED + (grace ? 0.1 : 0);
    return v;
  }

  /**
   * A player says where they are. Returns where they may be: on the grid until the lights go
   * out, and afterwards no further from where they were than their kart could have carried them.
   */
  move(sid: string, x: number, z: number, yaw: number, now: number): { x: number; z: number } {
    const r = this.racers.get(sid);
    if (!r) return { x, z };
    if (this.phase === "waiting" || this.phase === "countdown") return { x: r.x, z: r.z };
    const dx = x - r.x, dz = z - r.z;
    const dist = Math.hypot(dx, dz);
    const ok = spendSpeedBudget(r.budget, now, this.allowedSpeed(r, now, BOOST_GRACE_MS), dist);
    if (dist > 0) {
      r.x += (dx / dist) * ok;
      r.z += (dz / dist) * ok;
    }
    r.yaw = yaw;
    if (this.phase === "racing" && r.finishMs === null) this.passed(r, now);
    return { x: r.x, z: r.z };
  }

  /** The room moved a racer (a wall was in the way): keep our copy in step. */
  correct(sid: string, x: number, z: number) {
    const r = this.racers.get(sid);
    if (!r) return;
    r.x = x;
    r.z = z;
  }

  /** Everything that happens because of where a racer now is. */
  private passed(r: Racer, now: number) {
    if (!r.bot) {
      advanceProgress(this.layout, r.progress, r.x, r.z);
      if (r.progress.onCourse) r.onCourseAt = now;
      else if (now - r.onCourseAt > OFF_COURSE_MS) this.putBack(r, now);
    }
    for (const pad of this.layout.pads)
      if (Math.hypot(pad.x - r.x, pad.z - r.z) <= PAD_RADIUS) r.boostUntil = Math.max(r.boostUntil, now + BOOST_PAD_MS * r.stats.boostTime);
    if (!r.item)
      for (let i = 0; i < this.layout.boxes.length; i++) {
        const box = this.layout.boxes[i];
        if (this.boxes[i] > now || Math.hypot(box.x - r.x, box.z - r.z) > BOX_RADIUS) continue;
        this.boxes[i] = now + BOX_RESPAWN_MS;
        const order = this.order();
        r.item = rollRaceItem(order.indexOf(r) + 1, order.length, this.rnd());
        if (r.bot) r.useAt = now + 1200 + this.rnd() * 4000;
        this.fx({ kind: "pickup", id: r.id, item: r.item });
        this.dirty = true;
        break;
      }
    for (const p of this.puddles) {
      if (p.until <= now || p.armedAt > now || Math.hypot(p.x - r.x, p.z - r.z) > PUDDLE_RADIUS) continue;
      p.until = 0;
      this.hit(r, now, p.by, "puddle");
    }
    if (raceFinished(this.layout, r.progress)) {
      r.finishMs = now - this.goAt;
      // the first one home starts the clock on everyone else
      this.endsAt = Math.min(this.endsAt, now + RACE_GRACE_MS);
      this.fx({ kind: "finish", id: r.id, place: this.order().indexOf(r) + 1 });
      this.dirty = true;
    }
  }

  private putBack(r: Racer, now: number) {
    const p = this.layout.path[r.progress.idx];
    r.x = p.x;
    r.z = p.z;
    r.yaw = trackHeading(this.layout.path, r.progress.idx).yaw;
    r.onCourseAt = now;
    r.resetAt = now;
    r.progress.onCourse = true;
    r.budget = { left: 0, at: now };
    this.host.place(r.id, r.x, r.z, r.yaw);
  }

  /** A player asked to be put back on the road. */
  reset(sid: string, now: number) {
    const r = this.racers.get(sid);
    if (!r || this.phase !== "racing" || r.finishMs !== null || now - r.resetAt < RESET_EVERY_MS) return;
    this.putBack(r, now);
  }

  /** A player finished charging a drift. */
  drift(sid: string, now: number) {
    const r = this.racers.get(sid);
    if (!r || this.phase !== "racing" || now - r.driftAt < DRIFT_EVERY_MS || r.spinUntil > now) return;
    r.driftAt = now;
    r.boostUntil = Math.max(r.boostUntil, now + BOOST_DRIFT_MS * r.stats.boostTime);
  }

  private hit(victim: Racer, now: number, by: string, item: RaceItemId) {
    if (victim.finishMs !== null || victim.gone) return;
    if (victim.wardUntil > now) {
      victim.wardUntil = 0;
      this.fx({ kind: "ward", id: victim.id, by, item });
    } else {
      victim.spinUntil = now + SPIN_MS;
      victim.boostUntil = 0;
      this.fx({ kind: "hit", id: victim.id, by, item });
    }
    this.dirty = true;
  }

  useItem(sid: string, now: number) {
    const r = this.racers.get(sid);
    if (!r || !r.item || this.phase !== "racing" || r.finishMs !== null || r.spinUntil > now) return;
    const item = r.item;
    r.item = null;
    this.dirty = true;
    if (item === "spark") r.boostUntil = Math.max(r.boostUntil, now + BOOST_SPARK_MS * r.stats.boostTime);
    else if (item === "ward") r.wardUntil = now + WARD_MS;
    else if (item === "puddle") {
      const back = 2.6;
      this.puddles.push({ id: this.seq++, x: r.x - Math.sin(r.yaw) * back, z: r.z - Math.cos(r.yaw) * back, by: r.id, armedAt: now + 500, until: now + PUDDLE_LIFE_MS });
    } else if (item === "wisp") {
      const order = this.order();
      const ahead = order[order.indexOf(r) - 1];
      if (ahead && ahead.finishMs === null) this.wisps.push({ id: this.seq++, from: r.id, to: ahead.id, hitAt: now + WISP_DELAY_MS });
      // nobody to chase: the wisp gives the leader a short push instead
      else r.boostUntil = Math.max(r.boostUntil, now + (BOOST_SPARK_MS / 2) * r.stats.boostTime);
    } else if (item === "gale") {
      for (const o of this.racers.values()) if (o !== r && Math.hypot(o.x - r.x, o.z - r.z) <= GALE_RADIUS) this.hit(o, now, r.id, "gale");
    }
    this.fx({ kind: "use", id: r.id, item });
  }

  private tickTrack(now: number) {
    for (let i = this.wisps.length - 1; i >= 0; i--) {
      const w = this.wisps[i];
      if (w.hitAt > now) continue;
      this.wisps.splice(i, 1);
      const target = this.racers.get(w.to);
      if (target) this.hit(target, now, w.from, "wisp");
    }
    if (this.puddles.some((p) => p.until <= now)) {
      this.puddles = this.puddles.filter((p) => p.until > now);
      this.dirty = true;
    }
  }

  /* ------------------------------------------------------------------ bots */

  private driveBot(r: Racer, now: number, dt: number) {
    if (r.finishMs !== null) {
      // over the line: roll on a little way and stop
      r.speed = Math.max(0, r.speed - 9 * dt);
    } else {
      const n = this.layout.path.length;
      const i = ((Math.floor(r.s) % n) + n) % n;
      // lift for what is coming, the more the sharper it is and the less sure the driver
      const corner = Math.max(this.bend[i], this.bend[(i + 6) % n]);
      const care = 1 - Math.min(0.26, corner * (0.42 - r.skill * 0.3));
      let want = r.stats.topSpeed * r.skill * care;
      if (r.boostUntil > now) want *= r.stats.boostMul;
      if (r.spinUntil > now) want = r.stats.topSpeed * SPIN_SPEED;
      // a gentle elastic to the players: NPCs far in front ease off, NPCs far behind find a little more
      const lead = Math.max(...this.humans().map((h) => h.progress.total), -Infinity);
      if (Number.isFinite(lead)) {
        const gap = r.progress.total - lead;
        if (gap > 45) want *= 0.93;
        else if (gap < -70) want *= 1.05;
      }
      const rate = r.speed < want ? r.stats.accel : 16;
      r.speed += Math.max(-rate * dt, Math.min(rate * dt, want - r.speed));
      if (r.item && now >= r.useAt) this.useItem(r.id, now);
    }
    const step = r.speed * dt;
    r.s += step;
    const n = this.layout.path.length;
    const i = ((Math.floor(r.s) % n) + n) % n;
    // each NPC keeps to its own line and wanders a little either side of it
    const home = ((r.slot % 4) - 1.5) * 1.5;
    r.lane += (home + Math.sin(r.s / 23 + r.slot * 1.7) * 1.1 - r.lane) * Math.min(1, dt * 1.5);
    const h = trackHeading(this.layout.path, i);
    const p = this.layout.path[i], q = this.layout.path[(i + 1) % n];
    const t = r.s - Math.floor(r.s);
    r.x = p.x + (q.x - p.x) * t + h.dz * r.lane;
    r.z = p.z + (q.z - p.z) * t - h.dx * r.lane;
    r.yaw = h.yaw;
    if (r.finishMs === null) {
      r.progress.idx = i;
      r.progress.total += step;
      this.passed(r, now);
    }
    this.host.moveBot(r.id, r.x, r.z, r.yaw, r.speed > 0.5);
  }

  /* ------------------------------------------------------------- reporting */

  private order(): Racer[] {
    return raceOrder([...this.racers.values()].filter((r) => !r.gone).map((r) => ({ r, finishMs: r.finishMs, total: r.progress.total, slot: r.slot }))).map((e) => e.r);
  }

  private fx(msg: { kind: string; id: string; by?: string; item?: RaceItemId; place?: number }) {
    for (const r of this.humans()) this.host.send(r.id, "race_fx", msg);
  }

  status(sid: string, now: number): RaceStatus {
    const order = this.order();
    const me = this.racers.get(sid);
    const racers: RacerInfo[] = order.map((r, i) => ({
      id: r.id,
      name: r.name,
      bot: r.bot,
      place: i + 1,
      lap: lapOf(this.layout, r.progress),
      checkpoint: checkpointOf(this.layout, r.progress),
      finishMs: r.finishMs,
      slot: r.slot,
      spun: r.spinUntil > now,
      warded: r.wardUntil > now,
    }));
    return {
      phase: this.phase,
      trackId: this.layout.id,
      laps: this.layout.laps,
      now,
      goAt: this.goAt,
      endsAt: this.endsAt,
      racers,
      boxes: this.boxes.map((t) => t <= now),
      puddles: this.puddles.map(({ id, x, z }) => ({ id, x, z })),
      wisps: this.wisps.map(({ id, from, to, hitAt }) => ({ id, from, to, hitAt })),
      me: {
        item: me?.item ?? null,
        boostUntil: me?.boostUntil ?? 0,
        spinUntil: me?.spinUntil ?? 0,
        wardUntil: me?.wardUntil ?? 0,
        offCourse: !!me && !me.progress.onCourse && me.finishMs === null && this.phase === "racing",
        wrongWay: false,
      },
    };
  }

  private pushStatus(now: number) {
    this.statusAt = now;
    this.dirty = false;
    for (const r of this.humans()) this.host.send(r.id, "race", this.status(r.id, now));
  }

  /** The flag: work out the order, pay every player still here, and show the results. */
  private async finish(now: number) {
    if (this.phase !== "racing") return;
    this.phase = "results";
    this.leaveAt = now + RACE_RESULTS_MS;
    const order = this.order();
    const rows: RaceResultRow[] = [];
    const paid = new Map<string, RacePaid | null>();
    await Promise.all(
      order.map(async (r, i) => {
        const laps = lapsDone(this.layout, r.progress);
        // NPCs race for the fun of it; a player's line is filled in with what the room actually paid
        const reward = r.bot ? { points: 0, shards: 0 } : raceReward({ place: i + 1, finished: r.finishMs !== null, lapsDone: laps, humans: this.humansAtStart, racesToday: 0 });
        const row: RaceResultRow = { id: r.id, name: r.name, bot: r.bot, place: i + 1, finishMs: r.finishMs, points: reward.points, shards: reward.shards };
        rows[i] = row;
        if (r.bot) return;
        const got = await this.host.pay(r.id, { place: i + 1, finishMs: r.finishMs, lapsDone: laps, humans: this.humansAtStart }).catch((err) => {
          console.error("race pay failed", err);
          return null;
        });
        paid.set(r.id, got);
        if (got) {
          row.points = got.points;
          row.shards = got.shards;
        }
      }),
    );
    for (const r of this.humans()) {
      const row = rows.find((x) => x.id === r.id);
      const got = paid.get(r.id);
      const results: RaceResults = {
        trackId: this.layout.id,
        rows,
        you: row
          ? { place: row.place, finishMs: row.finishMs, points: row.points, shards: row.shards, win: row.place === 1 && row.finishMs !== null, wins: got?.wins ?? 0, totalPoints: got?.totalPoints ?? 0, best: !!got?.best, record: !!got?.record }
          : null,
        leaveAt: this.leaveAt,
      };
      this.host.send(r.id, "race_results", results);
    }
    this.settled = true;
    this.dirty = true;
  }

  /* --------------------------------------------------------- for the tests */

  /** A racer's standing, for tests and logs. */
  peek(id: string) {
    const r = this.racers.get(id);
    return r ? { ...r, progress: { ...r.progress }, lap: lapOf(this.layout, r.progress) } : undefined;
  }

  ids() {
    return [...this.racers.keys()];
  }
}
