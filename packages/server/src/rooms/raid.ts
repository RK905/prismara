import type { Prisma } from "@prisma/client";
import type { Client } from "@colyseus/core";
import {
  RAID_ATTACKS,
  RAID_COUNTDOWN_MS,
  RAID_ID,
  RAID_LAYOUT,
  RAID_SIGILS_PER_CLEAR,
  RAID_SIZE,
  TELEGRAPH_LANCE,
  TELEGRAPH_REQUIEM,
  TELEGRAPH_SHATTER,
  isoWeek,
  type RaidPhase,
  type RaidRecap,
  type RaidStatus,
} from "@lumerus/shared";
import { prisma } from "../db.js";
import type { WorldState } from "./schema.js";

/**
 * Development only: RAID_TEST_SIZE=2 lets a couple of test characters run the raid. It shrinks
 * the group, scales the boss to match and waives the gear door. Ignored in production.
 */
export const RAID_TEST_SIZE = process.env.NODE_ENV !== "production" ? Math.max(0, Math.floor(Number(process.env.RAID_TEST_SIZE) || 0)) : 0;
export const raidSize = () => RAID_TEST_SIZE || RAID_SIZE;

export async function raidLockedOut(characterId: string): Promise<boolean> {
  const row = await prisma.raidLockout.findUnique({
    where: { characterId_raidId_week: { characterId, raidId: RAID_ID, week: isoWeek() } },
  });
  return !!row;
}

/** The parts of the room the raid needs. Keeps the raid's rules out of GameRoom. */
export interface RaidHost {
  state: WorldState;
  clients: Iterable<Client>;
  broadcast(type: string, msg: unknown): void;
  mobAtk(mobId: string): number;
  /** Back to full health at its home spot, alive, with no target. */
  resetMob(mobId: string): void;
  damagePlayer(sessionId: string, amount: number, sourceId: string): void;
  respawnPlayer(sessionId: string): void;
  setVoxel(x: number, y: number, z: number, id: number): void;
  characterId(sessionId: string): string | undefined;
  /** Write the lockout and the sigils together. False if the lockout was already there, or the write failed. */
  payClear(sessionId: string, amount: number, lockout: Prisma.PrismaPromise<unknown>): Promise<boolean>;
  lock(): void;
}

interface Tally {
  damage: number;
  taken: number;
  deaths: number;
}

const BOSS_ID = "boss_seraph";
const ORDER = ["lance", "shatter", "lance", "shatter", "requiem"] as const;

export class RaidDirector {
  phase: RaidPhase = "gathering";
  readonly need = raidSize();
  private startAt = 0;
  private startedAt = 0;
  private wipeAt = 0;
  private attempt = 1;
  private nextAttackAt = 0;
  private cycle = 0;
  private lastSafe = -1;
  private pending: { until: number; resolve: () => void } | null = null;
  /** Keyed by character, so a reconnect keeps its numbers. */
  private tallies = new Map<string, Tally>();
  private lastStatus = "";

  constructor(private host: RaidHost) {
    // test size only: health shrinks with the group so a short-handed run takes about as long
    if (this.need !== RAID_SIZE)
      host.state.mobs.forEach((mob) => {
        mob.maxHp = Math.round((mob.maxHp * this.need) / RAID_SIZE);
        mob.hp = mob.maxHp;
      });
  }

  /** A dead player stays down while the boss is up; the wipe or the kill raises them. */
  canRespawn(): boolean {
    return this.phase !== "boss" && this.phase !== "wipe";
  }

  status(): RaidStatus {
    return {
      phase: this.phase,
      players: this.host.state.players.size,
      need: this.need,
      startAt: this.phase === "countdown" ? this.startAt : undefined,
      trashLeft: this.trashLeft(),
      attempt: this.attempt,
    };
  }

  private fighting() {
    return this.phase === "trash" || this.phase === "boss";
  }

  private tally(sessionId: string): Tally | null {
    const id = this.host.characterId(sessionId);
    if (!id) return null;
    let t = this.tallies.get(id);
    if (!t) this.tallies.set(id, (t = { damage: 0, taken: 0, deaths: 0 }));
    return t;
  }

  noteDamage(sessionId: string, amount: number) {
    const t = this.fighting() ? this.tally(sessionId) : null;
    if (t) t.damage += amount;
  }

  noteTaken(sessionId: string, amount: number, died: boolean) {
    const t = this.fighting() ? this.tally(sessionId) : null;
    if (!t) return;
    t.taken += amount;
    if (died) t.deaths += 1;
  }

  private trashLeft(): number {
    let n = 0;
    this.host.state.mobs.forEach((m) => {
      if (m.alive && !m.isBoss) n++;
    });
    return n;
  }

  private setGate(gate: { x0: number; x1: number; y0: number; y1: number; z: number }, closed: boolean) {
    for (let x = gate.x0; x <= gate.x1; x++)
      for (let y = gate.y0; y <= gate.y1; y++) this.host.setVoxel(x, y, gate.z, closed ? RAID_LAYOUT.gateBlock : 0);
  }

  private notice(text: string) {
    this.host.broadcast("notice", { text });
  }

  tick(now: number) {
    const players = this.host.state.players.size;
    switch (this.phase) {
      case "gathering":
        if (players >= this.need) {
          this.phase = "countdown";
          this.startAt = now + RAID_COUNTDOWN_MS;
        }
        break;
      case "countdown":
        if (players < this.need) {
          this.phase = "gathering";
          this.notice("Someone left. The gate stays sealed until the group is full again.");
        } else if (now >= this.startAt) {
          this.setGate(RAID_LAYOUT.gateA, false);
          this.phase = "trash";
          this.startedAt = now;
          this.notice("The nave is open. What falls here stays fallen.");
        }
        break;
      case "trash":
        if (this.trashLeft() === 0) {
          this.setGate(RAID_LAYOUT.gateB, false);
          this.phase = "boss";
          this.nextAttackAt = now + 5000;
          this.notice("The sanctum is open. The Glass Seraph is waiting.");
        } else this.checkWipe(now, players);
        break;
      case "boss":
        this.tickBoss(now, players);
        break;
      case "wipe":
        if (now >= this.wipeAt) this.reset();
        break;
      case "cleared":
        break;
    }
    const s = JSON.stringify(this.status());
    if (s !== this.lastStatus) {
      this.lastStatus = s;
      this.host.broadcast("raid", this.status());
    }
  }

  private checkWipe(now: number, players: number) {
    if (!players) return;
    let alive = 0;
    this.host.state.players.forEach((p) => {
      if (!p.dead) alive++;
    });
    if (alive) return;
    this.phase = "wipe";
    this.wipeAt = now + 3500;
    this.clearTelegraph();
    this.notice("The raid has fallen. The Cathedral resets.");
  }

  /** Wipe: everything in the instance comes back, the sanctum seals, the group starts again from the door. */
  private reset() {
    this.host.state.mobs.forEach((_m, id) => this.host.resetMob(id));
    this.setGate(RAID_LAYOUT.gateB, true);
    this.host.state.players.forEach((_p, sid) => this.host.respawnPlayer(sid));
    this.attempt += 1;
    this.cycle = 0;
    this.phase = "trash";
  }

  private clearTelegraph() {
    this.pending = null;
    const boss = this.host.state.mobs.get(BOSS_ID);
    if (boss) boss.telegraph = 0;
  }

  /** Living players inside the sanctum. */
  private engaged(): { sid: string; x: number; z: number }[] {
    const out: { sid: string; x: number; z: number }[] = [];
    this.host.state.players.forEach((p, sid) => {
      if (!p.dead && p.z > RAID_LAYOUT.gateB.z + 0.5) out.push({ sid, x: p.x, z: p.z });
    });
    return out;
  }

  private tickBoss(now: number, players: number) {
    const boss = this.host.state.mobs.get(BOSS_ID);
    if (!boss) return;
    if (!boss.alive) {
      this.clearTelegraph();
      void this.clear(now);
      return;
    }
    this.checkWipe(now, players);
    if (this.phase !== "boss") return;

    if (this.pending) {
      if (now < this.pending.until) return;
      const { resolve } = this.pending;
      this.pending = null;
      boss.telegraph = 0;
      resolve();
      // the Seraph quickens once it is hurt
      this.nextAttackAt = now + (boss.hp < boss.maxHp * 0.4 ? 1800 : 3000);
      return;
    }
    if (now < this.nextAttackAt) return;
    const targets = this.engaged();
    if (!targets.length) return;

    const kind = ORDER[this.cycle++ % ORDER.length];
    const atk = this.host.mobAtk(BOSS_ID);
    const y = boss.y;
    const begin = (code: number, windupMs: number, resolve: () => void) => {
      boss.telegraph = code;
      boss.telegraphUntil = now + windupMs;
      this.pending = { until: now + windupMs, resolve };
      return boss.telegraphUntil;
    };

    if (kind === "lance") {
      const a = RAID_ATTACKS.lance;
      const t = targets[Math.floor(Math.random() * targets.length)];
      const ox = boss.x;
      const oz = boss.z;
      const len = Math.hypot(t.x - ox, t.z - oz) || 1;
      const dx = (t.x - ox) / len;
      const dz = (t.z - oz) / len;
      const until = begin(TELEGRAPH_LANCE, a.windupMs, () => {
        for (const p of this.engaged()) {
          const along = (p.x - ox) * dx + (p.z - oz) * dz;
          const across = Math.abs((p.x - ox) * dz - (p.z - oz) * dx);
          if (along >= 0 && along <= a.length && across <= a.halfWidth) this.host.damagePlayer(p.sid, atk * a.mul, BOSS_ID);
        }
      });
      this.host.broadcast("telegraph", { mobId: BOSS_ID, kind: TELEGRAPH_LANCE, x: ox, y, z: oz, ang: Math.atan2(dx, dz), len: a.length, r: a.halfWidth, until });
    } else if (kind === "shatter") {
      const a = RAID_ATTACKS.shatter;
      const marks = [...targets].sort(() => Math.random() - 0.5).slice(0, a.targets);
      const until = begin(TELEGRAPH_SHATTER, a.windupMs, () => {
        for (const p of this.engaged()) {
          if (marks.some((m) => Math.hypot(p.x - m.x, p.z - m.z) <= a.radius)) this.host.damagePlayer(p.sid, atk * a.mul, BOSS_ID);
        }
      });
      for (const m of marks) this.host.broadcast("telegraph", { mobId: BOSS_ID, kind: TELEGRAPH_SHATTER, x: m.x, y, z: m.z, r: a.radius, until });
    } else {
      const a = RAID_ATTACKS.requiem;
      let i = Math.floor(Math.random() * RAID_LAYOUT.safeSpots.length);
      if (i === this.lastSafe) i = (i + 1) % RAID_LAYOUT.safeSpots.length;
      this.lastSafe = i;
      const safe = RAID_LAYOUT.safeSpots[i];
      const until = begin(TELEGRAPH_REQUIEM, a.windupMs, () => {
        for (const p of this.engaged()) {
          if (Math.hypot(p.x - safe.x, p.z - safe.z) > a.safeRadius) this.host.damagePlayer(p.sid, atk * a.mul, BOSS_ID);
        }
      });
      this.host.broadcast("telegraph", { mobId: BOSS_ID, kind: TELEGRAPH_REQUIEM, x: safe.x, y, z: safe.z, r: a.safeRadius, until });
      this.notice("Requiem! Get to the lit circle.");
    }
  }

  /** The kill: raise the dead, write this week's lockout, pay sigils once, and hand everyone their own recap. */
  private async clear(now: number) {
    this.phase = "cleared";
    this.host.lock();
    this.host.state.players.forEach((p, sid) => {
      if (p.dead) this.host.respawnPlayer(sid);
    });
    const total = [...this.tallies.values()].reduce((n, t) => n + t.damage, 0) || 1;
    const week = isoWeek(now);
    for (const client of this.host.clients) {
      const characterId = this.host.characterId(client.sessionId);
      if (!characterId) continue;
      // the row is the lockout; it goes in with the sigils, or it was already there and nothing is paid
      const paid = await this.host.payClear(client.sessionId, RAID_SIGILS_PER_CLEAR, prisma.raidLockout.create({ data: { characterId, raidId: RAID_ID, week } }));
      const t = this.tallies.get(characterId) ?? { damage: 0, taken: 0, deaths: 0 };
      const recap: RaidRecap = {
        durationMs: now - this.startedAt,
        attempts: this.attempt,
        damage: Math.round(t.damage),
        taken: Math.round(t.taken),
        deaths: t.deaths,
        share: t.damage / total,
        sigils: paid ? RAID_SIGILS_PER_CLEAR : 0,
        paid,
      };
      client.send("raid_clear", recap);
    }
  }
}
