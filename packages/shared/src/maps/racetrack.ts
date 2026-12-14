import type { RaceMapId } from "../racing/defs.js";
import { TRACK_SPECS, trackHeading, trackLayout, type TrackLayout } from "../racing/tracks.js";
import { createEmptyMap, fillBox, getVoxel, setVoxel, WATER, type MapDef, type NpcDef } from "./builder.js";

/**
 * The race circuits. Each is a flat road laid along its track's centre line, kerbs either side,
 * a level verge, and then country dressed like the hub the track belongs to. Nothing lives
 * here: no NPCs, no monsters, no way in or out but the Rally Marshal.
 */

const GRASS = 1, DIRT = 2, STONE = 3, WOOD = 4, LEAVES = 5, SAND = 6, CRYSTAL = 7, ROOF = 8, PLANK = 9, COBBLE = 10, FLOWER = 11;
const PATH = 13, BRICK = 14, GOLD = 15, DARK = 16, GLOW = 17, HEDGE = 18, CLOTH = 19, SNOW = 20, ICE = 21, BASALT = 22, MAGMA = 23;
const EMBER_LEAVES = 24, FROST_LEAVES = 25, ASH = 26, CORAL = 27;

const SY = 24;

interface Look {
  ground: number;
  under: number;
  road: number;
  kerb: [number, number];
  /** Posts of the start gantry and the lamps round the track. */
  post: number;
}

const LOOKS: Record<RaceMapId, Look> = {
  race_solhaven: { ground: GRASS, under: DIRT, road: PATH, kerb: [ROOF, CLOTH], post: WOOD },
  race_coral: { ground: SAND, under: SAND, road: PLANK, kerb: [CORAL, CLOTH], post: WOOD },
  race_ember: { ground: ASH, under: BASALT, road: DARK, kerb: [MAGMA, BASALT], post: BASALT },
  race_frost: { ground: SNOW, under: STONE, road: ICE, kerb: [CRYSTAL, CLOTH], post: STONE },
};

/** Blocks a kart keeps its full speed on, per track: the road, its kerbs, the start line and the boost pads. */
export function raceRoadBlocks(id: RaceMapId): number[] {
  const look = LOOKS[id];
  return [look.road, look.kerb[0], look.kerb[1], DARK, CLOTH, GOLD];
}

/** A chequered flag on a pole, planted beside a Rally Marshal. `y` is the first free block above the ground. */
export function plantRaceFlag(map: MapDef, x: number, y: number, z: number) {
  for (let k = 0; k <= 4; k++) setVoxel(map, x, y + k, z, WOOD);
  for (let oy = 0; oy < 2; oy++) for (let ox = 1; ox <= 3; ox++) setVoxel(map, x + ox, y + 3 + oy, z, (ox + oy) % 2 === 0 ? DARK : CLOTH);
}

/** The Rally Marshal who takes entries for a hub's own circuit. */
export function rallyMarshal(name: string, x: number, y: number, z: number, track: string): NpcDef {
  return {
    id: "rally",
    name,
    role: "race",
    position: { x, y, z },
    dialogue: [`Fancy a lap of the ${track}? Sign up and I'll carry you to the grid.`],
  };
}

function hash(x: number, z: number, s: number): number {
  const n = Math.sin(x * 12.9898 + z * 78.233 + s * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

function smooth(x: number, z: number, scale: number, s: number): number {
  const fx = x / scale, fz = z / scale;
  const x0 = Math.floor(fx), z0 = Math.floor(fz);
  const tx = fx - x0, tz = fz - z0;
  const u = tx * tx * (3 - 2 * tx), v = tz * tz * (3 - 2 * tz);
  const a = hash(x0, z0, s), b = hash(x0 + 1, z0, s), c = hash(x0, z0 + 1, s), d = hash(x0 + 1, z0 + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** For every column: how far it is from the centre line, which path point is nearest, and which side it is on. */
interface Field {
  dist: Float32Array;
  idx: Int32Array;
  /** Blocks to the right of the centre line (negative to the left). */
  lat: Float32Array;
  /** +1 if the outside of the loop is to the right of the direction of travel, -1 if to the left. */
  outer: number;
}

function fieldOf(layout: TrackLayout): Field {
  const S = layout.size;
  const n = layout.path.length;
  const dist = new Float32Array(S * S);
  const idx = new Int32Array(S * S);
  const lat = new Float32Array(S * S);
  const heads = layout.path.map((_, i) => trackHeading(layout.path, i));
  for (let z = 0; z < S; z++)
    for (let x = 0; x < S; x++) {
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < n; i++) {
        const d = (layout.path[i].x - x - 0.5) ** 2 + (layout.path[i].z - z - 0.5) ** 2;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      const k = x + z * S;
      dist[k] = Math.sqrt(bestD);
      idx[k] = best;
      const p = layout.path[best], h = heads[best];
      lat[k] = (x + 0.5 - p.x) * h.dz - (z + 0.5 - p.z) * h.dx;
    }
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = layout.path[i], b = layout.path[(i + 1) % n];
    area += a.x * b.z - b.x * a.z;
  }
  return { dist, idx, lat, outer: area > 0 ? 1 : -1 };
}

export function buildRaceTrack(id: RaceMapId): MapDef {
  const spec = TRACK_SPECS[id];
  const layout = trackLayout(id);
  const look = LOOKS[id];
  const S = spec.size;
  const n = layout.path.length;
  const hw = spec.halfWidth;
  const Y = spec.floorY;
  const f = fieldOf(layout);
  const pole = layout.grid[0];
  const map = createEmptyMap(id, spec.name, S, SY, S, { x: pole.x, y: Y + 1.1, z: pole.z }, true);
  const at = (x: number, z: number) => x + z * S;
  const inside = (x: number, z: number) => x >= 0 && z >= 0 && x < S && z < S;
  const d = (x: number, z: number) => (inside(x, z) ? f.dist[at(x, z)] : 99);
  const top = (x: number, z: number) => {
    for (let y = SY - 1; y >= 0; y--) if (getVoxel(map, x, y, z) !== 0) return y;
    return 0;
  };
  /** Along the lap from the start line, wrapped to -n/2..n/2. */
  const fromStart = (i: number) => (i > n / 2 ? i - n : i);

  /* ------------------------------------------------------------ the ground */
  const sea = (x: number, z: number): boolean => {
    if (id !== "race_coral") return false;
    // open water along the south and round the west end, with a wavering shoreline
    const shore = Math.min(S - 13 + Math.sin(x / 9) * 2.5 - z, x - 9 - Math.sin(z / 7) * 2);
    return shore < 0 && d(x, z) > hw + 6;
  };
  for (let z = 0; z < S; z++)
    for (let x = 0; x < S; x++) {
      const dd = d(x, z);
      const k = at(x, z);
      if (sea(x, z)) {
        setVoxel(map, x, 0, z, SAND);
        for (let y = 1; y < Y; y++) setVoxel(map, x, y, z, WATER);
        continue;
      }
      let h = Y;
      let surface = look.ground;
      if (dd <= hw) surface = look.road;
      else if (dd <= hw + 1) surface = look.kerb[Math.floor(f.idx[k] / 2) % 2];
      else if (dd > hw + 5) {
        // beyond the verge the land rolls, which is also what keeps karts on the course
        const rise = Math.min(1, (dd - hw - 5) / 7) * (smooth(x, z, 11, spec.size + n) * 3.4 - 0.9);
        h = Y + Math.max(0, Math.min(3, Math.round(rise)));
        // the sea's edge stays low, so the beach meets the water
        if (id === "race_coral" && (sea(x + 2, z) || sea(x - 2, z) || sea(x, z + 2) || sea(x, z - 2))) h = Y;
      }
      for (let y = 0; y < h; y++) setVoxel(map, x, y, z, y < h - 2 ? (look.under === SAND ? STONE : look.under) : look.under);
      setVoxel(map, x, h, z, surface);
    }

  /* ------------------------------------------------- start line and gantry */
  for (let z = 0; z < S; z++)
    for (let x = 0; x < S; x++) {
      const k = at(x, z);
      const along = fromStart(f.idx[k]);
      const dd = f.dist[k];
      if (along >= 0 && along <= 1 && dd <= hw) setVoxel(map, x, Y, z, (Math.floor(f.lat[k] + 64) + along) % 2 === 0 ? DARK : CLOTH);
      if (along !== 0) continue;
      // two posts just outside the kerbs and a chequered beam between them
      if (dd > hw + 1 && dd <= hw + 2.2) {
        for (let y = Y + 1; y <= Y + 7; y++) setVoxel(map, x, y, z, look.post);
        setVoxel(map, x, Y + 8, z, GLOW);
      } else if (dd <= hw + 1) {
        setVoxel(map, x, Y + 6, z, Math.floor(f.lat[k] + 64) % 2 === 0 ? DARK : CLOTH);
        setVoxel(map, x, Y + 7, z, Math.floor(f.lat[k] + 64) % 2 === 0 ? CLOTH : DARK);
      }
    }

  /* ------------------------------------------------------------- boost pads */
  for (const pad of layout.pads)
    for (let oz = -2; oz <= 2; oz++)
      for (let ox = -2; ox <= 2; ox++) {
        const x = Math.floor(pad.x) + ox, z = Math.floor(pad.z) + oz;
        if (Math.hypot(x + 0.5 - pad.x, z + 0.5 - pad.z) <= 1.9 && d(x, z) <= hw) setVoxel(map, x, Y, z, GOLD);
      }

  /* ------------------------------------------------------------ grandstand */
  // on the outside of the start straight: three steps of benches under an awning, and a crowd
  for (let z = 0; z < S; z++)
    for (let x = 0; x < S; x++) {
      const k = at(x, z);
      const along = fromStart(f.idx[k]);
      const out = f.lat[k] * f.outer;
      if (Math.abs(along + 4) > 13 || out < hw + 5 || out > hw + 10.5 || f.dist[k] < hw + 4.5) continue;
      const step = Math.min(3, 1 + Math.floor((out - hw - 5) / 1.8));
      for (let y = Y; y <= Y + step; y++) setVoxel(map, x, y, z, y === Y + step ? PLANK : look.post === WOOD ? PLANK : COBBLE);
      for (let y = Y + step + 1; y < SY; y++) setVoxel(map, x, y, z, 0);
      // spectators: a block of colour here and there on the benches
      const r = hash(x, z, 5);
      if (r < 0.42 && out < hw + 9.5) setVoxel(map, x, Y + step + 1, z, r < 0.1 ? ROOF : r < 0.2 ? GOLD : r < 0.3 ? CRYSTAL : CLOTH);
      if (Math.abs(along + 4) % 6 === 0 && out > hw + 9.5) for (let y = Y + step + 1; y <= Y + 6; y++) setVoxel(map, x, y, z, look.post);
      setVoxel(map, x, Y + 7, z, Math.floor((along + 40) / 2) % 2 === 0 ? look.kerb[0] : CLOTH);
    }

  /* ----------------------------------------------------------------- lamps */
  // a lamp on the verge every so often, swapping sides
  for (let i = 12; i < n - 8; i += 22) {
    const side = Math.floor(i / 22) % 2 === 0 ? 1 : -1;
    const h = trackHeading(layout.path, i);
    const x = Math.floor(layout.path[i].x + h.dz * side * (hw + 3)), z = Math.floor(layout.path[i].z - h.dx * side * (hw + 3));
    if (!inside(x, z) || d(x, z) < hw + 2.2 || top(x, z) !== Y || getVoxel(map, x, Y, z) === WATER) continue;
    for (let y = Y + 1; y <= Y + 3; y++) setVoxel(map, x, y, z, look.post);
    setVoxel(map, x, Y + 4, z, GLOW);
  }

  /* --------------------------------------------------------------- scenery */
  /** Free ground far enough from the road to stand something on. */
  const open = (x: number, z: number, clear: number) => {
    if (x < 3 || z < 3 || x > S - 4 || z > S - 4 || d(x, z) < clear) return false;
    const t = top(x, z);
    const b = getVoxel(map, x, t, z);
    return b === look.ground && t <= Y + 3;
  };
  const scatter = (count: number, seed: number, clear: number, place: (x: number, y: number, z: number, i: number) => void) => {
    let placed = 0;
    for (let i = 0; i < count * 12 && placed < count; i++) {
      const x = 3 + Math.floor(hash(i, 1, seed) * (S - 6)), z = 3 + Math.floor(hash(i, 2, seed) * (S - 6));
      if (!open(x, z, clear)) continue;
      // nothing right beside something already standing
      let crowded = false;
      for (let oz = -2; oz <= 2 && !crowded; oz++) for (let ox = -2; ox <= 2 && !crowded; ox++) if (top(x + ox, z + oz) > top(x, z) + 1) crowded = true;
      if (crowded) continue;
      place(x, top(x, z) + 1, z, i);
      placed++;
    }
  };
  const blob = (x: number, y: number, z: number, r: number, block: number) => {
    for (let oy = -1; oy <= r; oy++)
      for (let oz = -r; oz <= r; oz++)
        for (let ox = -r; ox <= r; ox++) {
          if (ox * ox + oz * oz + oy * oy * 1.6 > r * r + 0.6) continue;
          if (getVoxel(map, x + ox, y + oy, z + oz) === 0) setVoxel(map, x + ox, y + oy, z + oz, block);
        }
  };
  const tree = (x: number, y: number, z: number, i: number, leaves: number) => {
    const tall = 3 + Math.floor(hash(i, 3, 17) * 2);
    for (let k = 0; k < tall; k++) setVoxel(map, x, y + k, z, WOOD);
    blob(x, y + tall, z, 2, leaves);
  };
  const pine = (x: number, y: number, z: number, i: number, needles: number) => {
    const tall = 2 + Math.floor(hash(i, 3, 19) * 2);
    for (let k = 0; k < tall; k++) setVoxel(map, x, y + k, z, WOOD);
    [2, 1, 1, 0].forEach((r, li) => {
      for (let oz = -r; oz <= r; oz++)
        for (let ox = -r; ox <= r; ox++) {
          if (r === 2 && Math.abs(ox) === 2 && Math.abs(oz) === 2) continue;
          setVoxel(map, x + ox, y + tall + li, z + oz, needles);
        }
    });
  };
  const palm = (x: number, y: number, z: number, i: number) => {
    const tall = 4 + Math.floor(hash(i, 3, 13) * 3);
    const lean = hash(i, 4, 13) < 0.5 ? 1 : -1;
    let tx = x;
    for (let k = 0; k < tall; k++) {
      if (k === Math.floor(tall / 2)) tx += lean;
      setVoxel(map, tx, y + k, z, WOOD);
    }
    const t = y + tall;
    setVoxel(map, tx, t, z, LEAVES);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      setVoxel(map, tx + dx, t, z + dz, LEAVES);
      setVoxel(map, tx + dx * 2, t, z + dz * 2, LEAVES);
      setVoxel(map, tx + dx * 3, t - 1, z + dz * 3, LEAVES);
    }
    for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) setVoxel(map, tx + dx, t - 1, z + dz, LEAVES);
  };
  /** The middle of the biggest open patch inside the loop, for a landmark. */
  const infield = (): { x: number; z: number } => {
    let best = { x: S / 2, z: S / 2 };
    let bestD = 0;
    for (let z = 12; z < S - 12; z += 2)
      for (let x = 12; x < S - 12; x += 2) {
        const k = at(x, z);
        if (f.lat[k] * f.outer > 0 || f.dist[k] <= bestD) continue;
        bestD = f.dist[k];
        best = { x, z };
      }
    return best;
  };
  const mid = infield();
  const level = (cx: number, cz: number, r: number, block: number) => {
    for (let z = cz - r; z <= cz + r; z++)
      for (let x = cx - r; x <= cx + r; x++) {
        if (Math.hypot(x - cx, z - cz) > r + 0.3 || d(x, z) < hw + 3) continue;
        for (let y = 0; y <= Y; y++) setVoxel(map, x, y, z, y === Y ? block : look.under);
        for (let y = Y + 1; y < SY; y++) setVoxel(map, x, y, z, 0);
      }
  };

  if (id === "race_solhaven") {
    // a windmill in the infield, a duck pond beside it, hedges, oaks and flowers
    level(mid.x, mid.z, 7, GRASS);
    for (let y = Y + 1; y <= Y + 8; y++) {
      const r = y <= Y + 3 ? 2 : 1;
      for (let oz = -r; oz <= r; oz++) for (let ox = -r; ox <= r; ox++) if (Math.abs(ox) + Math.abs(oz) < r * 2) setVoxel(map, mid.x + ox, y, mid.z + oz, y <= Y + 3 ? COBBLE : CLOTH);
    }
    for (let k = 0; k < 3; k++) fillBox(map, mid.x - (2 - k), Y + 9 + k, mid.z - (2 - k), mid.x + (2 - k), Y + 9 + k, mid.z + (2 - k), ROOF);
    setVoxel(map, mid.x, Y + 1, mid.z + 2, 0);
    setVoxel(map, mid.x, Y + 2, mid.z + 2, 0);
    // sails: a cross of cloth on wooden arms, facing the start straight
    for (let k = -4; k <= 4; k++) {
      setVoxel(map, mid.x + k, Y + 7, mid.z + 3, Math.abs(k) < 2 ? WOOD : CLOTH);
      setVoxel(map, mid.x, Y + 7 + k, mid.z + 3, Math.abs(k) < 2 ? WOOD : CLOTH);
    }
    const pond = { x: mid.x - 10, z: mid.z + 6 };
    for (let z = pond.z - 5; z <= pond.z + 5; z++)
      for (let x = pond.x - 6; x <= pond.x + 6; x++) {
        if (Math.hypot((x - pond.x) / 6, (z - pond.z) / 4.5) > 1 || d(x, z) < hw + 5) continue;
        setVoxel(map, x, Y, z, WATER);
        setVoxel(map, x, Y - 1, z, SAND);
        for (let y = Y + 1; y < SY; y++) setVoxel(map, x, y, z, 0);
      }
    scatter(70, 3, hw + 6, (x, y, z, i) => tree(x, y, z, i, LEAVES));
    scatter(26, 4, hw + 6, (x, y, z) => blob(x, y, z, 1, HEDGE));
    for (let z = 2; z < S - 2; z++)
      for (let x = 2; x < S - 2; x++) if (d(x, z) > hw + 1.6 && getVoxel(map, x, top(x, z), z) === GRASS && top(x, z) <= Y + 3 && hash(x, z, 9) < 0.05) setVoxel(map, x, top(x, z) + 1, z, FLOWER);
  }

  if (id === "race_coral") {
    // a lighthouse in the infield, palms, parasols on the beach and coral in the shallows
    level(mid.x, mid.z, 5, COBBLE);
    for (let y = Y + 1; y <= Y + 12; y++) fillBox(map, mid.x - 1, y, mid.z - 1, mid.x + 1, y, mid.z + 1, Math.floor((y - Y - 1) / 2) % 2 === 0 ? CLOTH : BRICK);
    fillBox(map, mid.x - 2, Y + 13, mid.z - 2, mid.x + 2, Y + 13, mid.z + 2, PLANK);
    setVoxel(map, mid.x, Y + 14, mid.z, GLOW);
    setVoxel(map, mid.x, Y + 15, mid.z, GLOW);
    setVoxel(map, mid.x, Y + 16, mid.z, ROOF);
    scatter(46, 5, hw + 5, (x, y, z, i) => palm(x, y, z, i));
    scatter(14, 6, hw + 5, (x, y, z, i) => {
      // a parasol: a post and a striped cap
      setVoxel(map, x, y, z, WOOD);
      setVoxel(map, x, y + 1, z, WOOD);
      for (let oz = -1; oz <= 1; oz++) for (let ox = -1; ox <= 1; ox++) setVoxel(map, x + ox, y + 2, z + oz, (ox + oz + i) % 2 === 0 ? (i % 2 ? ROOF : CORAL) : CLOTH);
    });
    for (let z = 0; z < S; z++)
      for (let x = 0; x < S; x++) if (getVoxel(map, x, Y - 1, z) === WATER && hash(x, z, 7) < 0.035) setVoxel(map, x, 1, z, CORAL);
  }

  if (id === "race_ember") {
    // a smoking cone in the infield, basalt spires with magma tips, ember trees and magma seams
    for (let z = mid.z - 9; z <= mid.z + 9; z++)
      for (let x = mid.x - 9; x <= mid.x + 9; x++) {
        const r = Math.hypot(x - mid.x, z - mid.z);
        if (r > 9 || d(x, z) < hw + 4) continue;
        const h = Y + Math.round((9 - r) * 0.95);
        for (let y = 0; y <= h; y++) setVoxel(map, x, y, z, y === h ? (r < 2.2 ? MAGMA : hash(x, z, 4) < 0.12 ? MAGMA : BASALT) : BASALT);
      }
    scatter(34, 7, hw + 5, (x, y, z, i) => {
      const tall = 3 + Math.floor(hash(i, 5, 7) * 5);
      fillBox(map, x, y, z, x + (i % 3 === 0 ? 1 : 0), y + tall, z + (i % 3 === 0 ? 1 : 0), BASALT);
      setVoxel(map, x, y + tall + 1, z, MAGMA);
    });
    scatter(40, 8, hw + 6, (x, y, z, i) => tree(x, y, z, i, EMBER_LEAVES));
    // seams of magma set flush into the ash, off the road
    for (let i = 0; i < 30; i++) {
      let x = 6 + Math.floor(hash(i, 21, 7) * (S - 12)), z = 6 + Math.floor(hash(i, 22, 7) * (S - 12));
      for (let k = 0; k < 4 + Math.floor(hash(i, 23, 7) * 6); k++) {
        if (inside(x, z) && d(x, z) > hw + 1.6 && getVoxel(map, x, top(x, z), z) === ASH) setVoxel(map, x, top(x, z), z, MAGMA);
        if (hash(i, k, 9) > 0.5) x += hash(k, i, 3) > 0.5 ? 1 : -1;
        else z += hash(k, i, 4) > 0.5 ? 1 : -1;
      }
    }
  }

  if (id === "race_frost") {
    // a frozen tarn and an igloo in the infield, frost pines, ice crystals and snowmen
    for (let z = mid.z - 8; z <= mid.z + 8; z++)
      for (let x = mid.x - 10; x <= mid.x + 10; x++) {
        if (Math.hypot((x - mid.x) / 10, (z - mid.z) / 7) > 1 || d(x, z) < hw + 5) continue;
        for (let y = 0; y <= Y; y++) setVoxel(map, x, y, z, y === Y ? ICE : STONE);
        for (let y = Y + 1; y < SY; y++) setVoxel(map, x, y, z, 0);
      }
    const ig = { x: mid.x + 14, z: mid.z - 2 };
    if (d(ig.x, ig.z) > hw + 8) {
      level(ig.x, ig.z, 4, SNOW);
      for (let oy = 0; oy <= 3; oy++)
        for (let oz = -3; oz <= 3; oz++)
          for (let ox = -3; ox <= 3; ox++) {
            const r = Math.hypot(ox, oz, oy * 1.15);
            if (r <= 3.4 && r > 2.3) setVoxel(map, ig.x + ox, Y + 1 + oy, ig.z + oz, SNOW);
          }
      setVoxel(map, ig.x, Y + 1, ig.z + 3, 0);
      setVoxel(map, ig.x, Y + 2, ig.z + 3, 0);
      setVoxel(map, ig.x, Y + 1, ig.z, GLOW);
    }
    scatter(64, 9, hw + 6, (x, y, z, i) => pine(x, y, z, i, FROST_LEAVES));
    scatter(22, 10, hw + 5, (x, y, z, i) => {
      const tall = 2 + Math.floor(hash(i, 5, 11) * 4);
      for (let k = 0; k <= tall; k++) setVoxel(map, x, y + k, z, k === tall ? CRYSTAL : ICE);
      if (i % 2) setVoxel(map, x + 1, y, z, ICE);
    });
    scatter(8, 11, hw + 4, (x, y, z) => {
      // a snowman, with a little hat
      setVoxel(map, x, y, z, SNOW);
      setVoxel(map, x, y + 1, z, CLOTH);
      setVoxel(map, x, y + 2, z, DARK);
    });
  }

  map.npcs = [];
  map.spawns = [];
  map.portals = [];
  return map;
}
