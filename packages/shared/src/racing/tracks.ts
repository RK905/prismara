import { RACE_CHECKPOINTS, RACE_GRID, RACE_LAPS, type RaceHome, type RaceMapId } from "./defs.js";

/** A circuit as it is designed: a closed loop through these points, and how it is dressed. */
export interface TrackSpec {
  id: RaceMapId;
  home: RaceHome;
  name: string;
  blurb: string;
  /** Map size in blocks (square). */
  size: number;
  /** The centre line runs through these in order and back to the first. The start line is at the first. */
  points: [number, number][];
  /** Top block of the flat racing surface; karts stand one above it. */
  floorY: number;
  /** Half the width of the road, kerbs not counted. */
  halfWidth: number;
  /** Steering bite: 1 on a dry road, less on ice. */
  grip: number;
  /** Where along the lap (0..1) the boost pads and the rows of item boxes sit. */
  pads: number[];
  boxes: number[];
}

export const TRACK_SPECS: Record<RaceMapId, TrackSpec> = {
  race_solhaven: {
    id: "race_solhaven",
    home: "solhaven",
    name: "Sunring Circuit",
    blurb: "Solhaven's own: broad meadow bends, one chicane by the windmill.",
    size: 128,
    points: [
      [64, 104],
      [34, 102],
      [18, 84],
      [20, 60],
      [36, 44],
      [34, 26],
      [56, 16],
      [78, 28],
      [94, 18],
      [106, 24],
      [110, 44],
      [96, 62],
      [108, 84],
      [92, 102],
    ],
    floorY: 2,
    halfWidth: 5,
    grip: 1,
    pads: [0.14, 0.45, 0.8],
    boxes: [0.08, 0.3, 0.55, 0.72, 0.92],
  },
  race_coral: {
    id: "race_coral",
    home: "coral_coast",
    name: "Tidewind Loop",
    blurb: "A boardwalk dash along the surf, out round the lighthouse and back through the palms.",
    size: 128,
    points: [
      [66, 104],
      [96, 102],
      [110, 84],
      [104, 60],
      [84, 54],
      [76, 38],
      [90, 30],
      [100, 18],
      [86, 10],
      [66, 12],
      [50, 22],
      [44, 44],
      [26, 56],
      [18, 76],
      [26, 96],
      [44, 105],
    ],
    floorY: 3,
    halfWidth: 5,
    grip: 1,
    pads: [0.1, 0.4, 0.68],
    boxes: [0.2, 0.34, 0.52, 0.78, 0.94],
  },
  race_ember: {
    id: "race_ember",
    home: "emberfall",
    name: "Cinder Run",
    blurb: "Tight esses between the magma seams. Brake late, drift early.",
    size: 128,
    points: [
      [64, 106],
      [34, 104],
      [16, 88],
      [28, 70],
      [50, 78],
      [62, 60],
      [40, 50],
      [18, 40],
      [28, 18],
      [56, 22],
      [68, 36],
      [79, 36],
      [92, 18],
      [112, 34],
      [100, 58],
      [112, 82],
      [94, 104],
    ],
    floorY: 2,
    halfWidth: 5,
    grip: 1,
    pads: [0.12, 0.5, 0.86],
    boxes: [0.05, 0.27, 0.42, 0.63, 0.8],
  },
  race_frost: {
    id: "race_frost",
    home: "frostmere",
    name: "Glacier Dash",
    blurb: "Long sweepers over sheet ice. The kart slides, so turn in early.",
    size: 128,
    points: [
      [64, 108],
      [96, 104],
      [112, 80],
      [106, 50],
      [112, 24],
      [84, 14],
      [66, 34],
      [44, 16],
      [18, 28],
      [22, 52],
      [44, 60],
      [52, 76],
      [36, 86],
      [22, 92],
      [22, 103],
      [38, 110],
    ],
    floorY: 2,
    halfWidth: 6,
    grip: 0.72,
    pads: [0.2, 0.47, 0.74],
    boxes: [0.1, 0.33, 0.6, 0.86],
  },
};

/** The track a hub's Rally Marshal sends you to. */
export const TRACK_OF_HOME: Record<RaceHome, RaceMapId> = {
  solhaven: "race_solhaven",
  coral_coast: "race_coral",
  emberfall: "race_ember",
  frostmere: "race_frost",
};

export interface TrackPoint {
  x: number;
  z: number;
}

/** A circuit as it is driven: the centre line a block at a time, and everything placed along it. */
export interface TrackLayout {
  id: RaceMapId;
  home: RaceHome;
  name: string;
  laps: number;
  size: number;
  halfWidth: number;
  grip: number;
  /** Closed: the last point runs on into the first. About one block apart. */
  path: TrackPoint[];
  /** Height a kart's wheels sit at. */
  groundY: number;
  grid: { x: number; z: number; yaw: number; idx: number }[];
  pads: { x: number; z: number; yaw: number; idx: number }[];
  boxes: { x: number; z: number; idx: number }[];
}

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
}

/** Points along a closed line, moved so that neighbours are `step` blocks apart. */
function resample(fine: TrackPoint[], step: number): TrackPoint[] {
  let length = 0;
  for (let i = 0; i < fine.length; i++) {
    const q = fine[(i + 1) % fine.length];
    length += Math.hypot(q.x - fine[i].x, q.z - fine[i].z);
  }
  const count = Math.round(length / step);
  const gap = length / count;
  const out: TrackPoint[] = [];
  let i = 0;
  let walked = 0;
  for (let k = 0; k < count; k++) {
    const want = k * gap;
    for (;;) {
      const p = fine[i % fine.length], q = fine[(i + 1) % fine.length];
      const seg = Math.hypot(q.x - p.x, q.z - p.z);
      if (walked + seg >= want || i >= fine.length * 2) {
        const t = seg > 0 ? (want - walked) / seg : 0;
        out.push({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t });
        break;
      }
      walked += seg;
      i++;
    }
  }
  return out;
}

/**
 * The loop through `points` as a smooth line a block at a time. The curve through the points is
 * eased afterwards, which rounds off any corner too sharp for a kart to hold.
 */
export function samplePath(points: [number, number][], step = 1): TrackPoint[] {
  const n = points.length;
  const fine: TrackPoint[] = [];
  for (let i = 0; i < n; i++) {
    const a = points[(i + n - 1) % n], b = points[i], c = points[(i + 1) % n], d = points[(i + 2) % n];
    for (let k = 0; k < 48; k++) fine.push({ x: catmull(a[0], b[0], c[0], d[0], k / 48), z: catmull(a[1], b[1], c[1], d[1], k / 48) });
  }
  let path = resample(fine, step);
  for (let pass = 0; pass < 10; pass++) {
    const m = path.length;
    path = path.map((_, i) => {
      let x = 0, z = 0;
      for (let k = -3; k <= 3; k++) {
        const p = path[(((i + k) % m) + m) % m];
        x += p.x;
        z += p.z;
      }
      return { x: x / 7, z: z / 7 };
    });
  }
  // the easing pulls the line in a little, and the start line with it: turn the loop so it
  // starts beside the first point again
  path = resample(path, step);
  let start = 0;
  for (let i = 1; i < path.length; i++)
    if (Math.hypot(path[i].x - points[0][0], path[i].z - points[0][1]) < Math.hypot(path[start].x - points[0][0], path[start].z - points[0][1])) start = i;
  return [...path.slice(start), ...path.slice(0, start)];
}

/** Which way the track runs at path index `i`, as a unit vector and as a yaw (0 faces +z). */
export function trackHeading(path: TrackPoint[], i: number): { dx: number; dz: number; yaw: number } {
  const n = path.length;
  const a = path[(((i - 2) % n) + n) % n], b = path[(i + 2) % n];
  const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
  return { dx, dz, yaw: Math.atan2(dx, dz) };
}

/** A point `lateral` blocks to the right of the centre line at path index `i`. */
function beside(path: TrackPoint[], i: number, lateral: number): TrackPoint {
  const n = path.length;
  const j = ((i % n) + n) % n;
  const h = trackHeading(path, j);
  return { x: path[j].x + h.dz * lateral, z: path[j].z - h.dx * lateral };
}

const layouts = new Map<RaceMapId, TrackLayout>();

export function trackLayout(id: RaceMapId): TrackLayout {
  const had = layouts.get(id);
  if (had) return had;
  const spec = TRACK_SPECS[id];
  const path = samplePath(spec.points);
  const n = path.length;
  const at = (share: number) => Math.round(share * n) % n;
  // two by two behind the line, pole on the left
  const grid = Array.from({ length: RACE_GRID }, (_, slot) => {
    const idx = n - 5 - Math.floor(slot / 2) * 4 - (slot % 2) * 2;
    return { ...beside(path, idx, slot % 2 === 0 ? -2.2 : 2.2), yaw: trackHeading(path, idx).yaw, idx };
  });
  const pads = spec.pads.map((share, i) => {
    const idx = at(share);
    return { ...beside(path, idx, i % 2 === 0 ? -2 : 2), yaw: trackHeading(path, idx).yaw, idx };
  });
  const across = spec.halfWidth - 1.5;
  const boxes = spec.boxes.flatMap((share) => {
    const idx = at(share);
    return [-across, -across / 3, across / 3, across].map((lateral) => ({ ...beside(path, idx, lateral), idx }));
  });
  const layout: TrackLayout = { id, home: spec.home, name: spec.name, laps: RACE_LAPS, size: spec.size, halfWidth: spec.halfWidth, grip: spec.grip, path, groundY: spec.floorY + 1, grid, pads, boxes };
  layouts.set(id, layout);
  return layout;
}

/* ------------------------------------------------------- where a racer is */

/**
 * Nearest path index to (x, z), looking only from `back` points behind `from` to `ahead` in
 * front of it. Keeping the search local is what stops a racer on one leg of a hairpin being
 * counted as on the other.
 */
export function nearestOnPath(path: TrackPoint[], x: number, z: number, from: number, back: number, ahead: number): { idx: number; dist: number } {
  const n = path.length;
  let best = from;
  let bestD = Infinity;
  for (let k = -back; k <= ahead; k++) {
    const i = (((from + k) % n) + n) % n;
    const d = (path[i].x - x) ** 2 + (path[i].z - z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { idx: best, dist: Math.sqrt(bestD) };
}

/** How far from the centre line a racer may be and still be on the course: the road, the verge and a little more. */
export const COURSE_MARGIN = 5;
/** The furthest along the track one position report can carry a racer. */
export const PROGRESS_AHEAD = 30;
export const PROGRESS_BACK = 12;

export interface RaceProgress {
  /** Path index last confirmed. */
  idx: number;
  /** Blocks of track covered since the start line was first crossed; negative on the grid. */
  total: number;
  /** False while the racer is somewhere their position cannot be counted from. */
  onCourse: boolean;
}

export function startProgress(layout: TrackLayout, slot: number): RaceProgress {
  const idx = layout.grid[slot].idx;
  return { idx, total: idx - layout.path.length, onCourse: true };
}

/**
 * Move a racer's progress on from a new position. Progress only ever follows the centre line:
 * a racer who turns up further along than one report could carry them, or too far from the
 * road, simply stops counting until they are back where they left it. So no gate can be
 * skipped, and crossing the line backwards and forwards gains nothing.
 */
export function advanceProgress(layout: TrackLayout, p: RaceProgress, x: number, z: number): RaceProgress {
  const n = layout.path.length;
  const near = nearestOnPath(layout.path, x, z, p.idx, PROGRESS_BACK, PROGRESS_AHEAD);
  if (near.dist > layout.halfWidth + COURSE_MARGIN) {
    p.onCourse = false;
    return p;
  }
  let delta = near.idx - p.idx;
  if (delta > n / 2) delta -= n;
  if (delta < -n / 2) delta += n;
  p.idx = near.idx;
  p.total += delta;
  p.onCourse = true;
  return p;
}

export const raceFinished = (layout: TrackLayout, p: RaceProgress) => p.total >= layout.laps * layout.path.length;
export const lapsDone = (layout: TrackLayout, p: RaceProgress) => Math.max(0, Math.min(layout.laps, Math.floor(p.total / layout.path.length)));
/** The lap a racer is on, 1..laps. */
export const lapOf = (layout: TrackLayout, p: RaceProgress) => Math.min(layout.laps, lapsDone(layout, p) + 1);
/** The last gate a racer went through this lap, 0..RACE_CHECKPOINTS-1. */
export function checkpointOf(layout: TrackLayout, p: RaceProgress): number {
  const n = layout.path.length;
  return Math.floor(((((p.total % n) + n) % n) / n) * RACE_CHECKPOINTS);
}

/**
 * Finishing order: everyone home, by time; then everyone still out, by how far they have got.
 * Ties go to the lower grid slot, so the order never flickers.
 */
export function raceOrder<T extends { finishMs: number | null; total: number; slot: number }>(racers: T[]): T[] {
  return [...racers].sort((a, b) => {
    if (a.finishMs !== null || b.finishMs !== null) {
      if (a.finishMs === null) return 1;
      if (b.finishMs === null) return -1;
      return a.finishMs - b.finishMs || a.slot - b.slot;
    }
    return b.total - a.total || a.slot - b.slot;
  });
}

/* ------------------------------------------------------------ speed limit */

/** How much faster than its kart allows a racer may be reported, to cover jitter. */
export const SPEED_TOLERANCE = 1.12;
/** The most movement a racer can save up while their reports are held up, in seconds of driving. */
export const SPEED_BURST_S = 0.6;

export interface SpeedBudget {
  /** Blocks the racer may still move right now. */
  left: number;
  at: number;
}

/**
 * How far of the `dist` blocks a racer asks to move they may. Distance is earned at the speed
 * their kart can do at this moment and saved for a short while, so a late batch of reports is
 * allowed through but a kart that is simply too fast is held to its limit.
 */
export function spendSpeedBudget(b: SpeedBudget, now: number, allowedSpeed: number, dist: number): number {
  const dt = Math.max(0, Math.min(SPEED_BURST_S, (now - b.at) / 1000));
  b.at = now;
  b.left = Math.min(allowedSpeed * SPEED_BURST_S, b.left + allowedSpeed * SPEED_TOLERANCE * dt);
  const ok = Math.max(0, Math.min(dist, b.left));
  b.left -= ok;
  return ok;
}
