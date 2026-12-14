import type { Client } from "@colyseus/core";
import {
  CROWD_EVERY,
  CROWD_FULL,
  INTEREST_ENTER,
  INTEREST_FAR_EVERY,
  INTEREST_LEAVE,
  INTEREST_NEAR,
  packMob,
  packPos,
  type DropEntry,
  type PosMessage,
} from "@lumerus/shared";
import type { DropState, MobState, PlayerState } from "./schema.js";

const NEAR2 = INTEREST_NEAR * INTEREST_NEAR;
const ENTER2 = INTEREST_ENTER * INTEREST_ENTER;
const LEAVE2 = INTEREST_LEAVE * INTEREST_LEAVE;
/** How often a client's crowd ranking and its list of drops are worked out again, in ticks. */
const SLOW_EVERY = 5;

/** Is (x, z) close enough to this player that they should hear about what happens there? */
export function inEarshot(p: { x: number; z: number }, x: number, z: number): boolean {
  const dx = p.x - x;
  const dz = p.z - z;
  return dx * dx + dz * dz <= LEAVE2;
}

/** View state per thing, indexed by its nid: not in view, told since it last changed, or owed an update. */
const ABSENT = 0;
const FRESH = 1;
const STALE = 2;

interface View {
  players: Uint8Array;
  playerCount: number;
  /** With more than CROWD_FULL players in view, a flag per nid for the ones that still get full-rate updates. Null when there is no crowd. */
  full: Uint8Array | null;
  mobs: Uint8Array;
  drops: Set<string>;
}

/** A view array long enough to index `nid`. */
function fit(a: Uint8Array, nid: number): Uint8Array {
  if (nid < a.length) return a;
  const b = new Uint8Array(Math.max(nid + 1, a.length * 2));
  b.set(a);
  return b;
}

/** One tick's copy of a player or mob, read once so the pair loop touches only plain values. */
interface Snap {
  id: string;
  nid: number;
  x: number;
  z: number;
  partyId: string;
  guild: string;
  q: number[];
  changed: boolean;
}

type Each<T> = { forEach(cb: (v: T, id: string) => void): void; get(id: string): T | undefined };

/**
 * Who hears about what. Each tick every client gets one `pos` message holding only what is in
 * its view and has changed: players, mobs and drops.
 *
 * Players close by arrive every tick, further out every few ticks, beyond the edge never. Party
 * members are always in view. In a crowd only the CROWD_FULL that matter most (party, guild,
 * then nearest) keep that rate; everyone else in view is drawn but updated about once a second.
 *
 * This compares every viewer with every player, which is fine for a few hundred in a room.
 * Past that it wants a grid.
 */
export class PositionSync {
  private lastPlayer = new Map<string, number[]>();
  private lastMob = new Map<string, number[]>();
  private views = new Map<string, View>();
  /** A race: everyone sees everyone, wherever on the track they are, at full rate. */
  seeAll = false;

  /** A player left the room. Their nid may be handed to someone else, so every view forgets it. */
  remove(sessionId: string) {
    const nid = this.lastPlayer.get(sessionId)?.[0];
    this.lastPlayer.delete(sessionId);
    this.views.delete(sessionId);
    if (nid === undefined) return;
    for (const view of this.views.values()) {
      if (nid < view.players.length && view.players[nid] !== ABSENT) {
        view.players[nid] = ABSENT;
        view.playerCount--;
      }
    }
  }

  private snap(id: string, nid: number, x: number, z: number, partyId: string, guild: string, q: number[], last: Map<string, number[]>): Snap {
    const was = last.get(id);
    let changed = !was;
    if (was) for (let i = 0; i < q.length; i++) if (was[i] !== q[i]) changed = true;
    last.set(id, q);
    return { id, nid, x, z, partyId, guild, q, changed };
  }

  tick(tick: number, players: Each<PlayerState>, mobs: Each<MobState>, drops: Each<DropState>, clients: Iterable<Client>) {
    const playerList: Snap[] = [];
    const bySid = new Map<string, Snap>();
    players.forEach((p, sid) => {
      const q: number[] = [];
      packPos(q, p.nid, p.x, p.y, p.z, p.yaw, p.anim);
      const snap = this.snap(sid, q[0], p.x, p.z, p.partyId, p.guild, q, this.lastPlayer);
      playerList.push(snap);
      bySid.set(sid, snap);
    });
    const mobList: Snap[] = [];
    mobs.forEach((m, id) => {
      const q: number[] = [];
      packMob(q, m.nid, m.x, m.y, m.z, m.hp);
      mobList.push(this.snap(id, q[0], m.x, m.z, "", "", q, this.lastMob));
    });

    for (const client of clients) {
      const me = bySid.get(client.sessionId);
      if (!me) continue;
      let view = this.views.get(client.sessionId);
      if (!view) this.views.set(client.sessionId, (view = { players: new Uint8Array(64), playerCount: 0, full: null, mobs: new Uint8Array(64), drops: new Set() }));
      const slowTurn = (tick + me.nid) % SLOW_EVERY === 0;
      const msg: PosMessage = {};

      /* players */
      const out: number[] = [];
      let gone: number[] | undefined;
      const full = view.full;
      for (let i = 0; i < playerList.length; i++) {
        const p = playerList[i];
        if (p.nid >= view.players.length) view.players = fit(view.players, p.nid);
        const seenPlayers = view.players;
        const state = seenPlayers[p.nid];
        const self = p === me;
        const dx = p.x - me.x;
        const dz = p.z - me.z;
        const d2 = dx * dx + dz * dz;
        if (!self && !this.seeAll && d2 > (state === ABSENT ? ENTER2 : LEAVE2) && !(me.partyId && me.partyId === p.partyId)) {
          if (state !== ABSENT) {
            seenPlayers[p.nid] = ABSENT;
            view.playerCount--;
            (gone ??= []).push(p.nid);
          }
          continue;
        }
        if (state === FRESH && !p.changed) continue;
        // close by: now. Further out, or one of the crowd: on this player's turn, so the load is spread over the ticks.
        const every = self || state === ABSENT || this.seeAll ? 1 : full && !full[p.nid] ? CROWD_EVERY : d2 <= NEAR2 ? 1 : INTEREST_FAR_EVERY;
        if (state === ABSENT) view.playerCount++;
        if (every === 1 || (tick + p.nid) % every === 0) {
          const q = p.q;
          out.push(q[0], q[1], q[2], q[3], q[4], q[5]);
          seenPlayers[p.nid] = FRESH;
        } else seenPlayers[p.nid] = STALE;
      }
      if (out.length) msg.p = out;
      if (gone) msg.g = gone;
      // the ranking only matters in a crowd, and a crowd's order changes slowly
      if ((tick + me.nid) % CROWD_EVERY === 0) this.rankCrowd(view, me, playerList);

      /* mobs */
      const mobOut: number[] = [];
      let mobGone: number[] | undefined;
      for (let i = 0; i < mobList.length; i++) {
        const m = mobList[i];
        if (m.nid >= view.mobs.length) view.mobs = fit(view.mobs, m.nid);
        const seenMobs = view.mobs;
        const state = seenMobs[m.nid];
        const dx = m.x - me.x;
        const dz = m.z - me.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > (state === ABSENT ? ENTER2 : LEAVE2)) {
          if (state !== ABSENT) {
            seenMobs[m.nid] = ABSENT;
            (mobGone ??= []).push(m.nid);
          }
          continue;
        }
        if (state === FRESH && !m.changed) continue;
        if (state === ABSENT || d2 <= NEAR2 || (tick + m.nid) % INTEREST_FAR_EVERY === 0) {
          const q = m.q;
          mobOut.push(q[0], q[1], q[2], q[3], q[4]);
          seenMobs[m.nid] = FRESH;
        } else seenMobs[m.nid] = STALE;
      }
      if (mobOut.length) msg.m = mobOut;
      if (mobGone) msg.mg = mobGone;

      /* drops: they never move, so a look a few times a second is enough */
      if (slowTurn) {
        let add: DropEntry[] | undefined;
        let del: string[] | undefined;
        for (const id of view.drops) {
          const d = drops.get(id);
          if (d && inEarshot(me, d.x, d.z)) continue;
          view.drops.delete(id);
          (del ??= []).push(id);
        }
        const seenDrops = view.drops;
        drops.forEach((d, id) => {
          if (seenDrops.has(id)) return;
          const dx = d.x - me.x;
          const dz = d.z - me.z;
          if (dx * dx + dz * dz > ENTER2) return;
          seenDrops.add(id);
          (add ??= []).push([id, d.itemId, d.qty, Math.round(d.x * 10) / 10, Math.round(d.y * 10) / 10, Math.round(d.z * 10) / 10]);
        });
        if (add) msg.d = add;
        if (del) msg.dg = del;
      }

      if (msg.p || msg.g || msg.m || msg.mg || msg.d || msg.dg) client.send("pos", msg);
    }
  }

  /** Pick who keeps full-rate updates when there are more players in view than CROWD_FULL. */
  private rankCrowd(view: View, me: Snap, playerList: Snap[]) {
    if (view.playerCount - 1 <= CROWD_FULL) {
      view.full = null;
      return;
    }
    const ranked: { nid: number; score: number }[] = [];
    for (const p of playerList) {
      if (p === me || p.nid >= view.players.length || view.players[p.nid] === ABSENT) continue;
      const dx = p.x - me.x;
      const dz = p.z - me.z;
      // party first, then guild, then whoever is closest
      const tier = me.partyId && me.partyId === p.partyId ? 0 : me.guild && me.guild === p.guild ? 1 : 2;
      ranked.push({ nid: p.nid, score: tier * 1e6 + dx * dx + dz * dz });
    }
    ranked.sort((a, b) => a.score - b.score);
    const full = new Uint8Array(view.players.length);
    for (let i = 0; i < CROWD_FULL && i < ranked.length; i++) full[ranked[i].nid] = 1;
    view.full = full;
  }
}
