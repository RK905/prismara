import type { MapId } from "../constants.js";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface PortalDef {
  id: string;
  from: MapId;
  to: MapId;
  position: Vec3;
  radius: number;
  spawnOnArrival: Vec3;
  label: string;
}

export interface NpcDef {
  id: string;
  name: string;
  role: string;
  position: Vec3;
  dialogue: string[];
}

export interface MobSpawnDef {
  id: string;
  type: string;
  position: Vec3;
  wander: number;
  respawnMs: number;
  level: number;
  hp: number;
  atk: number;
  def: number;
  xp: number;
  shards: number;
  isBoss?: boolean;
  isElite?: boolean;
  /** A dungeon boss calls these in once each, when its health first drops below `belowPct` (0..1). */
  adds?: { belowPct: number; text: string; spawns: MobSpawnDef[] }[];
  /** Below this share of its health a dungeon boss winds up faster and moves quicker. */
  enrageBelowPct?: number;
}

/**
 * A wall of blocks across a doorway that stays until every mob in `mobs` is dead: a dungeon's
 * rooms have to be cleared in order. Opened once per instance; a fresh instance starts sealed.
 */
export interface SealDef {
  id: string;
  mobs: string[];
  box: { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number };
  /** Shown to everyone inside when it opens. */
  text: string;
}

export interface MapDef {
  id: MapId;
  name: string;
  size: { x: number; y: number; z: number };
  spawn: Vec3;
  /** Flat array length size.x * size.y * size.z */
  voxels: Uint8Array;
  portals: PortalDef[];
  npcs: NpcDef[];
  spawns: MobSpawnDef[];
  /** Gathering nodes, if the map has any. */
  nodes?: { id: string; type: string; position: Vec3 }[];
  safeZone: boolean;
  /** Doorways that open as rooms are cleared (dungeons). */
  seals?: SealDef[];
}

export function idx(map: MapDef, x: number, y: number, z: number): number {
  return y * map.size.x * map.size.z + z * map.size.x + x;
}

export function inBounds(map: MapDef, x: number, y: number, z: number): boolean {
  return (
    x >= 0 &&
    y >= 0 &&
    z >= 0 &&
    x < map.size.x &&
    y < map.size.y &&
    z < map.size.z
  );
}

export function getVoxel(map: MapDef, x: number, y: number, z: number): number {
  if (!inBounds(map, x, y, z)) return 0;
  return map.voxels[idx(map, x, y, z)];
}

export function setVoxel(map: MapDef, x: number, y: number, z: number, id: number): void {
  if (!inBounds(map, x, y, z)) return;
  map.voxels[idx(map, x, y, z)] = id;
}

export function fillBox(
  map: MapDef,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  id: number
): void {
  for (let y = y0; y <= y1; y++) {
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        setVoxel(map, x, y, z, id);
      }
    }
  }
}

export function fillFloor(map: MapDef, y: number, id: number): void {
  fillBox(map, 0, y, 0, map.size.x - 1, y, map.size.z - 1, id);
}

export function createEmptyMap(
  id: MapId,
  name: string,
  sx: number,
  sy: number,
  sz: number,
  spawn: Vec3,
  safeZone: boolean
): MapDef {
  return {
    id,
    name,
    size: { x: sx, y: sy, z: sz },
    spawn,
    voxels: new Uint8Array(sx * sy * sz),
    portals: [],
    npcs: [],
    spawns: [],
    safeZone,
  };
}

export function highestSolidY(map: MapDef, x: number, z: number): number {
  for (let y = map.size.y - 1; y >= 0; y--) {
    if (getVoxel(map, x, y, z) !== 0) return y;
  }
  return 0;
}

export function isSolidAt(map: MapDef, x: number, y: number, z: number): boolean {
  const id = getVoxel(map, Math.floor(x), Math.floor(y), Math.floor(z));
  if (id === 0) return false;
  // furniture & solids from blocks — treat non-air non-flower non-water as solid
  return id !== 11 && id !== 12;
}

/** Can someone stand at this spot: floor under them, and room for feet and head? */
export function canStandAt(map: MapDef, x: number, y: number, z: number): boolean {
  return isSolidAt(map, x, y - 1, z) && !isSolidAt(map, x, y, z) && !isSolidAt(map, x, y + 1, z);
}

/**
 * Make sure every NPC stands somewhere a player can walk up to. One placed inside a block, or
 * over a hole, is moved to the nearest open cell on its own level, and the move is logged so the
 * map file gets fixed. Returns the ids of the NPCs it had to move.
 */
export function settleNpcs(map: MapDef): string[] {
  const moved: string[] = [];
  for (const npc of map.npcs) {
    const { x, y, z } = npc.position;
    if (canStandAt(map, x, y, z)) continue;
    let best: { x: number; z: number; d: number } | null = null;
    const cx = Math.floor(x);
    const cz = Math.floor(z);
    for (let r = 1; r <= 8 && !best; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const nx = cx + dx + 0.5;
          const nz = cz + dz + 0.5;
          if (!inBounds(map, Math.floor(nx), Math.floor(y), Math.floor(nz)) || !canStandAt(map, nx, y, nz)) continue;
          const d = Math.hypot(nx - x, nz - z);
          if (!best || d < best.d) best = { x: nx, z: nz, d };
        }
      }
    }
    if (!best) continue;
    console.warn(`[maps] ${map.id}: NPC "${npc.id}" was inside a block at ${x}, ${y}, ${z}; moved to ${best.x}, ${y}, ${best.z}`);
    npc.position = { x: best.x, y, z: best.z };
    moved.push(npc.id);
  }
  return moved;
}

/** Block id of water. */
export const WATER = 12;

/**
 * Where a line cast from (x, z) lands: straight out over the nearest water, `reach` blocks
 * away, at the height of the water's surface. Null when there is no water within `range`.
 */
export function castPoint(map: MapDef, x: number, z: number, reach = 2.6, range = 5): Vec3 | null {
  const water: Vec3[] = [];
  const cx = Math.floor(x);
  const cz = Math.floor(z);
  for (let dx = -range; dx <= range; dx++) {
    for (let dz = -range; dz <= range; dz++) {
      const y = highestSolidY(map, cx + dx, cz + dz);
      // only the top of each column counts: water under a roof or a bridge is out of reach
      if (getVoxel(map, cx + dx, y, cz + dz) === WATER) water.push({ x: cx + dx + 0.5, y: y + 1, z: cz + dz + 0.5 });
    }
  }
  const closest = (tx: number, tz: number) =>
    water.reduce<Vec3 | null>((best, w) => (!best || Math.hypot(w.x - tx, w.z - tz) < Math.hypot(best.x - tx, best.z - tz) ? w : best), null);
  const near = closest(x, z);
  if (!near) return null;
  const d = Math.hypot(near.x - x, near.z - z) || 1;
  return closest(x + ((near.x - x) / d) * reach, z + ((near.z - z) / d) * reach);
}
