import { plantRaceFlag, rallyMarshal } from "./racetrack.js";
import { createEmptyMap, fillBox, getVoxel, setVoxel, WATER, type MapDef } from "./builder.js";

/**
 * Coral Coast: a beach on the open sea west of Sunveil, built for fishing. No monsters.
 * The sea wraps the west and north; the land rises gently to dunes in the east.
 *  - shore spots along the beach,
 *  - tide pools among the rocks in the north-east,
 *  - a reef round a little island, reached over a sandbar,
 *  - deep water off the end of a long pier.
 * Marin sells rods at the beach hut; Old Tully runs the Coral Derby beside it.
 */

const SAND = 6;
const GRASS = 1;
const DIRT = 2;
const STONE = 3;
const WOOD = 4;
const LEAVES = 5;
const PLANK = 9;
const COBBLE = 10;
const ROOF = 8;
const CLOTH = 19;
const BRICK = 14;
const GLOW = 17;
const FLOWER = 11;
/** Pink coral, only found here. */
export const CORAL = 27;

const SX = 96;
const SY = 24;
const SZ = 96;
/** The sea's surface is the top of this layer. */
const SEA = 2;

function hash(x: number, z: number, s: number): number {
  const n = Math.sin(x * 12.9898 + z * 78.233 + s * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

/** Smooth noise in 0..1: hashed corners every `scale` blocks, blended between. */
function smooth(x: number, z: number, scale: number, s: number): number {
  const fx = x / scale, fz = z / scale;
  const x0 = Math.floor(fx), z0 = Math.floor(fz);
  const tx = fx - x0, tz = fz - z0;
  const u = tx * tx * (3 - 2 * tx), v = tz * tz * (3 - 2 * tz);
  const a = hash(x0, z0, s), b = hash(x0 + 1, z0, s), c = hash(x0, z0 + 1, s), d = hash(x0 + 1, z0 + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** The beach line: land lies east of this x (and south of northShore). */
const shoreX = (z: number) => 38 + Math.sin(z / 11) * 5 + Math.sin(z / 4.3 + 1) * 1.4;
const northShore = (x: number) => 17 + Math.sin(x / 9) * 3;

/** How far inland a column is, in blocks; negative out at sea. */
function inland(x: number, z: number): number {
  return Math.min(x - shoreX(z), z - northShore(x));
}

export function buildCoralCoast(): MapDef {
  const map = createEmptyMap("coral_coast", "Coral Coast", SX, SY, SZ, { x: 88, y: 4, z: 70 }, true);
  const clearAbove = (x: number, y: number, z: number) => {
    for (let yy = y; yy < SY; yy++) setVoxel(map, x, yy, z, 0);
  };

  /* ---------------------------------------------------------- land and sea */
  for (let z = 0; z < SZ; z++)
    for (let x = 0; x < SX; x++) {
      const d = inland(x, z);
      if (d < 0) {
        // the sea: shallow by the beach, deeper further out
        const deep = d < -9;
        const floor = deep ? 0 : 1;
        for (let y = 0; y <= floor; y++) setVoxel(map, x, y, z, SAND);
        for (let y = floor + 1; y <= SEA; y++) setVoxel(map, x, y, z, WATER);
        continue;
      }
      // the beach is level sand a block above the sea; behind it the dunes rise and turn green
      // dunes rise in broad, smooth terraces back from the beach
      const rise = d < 6 ? 0 : Math.max(0, Math.min(2, Math.floor((d - 6) / 10 + (smooth(x, z, 9, 1) - 0.5) * 1.4)));
      // a strip of wet sand a step down at the waterline, so nobody who wades in gets stuck
      const top = d < 1.5 ? SEA : SEA + 1 + rise;
      for (let y = 0; y < top; y++) setVoxel(map, x, y, z, y < top - 2 ? STONE : SAND);
      // dune grass only far back from the water, and only in patches
      const green = rise >= 2 && d > 26 && hash(x, z, 2) < 0.35 + (d - 26) * 0.04;
      setVoxel(map, x, top, z, green ? GRASS : SAND);
      if (green) setVoxel(map, x, top - 1, z, DIRT);
    }

  /* ------------------------------------------------------- the long pier */
  // west from the beach at z 55–57, out over deep water to a square platform
  const pierZ = 56;
  const pierStart = Math.ceil(shoreX(pierZ)) + 1;
  const deckY = SEA + 1;
  for (let x = 6; x <= pierStart; x++)
    for (let z = pierZ - 1; z <= pierZ + 1; z++) {
      setVoxel(map, x, deckY, z, PLANK);
      clearAbove(x, deckY + 1, z);
    }
  // the platform at the end, with a rail round three sides
  fillBox(map, 4, deckY, pierZ - 4, 11, deckY, pierZ + 4, PLANK);
  for (let y = deckY + 1; y < SY; y++) fillBox(map, 4, y, pierZ - 4, 11, y, pierZ + 4, 0);
  for (let x = 4; x <= 11; x++) {
    if (x % 2 === 0) {
      setVoxel(map, x, deckY + 1, pierZ - 4, WOOD);
      setVoxel(map, x, deckY + 1, pierZ + 4, WOOD);
    }
  }
  for (let z = pierZ - 4; z <= pierZ + 4; z += 2) setVoxel(map, 4, deckY + 1, z, WOOD);
  // posts down to the sea floor every few blocks, and lanterns on the corners
  for (let x = 6; x <= pierStart; x += 4)
    for (const z of [pierZ - 1, pierZ + 1]) for (let y = 0; y < deckY; y++) setVoxel(map, x, y, z, WOOD);
  for (const [x, z] of [[5, pierZ - 3], [5, pierZ + 3], [11, pierZ - 4], [11, pierZ + 4]]) {
    setVoxel(map, x, deckY + 1, z, WOOD);
    setVoxel(map, x, deckY + 2, z, GLOW);
  }

  /* ------------------------------------------------ reef island and sandbar */
  const isle = { x: 20, z: 30, r: 5 };
  for (let z = isle.z - 12; z <= isle.z + 12; z++)
    for (let x = isle.x - 12; x <= isle.x + 12; x++) {
      const d = Math.hypot(x - isle.x, z - isle.z);
      if (d <= isle.r) {
        // a step of wet sand round the edge, as on the beach
        const top = d <= isle.r - 1 ? SEA + 1 : SEA;
        for (let y = 0; y <= top; y++) setVoxel(map, x, y, z, SAND);
        clearAbove(x, top + 1, z);
      } else if (d <= isle.r + 6 && inland(x, z) < 0) {
        // shallows round the island, so you can always wade back up; coral heads in them
        setVoxel(map, x, 1, z, hash(x, z, 7) < 0.32 ? CORAL : SAND);
        if (hash(x, z, 7) < 0.32 && hash(x, z, 8) < 0.4) setVoxel(map, x, 2, z, CORAL);
      }
    }
  // the sandbar: a strip of sand at the water line from the beach to the island
  for (let x = isle.x + isle.r - 1; x <= Math.ceil(shoreX(isle.z)) + 1; x++)
    for (let z = isle.z - 1; z <= isle.z + 1; z++) {
      if (getVoxel(map, x, SEA + 1, z) === SAND) continue;
      for (let y = 0; y <= SEA; y++) setVoxel(map, x, y, z, SAND);
    }
  palm(map, isle.x, SEA + 2, isle.z, 0);

  /* ---------------------------------------------------------- tide pools */
  // a rocky shelf in the north-east with little pools in it
  const pools: [number, number][] = [
    [62, 24],
    [68, 28],
    [74, 23],
    [80, 29],
  ];
  for (let z = 19; z <= 34; z++)
    for (let x = 56; x <= 86; x++) {
      if (inland(x, z) < 0) continue;
      const rocky = hash(x, z, 3) < 0.85 && Math.hypot((x - 71) / 16, (z - 26) / 9) < 1;
      if (!rocky) continue;
      // rocks right beside a pool stay low, so you can climb out of one
      const byPool = pools.some(([px, pz]) => Math.abs(x - px) <= 2 && Math.abs(z - pz) <= 2);
      const top = SEA + 1 + (!byPool && hash(x, z, 4) < 0.25 ? 1 : 0);
      for (let y = 0; y <= top; y++) setVoxel(map, x, y, z, y === top ? (hash(x, z, 5) < 0.5 ? STONE : COBBLE) : STONE);
      clearAbove(x, top + 1, z);
    }
  for (const [px, pz] of pools)
    for (let z = pz - 1; z <= pz + 1; z++)
      for (let x = px - 1; x <= px + 1; x++) {
        if ((x === px - 1 || x === px + 1) && (z === pz - 1 || z === pz + 1)) continue;
        // one block deep, over a floor of stone and coral
        setVoxel(map, x, SEA, z, hash(x, z, 6) < 0.35 ? CORAL : STONE);
        setVoxel(map, x, SEA + 1, z, WATER);
        clearAbove(x, SEA + 2, z);
      }

  /* ----------------------------------------------------------- lighthouse */
  const lh = { x: 86, z: 12 };
  for (let z = lh.z - 4; z <= lh.z + 4; z++)
    for (let x = lh.x - 4; x <= lh.x + 4; x++) {
      if (Math.hypot(x - lh.x, z - lh.z) > 4.3) continue;
      for (let y = 0; y <= SEA + 1; y++) setVoxel(map, x, y, z, y === SEA + 1 ? COBBLE : STONE);
      clearAbove(x, SEA + 2, z);
    }
  for (let y = SEA + 2; y <= SEA + 12; y++) {
    const band = Math.floor((y - SEA - 2) / 2) % 2 === 0 ? CLOTH : BRICK;
    fillBox(map, lh.x - 1, y, lh.z - 1, lh.x + 1, y, lh.z + 1, band);
  }
  fillBox(map, lh.x - 2, SEA + 13, lh.z - 2, lh.x + 2, SEA + 13, lh.z + 2, PLANK);
  setVoxel(map, lh.x, SEA + 14, lh.z, GLOW);
  setVoxel(map, lh.x, SEA + 15, lh.z, GLOW);
  setVoxel(map, lh.x, SEA + 16, lh.z, ROOF);

  /* ------------------------------------------------------------ beach hut */
  // Tidewatch: an open hut on the beach by the pier, with a striped awning
  const hut = { x: 54, z: 62 };
  // the floor sits at the dunes' height, on a sand footing
  const hy = topSolid(map, hut.x, hut.z);
  for (let y = 1; y < hy; y++) fillBox(map, hut.x - 5, y, hut.z - 4, hut.x + 5, y, hut.z + 4, SAND);
  fillBox(map, hut.x - 5, hy, hut.z - 4, hut.x + 5, hy, hut.z + 4, SAND);
  fillBox(map, hut.x - 4, hy, hut.z - 3, hut.x + 4, hy, hut.z + 3, PLANK);
  for (let y = hy + 1; y < SY; y++) fillBox(map, hut.x - 5, y, hut.z - 4, hut.x + 5, y, hut.z + 4, 0);
  for (const [x, z] of [[hut.x - 4, hut.z - 3], [hut.x + 4, hut.z - 3], [hut.x - 4, hut.z + 3], [hut.x + 4, hut.z + 3]])
    fillBox(map, x, hy + 1, z, x, hy + 3, z, WOOD);
  // back wall and a counter
  fillBox(map, hut.x + 4, hy + 1, hut.z - 2, hut.x + 4, hy + 3, hut.z + 2, PLANK);
  fillBox(map, hut.x + 1, hy + 1, hut.z - 2, hut.x + 1, hy + 1, hut.z + 2, WOOD);
  for (let x = hut.x - 5; x <= hut.x + 5; x++)
    for (let z = hut.z - 4; z <= hut.z + 4; z++) setVoxel(map, x, hy + 4, z, (x + z) % 2 === 0 ? CLOTH : ROOF);
  setVoxel(map, hut.x + 3, hy + 1, hut.z - 2, GLOW);

  // a sandy path from the entrance down to the hut and on to the pier
  for (let x = pierStart; x <= 90; x++)
    for (let z = pierZ + 6; z <= pierZ + 8; z++) {
      const top = topSolid(map, x, z);
      if (top >= SEA + 1 && getVoxel(map, x, top, z) !== PLANK) setVoxel(map, x, top, z, 13);
    }

  /* --------------------------------------------------------------- palms */
  let placed = 0;
  for (let i = 0; i < 400 && placed < 26; i++) {
    const x = 6 + Math.floor(hash(i, 1, 11) * 86);
    const z = 30 + Math.floor(hash(i, 2, 11) * 62);
    const d = inland(x, z);
    if (d < 3 || Math.abs(z - pierZ) < 8 || Math.abs(x - hut.x) < 9 && Math.abs(z - hut.z) < 8) continue;
    if (x > 84 && Math.abs(z - 70) < 6) continue;
    const top = topSolid(map, x, z);
    if (getVoxel(map, x, top, z) !== SAND && getVoxel(map, x, top, z) !== GRASS) continue;
    palm(map, x, top + 1, z, i);
    placed++;
  }
  // flowers on the green dunes
  for (let z = 30; z < SZ - 1; z++)
    for (let x = 60; x < SX - 1; x++) {
      const top = topSolid(map, x, z);
      if (getVoxel(map, x, top, z) === GRASS && hash(x, z, 9) < 0.06 && getVoxel(map, x, top + 1, z) === 0) setVoxel(map, x, top + 1, z, FLOWER);
    }

  /* ------------------------------------------------- the way back to Sunveil */
  const gateY = topSolid(map, 93, 70) + 1;
  for (let z = 68; z <= 72; z++) for (let x = 88; x <= 95; x++) clearAbove(x, gateY, z);
  fillBox(map, 94, gateY, 68, 94, gateY + 3, 72, GLOW);
  fillBox(map, 94, gateY, 69, 94, gateY + 2, 71, 0);
  map.portals = [
    {
      id: "to_sunveil",
      from: "coral_coast",
      to: "sunveil",
      position: { x: 93.5, y: gateY, z: 70.5 },
      radius: 2.2,
      spawnOnArrival: { x: 6.5, y: 4, z: 64.5 },
      label: "Sunveil Meadows",
    },
  ];
  map.spawn = { x: 88.5, y: gateY + 0.1, z: 70.5 };

  /* ------------------------------------------------------------- people */
  map.npcs = [
    {
      id: "marin",
      name: "Marin the Angler",
      role: "angler",
      position: { x: hut.x + 2.5, y: hy + 1, z: hut.z - 1 },
      dialogue: [
        "Welcome to Coral Coast! Best fishing in the land, if you ask me. And you did.",
        "Shore and tide pools take any rod. The reef wants a Bamboo Rod, and the deep water off the pier wants a Coral Rod.",
        "When a fish bites, press E to hook it. Then hold Space or E to push the green zone along, and let go to let it drift back. Keep the fish in the green.",
      ],
    },
    {
      id: "tully",
      name: "Old Tully",
      role: "derby",
      position: { x: hut.x + 2.5, y: hy + 1, z: hut.z + 1.5 },
      dialogue: [
        "The Coral Derby runs every two hours on the even hour. Heaviest catch wins.",
        "Bring me Derby Medals and I'll find you a rod worth having.",
      ],
    },
  ];
  // the Rally Marshal, just inside the gate from Sunveil
  const rallyY = topSolid(map, 84, 74) + 1;
  map.npcs.push(rallyMarshal("Marshal Finn", 84.5, rallyY, 74.5, "Tidewind Loop"));
  plantRaceFlag(map, 86, topSolid(map, 86, 75) + 1, 75);
  map.spawns = [];

  /* -------------------------------------------------------- fishing spots */
  const nodes: NonNullable<MapDef["nodes"]> = [];
  map.nodes = nodes;
  const spot = (id: string, type: string, x: number, z: number) => {
    const y = topSolid(map, Math.floor(x), Math.floor(z)) + 1;
    nodes.push({ id, type, position: { x, y, z } });
  };
  // along the beach, a step back from the water
  [36, 44, 50, 66, 74, 82, 90].forEach((z, i) => spot(`shore_${i}`, "fish_shore", Math.ceil(shoreX(z)) + 1.5, z + 0.5));
  // beside each tide pool
  pools.forEach(([px, pz], i) => spot(`pool_${i}`, "fish_tidepool", px + 2.5, pz + 0.5));
  // round the island
  [
    [isle.x - 4.5, isle.z + 0.5],
    [isle.x + 0.5, isle.z - 4.5],
    [isle.x + 0.5, isle.z + 4.5],
  ].forEach(([x, z], i) => spot(`reef_${i}`, "fish_reef", x, z));
  // the corners of the pier's platform
  [
    [5.5, pierZ - 1.5],
    [5.5, pierZ + 2.5],
    [9.5, pierZ - 3.5],
    [9.5, pierZ + 3.5],
  ].forEach(([x, z], i) => spot(`deep_${i}`, "fish_deep", x, z));

  return map;
}

function topSolid(map: MapDef, x: number, z: number): number {
  for (let y = map.size.y - 1; y >= 0; y--) {
    const id = getVoxel(map, x, y, z);
    if (id !== 0 && id !== WATER && id !== FLOWER && id !== LEAVES && id !== WOOD) return y;
  }
  return 0;
}

/** A palm: a leaning trunk and a crown of fronds. */
function palm(map: MapDef, x: number, y: number, z: number, seed: number) {
  const tall = 4 + Math.floor(hash(seed, 3, 13) * 3);
  const lean = hash(seed, 4, 13) < 0.5 ? 1 : -1;
  let tx = x;
  for (let i = 0; i < tall; i++) {
    if (i === Math.floor(tall / 2)) tx += lean;
    setVoxel(map, tx, y + i, z, WOOD);
  }
  const top = y + tall;
  setVoxel(map, tx, top, z, LEAVES);
  // four long fronds that droop at the tips, and four short ones between
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    setVoxel(map, tx + dx, top, z + dz, LEAVES);
    setVoxel(map, tx + dx * 2, top, z + dz * 2, LEAVES);
    setVoxel(map, tx + dx * 3, top - 1, z + dz * 3, LEAVES);
  }
  for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) setVoxel(map, tx + dx, top - 1, z + dz, LEAVES);
}
