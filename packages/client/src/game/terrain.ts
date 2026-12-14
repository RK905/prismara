import * as THREE from "three";
import type { MapDef } from "@lumerus/shared";
import { blockTexture, spriteTexture, type FaceKind } from "./textures";

/**
 * Client-side world renderer: textured, ambient-occluded voxel terrain plus a
 * decorative scenery border outside the playable area and scattered props
 * (grass tufts, flowers, mushrooms / crystals). Nothing here affects collision.
 */

export const BORDER = 26;
const AIR = 0;
const FLOWER = 11;
const WATER = 12;
const GRASS = 1;
const BORDER_GRASS = 101;
const PINE = 105;
const EMISSIVE: Record<number, number> = { 7: 0.55, 15: 0.45, 17: 0.9, 23: 0.95, 32: 1.1 };

export type Theme = "meadow" | "cavern";

/** Look of a map: which blocks ring it and how it is lit. Theme only decides the shape of the surroundings. */
export type Biome = "meadow" | "cavern" | "ember" | "frost" | "forge" | "glass" | "night" | "coast";

let winterTown = false;
/** While the town is dressed for winter its surroundings are snowed in too. */
export function setWinterTown(on: boolean) {
  winterTown = on;
}

export function biomeFor(mapId: string): Biome {
  if (winterTown && mapId === "solhaven") return "frost";
  switch (mapId) {
    case "hollow_prism":
      return "cavern";
    case "cinder_vault":
      return "forge";
    case "glass_cathedral":
      return "glass";
    case "emberfall":
    case "race_ember":
      return "ember";
    case "frostmere":
    case "race_frost":
      return "frost";
    case "midnight_plaza":
      return "night";
    case "coral_coast":
    case "race_coral":
      return "coast";
    default:
      return "meadow";
  }
}

export function themeFor(mapId: string): Theme {
  const b = biomeFor(mapId);
  return b === "cavern" || b === "forge" || b === "glass" ? "cavern" : "meadow";
}

export const terrainUniforms = { uTime: { value: 0 } };

function hash(x: number, y: number, z: number, s = 0) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function valueNoise(x: number, z: number, scale: number, seed: number) {
  const fx = x / scale;
  const fz = z / scale;
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const tx = fx - x0;
  const tz = fz - z0;
  const sx = tx * tx * (3 - 2 * tx);
  const sz = tz * tz * (3 - 2 * tz);
  const a = hash(x0, 0, z0, seed);
  const b = hash(x0 + 1, 0, z0, seed);
  const c = hash(x0, 0, z0 + 1, seed);
  const d = hash(x0 + 1, 0, z0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

export interface ExtVolume {
  sx: number;
  sy: number;
  sz: number;
  data: Uint8Array;
  get(x: number, y: number, z: number): number;
}

/** Build a volume = map + procedural scenery border. World coords; map occupies [0,size). */
export function buildVolume(map: MapDef, theme: Theme): ExtVolume {
  const sy = Math.max(map.size.y, 22);
  const sx = map.size.x + BORDER * 2;
  const sz = map.size.z + BORDER * 2;
  const data = new Uint8Array(sx * sy * sz);
  const at = (x: number, y: number, z: number) => (y * sz + (z + BORDER)) * sx + (x + BORDER);
  const set = (x: number, y: number, z: number, id: number) => {
    if (x < -BORDER || z < -BORDER || x >= map.size.x + BORDER || z >= map.size.z + BORDER || y < 0 || y >= sy) return;
    // never overwrite the playable area
    if (x >= 0 && z >= 0 && x < map.size.x && z < map.size.z) return;
    if (data[at(x, y, z)] === AIR) data[at(x, y, z)] = id;
  };

  for (let y = 0; y < map.size.y; y++)
    for (let z = 0; z < map.size.z; z++)
      for (let x = 0; x < map.size.x; x++) data[at(x, y, z)] = map.voxels[y * map.size.x * map.size.z + z * map.size.x + x];

  // Height of the map's natural floor along each edge, so the border blends in.
  const floorAt = (x: number, z: number) => {
    const cx = Math.max(0, Math.min(map.size.x - 1, x));
    const cz = Math.max(0, Math.min(map.size.z - 1, z));
    let top = 0;
    for (let y = 0; y < Math.min(map.size.y, 5); y++) {
      const id = map.voxels[y * map.size.x * map.size.z + cz * map.size.x + cx];
      if (id && id !== FLOWER && id !== WATER) top = y;
    }
    return Math.min(top, 3);
  };

  const biome = biomeFor(map.id);
  const surface = biome === "forge" ? 22 : biome === "cavern" || biome === "glass" ? 16 : biome === "ember" ? 26 : (biome === "frost" || biome === "night") ? 20 : BORDER_GRASS;
  const under = biome === "forge" || biome === "ember" ? 22 : biome === "cavern" || biome === "glass" ? 16 : (biome === "frost" || biome === "night") ? 3 : 2;
  const needles = biome === "ember" ? 24 : (biome === "frost" || biome === "night") ? 25 : PINE;
  const trees: [number, number, number][] = [];
  const voxel = (x: number, y: number, z: number) => map.voxels[y * map.size.x * map.size.z + z * map.size.x + x];
  /**
   * On the coast the border carries on whatever the edge is: open sea out to the horizon off the
   * water, sand and dune grass with palms beside the land. True when it filled the column.
   */
  const coastBorder = (x: number, z: number): boolean => {
    const cx = Math.max(0, Math.min(map.size.x - 1, x));
    const cz = Math.max(0, Math.min(map.size.z - 1, z));
    const d = Math.max(cx - x, x - cx, cz - z, z - cz);
    if (voxel(cx, 2, cz) === WATER && !voxel(cx, 3, cz)) {
      set(x, 0, z, 6);
      set(x, 1, z, WATER);
      set(x, 2, z, WATER);
      return true;
    }
    const top = Math.min(6, floorAt(x, z) + (d > 3 ? Math.floor((d - 3) / 5) : 0));
    for (let y = 0; y <= top; y++) set(x, y, z, y === top ? (d > 6 ? BORDER_GRASS : 6) : 3);
    if (d > 2 && hash(x, 3, z, 77) < 0.035) {
      const tall = 4 + Math.floor(hash(x, 4, z, 77) * 3);
      for (let i = 1; i <= tall; i++) set(x, top + i, z, 4);
      const crown = top + tall + 1;
      set(x, crown, z, 5);
      for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        set(x + ox, crown, z + oz, 5);
        set(x + ox * 2, crown - 1, z + oz * 2, 5);
      }
    }
    return true;
  };

  for (let z = -BORDER; z < map.size.z + BORDER; z++) {
    for (let x = -BORDER; x < map.size.x + BORDER; x++) {
      if (x >= 0 && z >= 0 && x < map.size.x && z < map.size.z) continue;
      if (biome === "coast" && coastBorder(x, z)) continue;
      const dx = x < 0 ? -x : x >= map.size.x ? x - map.size.x + 1 : 0;
      const dz = z < 0 ? -z : z >= map.size.z ? z - map.size.z + 1 : 0;
      const d = Math.max(dx, dz);
      const base = floorAt(x, z);
      const n = valueNoise(x, z, 7, 3) * 0.65 + valueNoise(x, z, 3, 9) * 0.35;
      const rise = Math.max(0, (d - 2) * (theme === "cavern" ? 0.7 : 0.32) + (n - 0.35) * (theme === "cavern" ? 9 : 6));
      const h = Math.min(sy - 8, base + Math.floor(d <= 2 ? 0 : rise));
      for (let y = 0; y <= h; y++) set(x, y, z, y === h ? surface : under);
      const r = hash(x, 1, z, 42);
      if (theme === "meadow" && d > 2 && r < 0.045) trees.push([x, h + 1, z]);
      if (theme === "cavern" && d > 1 && r < 0.03) trees.push([x, h + 1, z]);
    }
  }

  for (const [x, y, z] of trees) {
    if (theme === "meadow") {
      const tall = 2 + Math.floor(hash(x, y, z, 5) * 2);
      for (let i = 0; i < tall; i++) set(x, y + i, z, 4);
      const top = y + tall;
      const layers = [2, 1, 1, 0];
      layers.forEach((rad, li) => {
        for (let oz = -rad; oz <= rad; oz++)
          for (let ox = -rad; ox <= rad; ox++) {
            if (rad === 2 && Math.abs(ox) === 2 && Math.abs(oz) === 2) continue;
            set(x + ox, top + li, z + oz, needles);
          }
      });
    } else {
      const tall = 3 + Math.floor(hash(x, y, z, 5) * 5);
      for (let i = 0; i < tall; i++) set(x, y + i, z, biome === "forge" ? (i === tall - 1 ? 23 : 22) : i === tall - 1 ? 7 : 17);
    }
  }

  return {
    sx,
    sy,
    sz,
    data,
    get(x, y, z) {
      if (x < -BORDER || z < -BORDER || y < 0 || x >= map.size.x + BORDER || z >= map.size.z + BORDER || y >= sy) return AIR;
      return data[at(x, y, z)];
    },
  };
}

const opaque = (id: number) => id !== AIR && id !== FLOWER && id !== WATER;

const FACES: { dir: [number, number, number]; corners: [number, number, number][] }[] = [
  { dir: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { dir: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { dir: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { dir: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
  { dir: [1, 0, 0], corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { dir: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
];
const AO_CURVE = [0.48, 0.68, 0.84, 1];

class Bucket {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  count = 0;
}

const materialCache = new Map<string, THREE.Material>();

function blockMaterial(id: number, face: FaceKind): THREE.Material {
  const key = `${id}:${face}`;
  let m = materialCache.get(key);
  if (m) return m;
  const map = blockTexture(id, face);
  const glow = EMISSIVE[id];
  m = new THREE.MeshLambertMaterial({
    map,
    vertexColors: true,
    ...(glow ? { emissive: new THREE.Color(0xffffff), emissiveMap: map, emissiveIntensity: glow } : {}),
  });
  materialCache.set(key, m);
  return m;
}

function faceKindFor(id: number, dir: [number, number, number], vol: ExtVolume, x: number, y: number, z: number): FaceKind {
  if (dir[1] > 0) return "top";
  if (dir[1] < 0) return "bottom";
  if ((id === GRASS || id === BORDER_GRASS) && opaque(vol.get(x, y + 1, z))) return "bottom"; // buried grass = dirt
  return "side";
}

export function meshVolume(vol: ExtVolume, minX: number, minZ: number, maxX: number, maxZ: number): THREE.Group {
  const group = new THREE.Group();
  const buckets = new Map<string, Bucket>();
  const water = new Bucket();

  for (let y = 0; y < vol.sy; y++) {
    for (let z = minZ; z < maxZ; z++) {
      for (let x = minX; x < maxX; x++) {
        const id = vol.get(x, y, z);
        if (id === AIR || id === FLOWER) continue;
        if (id === WATER) {
          emitWater(vol, water, x, y, z);
          continue;
        }
        const jitter = 0.93 + hash(x, y, z, 1) * 0.12;
        for (const face of FACES) {
          const [dx, dy, dz] = face.dir;
          const nb = vol.get(x + dx, y + dy, z + dz);
          if (opaque(nb)) continue;
          const kind = faceKindFor(id, face.dir, vol, x, y, z);
          const key = `${id}:${kind}`;
          let b = buckets.get(key);
          if (!b) buckets.set(key, (b = new Bucket()));

          // Checkerboard tint on top faces gives the tiled-floor read.
          const checker = dy > 0 && (x + z) % 2 === 0 ? 0.92 : 1;
          const side = dy === 0 ? 0.94 : dy < 0 ? 0.7 : 1;

          const ao: number[] = [];
          const axis = dx !== 0 ? 0 : dy !== 0 ? 1 : 2;
          const ua = (axis + 1) % 3;
          const va = (axis + 2) % 3;
          for (let i = 0; i < 4; i++) {
            const c = face.corners[i];
            const p = [x + dx, y + dy, z + dz];
            const du = [0, 0, 0];
            const dv = [0, 0, 0];
            du[ua] = c[ua] === 1 ? 1 : -1;
            dv[va] = c[va] === 1 ? 1 : -1;
            const s1 = opaque(vol.get(p[0] + du[0], p[1] + du[1], p[2] + du[2]));
            const s2 = opaque(vol.get(p[0] + dv[0], p[1] + dv[1], p[2] + dv[2]));
            const cr = opaque(vol.get(p[0] + du[0] + dv[0], p[1] + du[1] + dv[1], p[2] + du[2] + dv[2]));
            const level = s1 && s2 ? 0 : 3 - (Number(s1) + Number(s2) + Number(cr));
            ao.push(level);
            const k = AO_CURVE[level] * jitter * checker * side;
            b.pos.push(x + c[0], y + c[1], z + c[2]);
            b.nor.push(dx, dy, dz);
            b.uv.push(i === 0 || i === 3 ? 0 : 1, i < 2 ? 0 : 1);
            b.col.push(k, k, k);
          }
          const v = b.count;
          if (ao[0] + ao[2] >= ao[1] + ao[3]) b.idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
          else b.idx.push(v + 1, v + 2, v + 3, v + 1, v + 3, v);
          b.count += 4;
        }
      }
    }
  }

  for (const [key, b] of buckets) {
    const [idStr, face] = key.split(":");
    const geo = toGeometry(b);
    const mesh = new THREE.Mesh(geo, blockMaterial(Number(idStr), face as FaceKind));
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    group.add(mesh);
  }
  if (water.count) {
    const mesh = new THREE.Mesh(toGeometry(water), waterMaterial());
    mesh.renderOrder = 2;
    group.add(mesh);
  }
  return group;
}

function toGeometry(b: Bucket) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(b.pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(b.nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(b.uv, 2));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(b.col, 3));
  geo.setIndex(b.idx);
  geo.computeBoundingSphere();
  return geo;
}

function emitWater(vol: ExtVolume, b: Bucket, x: number, y: number, z: number) {
  const top = vol.get(x, y + 1, z) === WATER ? 1 : 0.82;
  for (const face of FACES) {
    const [dx, dy, dz] = face.dir;
    const nb = vol.get(x + dx, y + dy, z + dz);
    if (nb === WATER || opaque(nb)) continue;
    if (dy < 0) continue;
    for (let i = 0; i < 4; i++) {
      const c = face.corners[i];
      b.pos.push(x + c[0], y + c[1] * top, z + c[2]);
      b.nor.push(dx, dy, dz);
      b.uv.push((x + c[0] + z * (dy ? 0 : 1)) * 0.5, (z + c[2] * (dy ? 1 : 0) + c[1]) * 0.5);
      b.col.push(1, 1, 1);
    }
    const v = b.count;
    b.idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    b.count += 4;
  }
}

let waterMat: THREE.MeshStandardMaterial | null = null;
function waterMaterial() {
  if (waterMat) return waterMat;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#4cc3ff";
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    const y = 10 + i * 17;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(32, y - 6, 64, y + 6, 128, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  waterMat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    opacity: 0.78,
    roughness: 0.2,
    metalness: 0.05,
    emissive: new THREE.Color(0x1a6aa8),
    emissiveIntensity: 0.35,
    depthWrite: false,
  });
  return waterMat;
}

/* ------------------------------------------------------------------ props */

function swayMaterial(tex: THREE.Texture) {
  const mat = new THREE.MeshLambertMaterial({
    map: tex,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = terrainUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vec4 wp = modelMatrix * vec4(position, 1.0);
         float sway = sin(uTime * 1.8 + wp.x * 0.7 + wp.z * 0.5) * 0.08 * uv.y;
         transformed.x += sway;
         transformed.z += sway * 0.6;`
      );
  };
  // grass shouldn't be darkened by its own normal: point normals up
  return mat;
}

function crossQuads(list: { x: number; y: number; z: number; s: number; r: number }[]) {
  const pos: number[] = [];
  const uv: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  let v = 0;
  for (const p of list) {
    for (let k = 0; k < 2; k++) {
      const a = p.r + (k * Math.PI) / 2;
      const cx = Math.cos(a) * 0.5 * p.s;
      const cz = Math.sin(a) * 0.5 * p.s;
      const h = p.s;
      pos.push(p.x - cx, p.y, p.z - cz, p.x + cx, p.y, p.z + cz, p.x + cx, p.y + h, p.z + cz, p.x - cx, p.y + h, p.z - cz);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      for (let i = 0; i < 4; i++) nor.push(0, 1, 0);
      idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
      v += 4;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

export function buildProps(vol: ExtVolume, map: MapDef, theme: Theme): THREE.Group {
  const group = new THREE.Group();
  const tufts: { x: number; y: number; z: number; s: number; r: number }[] = [];
  const flowersA: typeof tufts = [];
  const flowersB: typeof tufts = [];
  const shrooms: { x: number; y: number; z: number; s: number; r: number; c: number }[] = [];

  const minX = -BORDER;
  const minZ = -BORDER;
  const maxX = map.size.x + BORDER;
  const maxZ = map.size.z + BORDER;

  for (let z = minZ; z < maxZ; z++) {
    for (let x = minX; x < maxX; x++) {
      for (let y = vol.sy - 2; y >= 0; y--) {
        const id = vol.get(x, y, z);
        if (id === AIR) continue;
        if (id === FLOWER) {
          // placed flowers from the map itself
          (hash(x, y, z, 3) > 0.5 ? flowersA : flowersB).push({ x: x + 0.5, y, z: z + 0.5, s: 0.85, r: hash(x, y, z, 4) * Math.PI });
          break;
        }
        const ground = id === GRASS || id === BORDER_GRASS || (theme === "cavern" && id === 16);
        if (!ground || vol.get(x, y + 1, z) !== AIR) break;
        const inside = x >= 0 && z >= 0 && x < map.size.x && z < map.size.z;
        const r = hash(x, y, z, 11);
        const ox = 0.2 + hash(x, y, z, 12) * 0.6;
        const oz = 0.2 + hash(x, y, z, 13) * 0.6;
        const top = y + 1;
        if (theme === "meadow") {
          if (r < (inside ? 0.22 : 0.4)) {
            tufts.push({ x: x + ox, y: top, z: z + oz, s: 0.38 + hash(x, y, z, 14) * 0.3, r: hash(x, y, z, 15) * Math.PI });
          } else if (r < (inside ? 0.25 : 0.46)) {
            (r * 1000) % 2 < 1
              ? flowersA.push({ x: x + ox, y: top, z: z + oz, s: 0.5, r: r * 9 })
              : flowersB.push({ x: x + ox, y: top, z: z + oz, s: 0.5, r: r * 9 });
          } else if (r < (inside ? 0.262 : 0.5)) {
            const n = 1 + Math.floor(hash(x, y, z, 16) * 3);
            const c = Math.floor(hash(x, y, z, 17) * 3);
            for (let i = 0; i < n; i++) {
              shrooms.push({
                x: x + 0.25 + hash(x, i, z, 18) * 0.5,
                y: top,
                z: z + 0.25 + hash(x, i, z, 19) * 0.5,
                s: 0.7 + hash(x, i, z, 20) * 0.7,
                r: hash(x, i, z, 21) * 6,
                c,
              });
            }
          }
        } else if (r < 0.05) {
          shrooms.push({ x: x + ox, y: top, z: z + oz, s: 0.8 + hash(x, y, z, 20), r: r * 40, c: 3 });
        }
        break;
      }
    }
  }

  if (tufts.length) group.add(new THREE.Mesh(crossQuads(tufts), swayMaterial(spriteTexture("tuft"))));
  if (flowersA.length) group.add(new THREE.Mesh(crossQuads(flowersA), swayMaterial(spriteTexture("flower"))));
  if (flowersB.length) group.add(new THREE.Mesh(crossQuads(flowersB), swayMaterial(spriteTexture("flower2"))));

  if (shrooms.length) {
    const capColors = [0xe8464a, 0xf2b45e, 0xb57bff, 0x7fe6ff];
    const stemGeo = new THREE.CylinderGeometry(0.045, 0.06, 0.2, 8);
    stemGeo.translate(0, 0.1, 0);
    const capGeo = new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    capGeo.scale(1, 0.75, 1);
    capGeo.translate(0, 0.18, 0);
    const crystalGeo = new THREE.OctahedronGeometry(0.22, 0);
    crystalGeo.scale(0.55, 1.6, 0.55);
    crystalGeo.translate(0, 0.3, 0);

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const col = new THREE.Color();
    if (theme === "meadow") {
      const stems = new THREE.InstancedMesh(stemGeo, new THREE.MeshLambertMaterial({ color: 0xfff1dc }), shrooms.length);
      const caps = new THREE.InstancedMesh(capGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), shrooms.length);
      shrooms.forEach((sh, i) => {
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), sh.r);
        s.setScalar(sh.s);
        p.set(sh.x, sh.y, sh.z);
        m.compose(p, q, s);
        stems.setMatrixAt(i, m);
        caps.setMatrixAt(i, m);
        caps.setColorAt(i, col.setHex(capColors[sh.c]));
      });
      stems.castShadow = caps.castShadow = true;
      group.add(stems, caps);
    } else {
      const crystals = new THREE.InstancedMesh(
        crystalGeo,
        new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x6a4cff, emissiveIntensity: 0.9 }),
        shrooms.length
      );
      shrooms.forEach((sh, i) => {
        q.setFromEuler(new THREE.Euler((sh.r % 1) * 0.4 - 0.2, sh.r, (sh.r % 0.7) * 0.4 - 0.2));
        s.setScalar(sh.s);
        p.set(sh.x, sh.y, sh.z);
        m.compose(p, q, s);
        crystals.setMatrixAt(i, m);
        crystals.setColorAt(i, col.setHex(sh.r > 3 ? 0x9fe3ff : 0xc9a8ff));
      });
      group.add(crystals);
    }
  }
  return group;
}

export interface TerrainHandle {
  group: THREE.Group;
  volume: ExtVolume;
  theme: Theme;
  biome: Biome;
}

export function buildTerrain(map: MapDef): TerrainHandle {
  const theme = themeFor(map.id);
  const volume = buildVolume(map, theme);
  const group = new THREE.Group();
  group.name = "terrain";
  group.add(meshVolume(volume, -BORDER, -BORDER, map.size.x + BORDER, map.size.z + BORDER));
  group.add(buildProps(volume, map, theme));
  return { group, volume, theme, biome: biomeFor(map.id) };
}

export function disposeGroup(group: THREE.Object3D) {
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
  });
}
