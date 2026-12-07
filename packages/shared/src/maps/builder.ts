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
