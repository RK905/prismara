import type { Client } from "@colyseus/core";
import { INTEREST_ENTER, INTEREST_FAR_EVERY, INTEREST_LEAVE, INTEREST_NEAR, packPos, type PosMessage } from "@prismara/shared";
import type { PlayerState } from "./schema.js";

const NEAR2 = INTEREST_NEAR * INTEREST_NEAR;
const ENTER2 = INTEREST_ENTER * INTEREST_ENTER;
const LEAVE2 = INTEREST_LEAVE * INTEREST_LEAVE;

/** Is (x, z) close enough to this player that they should hear about what happens there? */
export function inEarshot(p: { x: number; z: number }, x: number, z: number): boolean {
  const dx = p.x - x;
  const dz = p.z - z;
  return dx * dx + dz * dz <= LEAVE2;
}

/**
 * Who hears about whose movement. Each tick every client gets one `pos` message holding only
 * the players in its view that moved: every tick for those close by, every few ticks for those
 * further out, never for those beyond the edge. Party members are always in view.
 *
 * This compares every viewer with every player, which is fine for a room of a few hundred.
 * Past that it wants a grid.
 */
export class PositionSync {
  /** Last packed position per player, to tell who moved this tick. */
  private last = new Map<string, number[]>();
  /** viewer -> the players it currently sees, and whether each has moved since it was last told. */
  private views = new Map<string, Map<string, boolean>>();

  remove(sessionId: string) {
    this.last.delete(sessionId);
    this.views.delete(sessionId);
    for (const view of this.views.values()) view.delete(sessionId);
  }

  tick(tick: number, players: { forEach(cb: (p: PlayerState, sid: string) => void): void; get(sid: string): PlayerState | undefined }, clients: Iterable<Client>) {
    const packed = new Map<string, number[]>();
    const moved = new Set<string>();
    const list: [string, PlayerState][] = [];
    players.forEach((p, sid) => {
      const q: number[] = [];
      packPos(q, p.nid, p.x, p.y, p.z, p.yaw, p.anim);
      const was = this.last.get(sid);
      if (!was || was.some((v, i) => v !== q[i])) moved.add(sid);
      this.last.set(sid, q);
      packed.set(sid, q);
      list.push([sid, p]);
    });

    for (const client of clients) {
      const me = players.get(client.sessionId);
      if (!me) continue;
      let view = this.views.get(client.sessionId);
      if (!view) this.views.set(client.sessionId, (view = new Map()));
      const out: number[] = [];
      const gone: number[] = [];
      for (const [sid, p] of list) {
        const seen = view.has(sid);
        const self = sid === client.sessionId;
        const dx = p.x - me.x;
        const dz = p.z - me.z;
        const d2 = dx * dx + dz * dz;
        const party = !!me.partyId && me.partyId === p.partyId;
        if (!self && !party && d2 > (seen ? LEAVE2 : ENTER2)) {
          if (seen) {
            view.delete(sid);
            gone.push(p.nid);
          }
          continue;
        }
        const stale = !seen || view.get(sid) || moved.has(sid);
        if (!stale) continue;
        // close by: now. Further out: on this player's turn, so the far ring is spread over the ticks.
        if (!seen || self || d2 <= NEAR2 || (tick + p.nid) % INTEREST_FAR_EVERY === 0) {
          out.push(...packed.get(sid)!);
          view.set(sid, false);
        } else view.set(sid, true);
      }
      if (out.length || gone.length) {
        const msg: PosMessage = gone.length ? { p: out, g: gone } : { p: out };
        client.send("pos", msg);
      }
    }
  }
}
