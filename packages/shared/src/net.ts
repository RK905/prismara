import { TICK_MS } from "./constants.js";

/**
 * Network budget. Player positions do not ride in the synced room state: the server sends each
 * client a `pos` message with only the players that client needs to know about.
 */

/** The client sends its position at most this often: once per server tick, not once per frame. */
export const MOVE_SEND_MS = TICK_MS;

/** Inside this range another player's movement reaches you every tick. */
export const INTEREST_NEAR = 24;
/** A player comes into view inside ENTER and drops out beyond LEAVE. The gap stops flicker at the edge. */
export const INTEREST_ENTER = 44;
export const INTEREST_LEAVE = 50;
/** Between NEAR and the edge, movement arrives once every this many ticks. */
export const INTEREST_FAR_EVERY = 4;

/** HP, SP and EP regenerate in whole points, handed out this often, so idle regen is not a patch every tick. */
export const REGEN_FLUSH_TICKS = 5;

/** Numbers per player in a `pos` message: nid, x, y, z, yaw, anim. */
export const POS_STRIDE = 6;
const POS_SCALE = 32;
const YAW_STEPS = 256;

/**
 * In a crowd, this many players in view keep full-rate updates: party, then guild, then nearest.
 * The rest are still drawn, and hear about each other once every CROWD_EVERY ticks.
 */
export const CROWD_FULL = 40;
export const CROWD_EVERY = 20;

/** Numbers per mob in a `pos` message: nid, x, y, z, hp. */
export const MOB_STRIDE = 5;
/** A drop as it is sent: id, item, quantity, x, y, z. */
export type DropEntry = [string, string, number, number, number, number];

/**
 * Everything in your view that changed this tick.
 * `p` is POS_STRIDE numbers per player and `g` the player nids that left your view;
 * `m` and `mg` are the same for mobs; `d` is drops that came into view and `dg` drops that left or were taken.
 */
export interface PosMessage {
  p?: number[];
  g?: number[];
  m?: number[];
  mg?: number[];
  d?: DropEntry[];
  dg?: string[];
}

export function packMob(out: number[], nid: number, x: number, y: number, z: number, hp: number): void {
  out.push(nid, Math.round(x * POS_SCALE), Math.round(y * POS_SCALE), Math.round(z * POS_SCALE), Math.round(hp));
}

export function unpackMob(a: number[], i: number): { nid: number; x: number; y: number; z: number; hp: number } {
  return { nid: a[i], x: a[i + 1] / POS_SCALE, y: a[i + 2] / POS_SCALE, z: a[i + 3] / POS_SCALE, hp: a[i + 4] };
}

/** Small integers pack tightly: about a centimetre and a half of position, 1.4 degrees of yaw. */
export function packPos(out: number[], nid: number, x: number, y: number, z: number, yaw: number, anim: number): void {
  const turn = ((yaw / (Math.PI * 2)) % 1 + 1) % 1;
  out.push(nid, Math.round(x * POS_SCALE), Math.round(y * POS_SCALE), Math.round(z * POS_SCALE), Math.round(turn * YAW_STEPS) % YAW_STEPS, anim);
}

export function unpackPos(a: number[], i: number): { nid: number; x: number; y: number; z: number; yaw: number; anim: number } {
  return {
    nid: a[i],
    x: a[i + 1] / POS_SCALE,
    y: a[i + 2] / POS_SCALE,
    z: a[i + 3] / POS_SCALE,
    yaw: (a[i + 4] / YAW_STEPS) * Math.PI * 2,
    anim: a[i + 5],
  };
}
