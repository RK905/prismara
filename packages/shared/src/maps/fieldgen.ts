import type { MapId } from "../constants.js";
import { createEmptyMap, fillBox, getVoxel, highestSolidY, setVoxel, type MapDef, type MobSpawnDef } from "./builder.js";
import { mobStats } from "./mobs.js";

export function noise2(x: number, z: number, seed = 0): number {
  const n = Math.sin(x * 12.9898 + z * 78.233 + seed * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

/** Smooth value noise so hills roll instead of spiking. */
export function smooth2(x: number, z: number, seed = 0): number {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const fx = x - x0;
  const fz = z - z0;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = noise2(x0, z0, seed);
  const b = noise2(x0 + 1, z0, seed);
  const c = noise2(x0, z0 + 1, seed);
  const d = noise2(x0 + 1, z0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

export interface FieldPalette {
  top: number;
  under: number;
  deep: number;
  path: number;
  trunk: number;
  leaves: number;
}

/** Rolling 80×80 terrain in the given blocks. */
export function genField(id: MapId, name: string, seed: number, pal: FieldPalette, relief = 2.4): MapDef {
  const map = createEmptyMap(id, name, 80, 28, 80, { x: 40, y: 4, z: 60 }, false);
  for (let z = 0; z < 80; z++) {
    for (let x = 0; x < 80; x++) {
      const h = 2 + Math.round(smooth2(x / 16, z / 16, seed) * relief + smooth2(x / 7 + 40, z / 7 + 40, seed) * 0.7 - 0.5);
      for (let y = 0; y <= h; y++) setVoxel(map, x, y, z, y === h ? pal.top : y < h - 2 ? pal.deep : pal.under);
    }
  }
  return map;
}

/** Top of the walkable ground, ignoring trees and decorations in `skip`. */
export function groundTop(map: MapDef, x: number, z: number, skip: number[]): number {
  let y = highestSolidY(map, x, z);
  // step down through canopy and the air beneath it until real ground
  while (y > 0 && (getVoxel(map, x, y, z) === 0 || skip.includes(getVoxel(map, x, y, z)))) y--;
  return y;
}

/** Flatten a square pad to the height of its centre and clear the air above it. */
export function levelPad(map: MapDef, cx: number, cz: number, r: number, top: number, under: number, skip: number[]): number {
  const y = groundTop(map, cx, cz, skip);
  for (let z = cz - r; z <= cz + r; z++)
    for (let x = cx - r; x <= cx + r; x++) {
      for (let yy = 1; yy < y; yy++) if (getVoxel(map, x, yy, z) === 0) setVoxel(map, x, yy, z, under);
      setVoxel(map, x, y, z, top);
      for (let yy = y + 1; yy <= y + 8; yy++) setVoxel(map, x, yy, z, 0);
    }
  return y;
}

/** A level three-wide road along z between two rows at column x. */
export function roadZ(map: MapDef, x: number, z0: number, z1: number, pal: FieldPalette, skip: number[]) {
  for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) {
    const y = groundTop(map, x, z, skip);
    for (const xx of [x - 1, x, x + 1]) {
      for (let yy = 1; yy < y; yy++) if (getVoxel(map, xx, yy, z) === 0) setVoxel(map, xx, yy, z, pal.under);
      setVoxel(map, xx, y, z, pal.path);
      for (let yy = y + 1; yy <= y + 7; yy++) setVoxel(map, xx, yy, z, 0);
    }
  }
}

export function scatterTrees(map: MapDef, count: number, seed: number, pal: FieldPalette, keepClear: (x: number, z: number) => boolean) {
  for (let i = 0; i < count; i++) {
    const tx = 5 + Math.floor(noise2(i, 1, seed) * 70);
    const tz = 5 + Math.floor(noise2(i, 2, seed) * 70);
    if (keepClear(tx, tz)) continue;
    if (getVoxel(map, tx, highestSolidY(map, tx, tz), tz) !== pal.top) continue;
    const ty = highestSolidY(map, tx, tz) + 1;
    const tall = 3 + Math.floor(noise2(i, 3, seed) * 2);
    fillBox(map, tx, ty, tz, tx, ty + tall, tz, pal.trunk);
    fillBox(map, tx - 1, ty + tall, tz - 1, tx + 1, ty + tall + 1, tz + 1, pal.leaves);
    setVoxel(map, tx, ty + tall + 2, tz, pal.leaves);
  }
}

/** A glowing gate frame against the map edge at (x, z); returns the y to stand at. */
export function gate(map: MapDef, x: number, z: number, axis: "x" | "z", y: number) {
  if (axis === "z") fillBox(map, x - 1, y, z, x + 1, y + 3, z, 17);
  else fillBox(map, x, y, z - 1, x, y + 3, z + 1, 17);
}

export interface FieldSpawn {
  type: string;
  x: number;
  z: number;
  level: number;
  elite?: boolean;
}

export function fieldSpawns(map: MapDef, points: FieldSpawn[], skip: number[]): MobSpawnDef[] {
  return points.map((s, i) => ({
    id: `spawn_${i}`,
    type: s.type,
    position: { x: s.x + 0.5, y: groundTop(map, s.x, s.z, skip) + 1, z: s.z + 0.5 },
    wander: s.elite ? 4 : 6,
    respawnMs: s.elite ? 90000 : 22000,
    level: s.level,
    ...mobStats(s.type, s.level),
    isElite: s.elite,
  }));
}
