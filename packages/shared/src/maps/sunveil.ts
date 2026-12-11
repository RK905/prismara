import {
  createEmptyMap,
  fillBox,
  fillFloor,
  setVoxel,
  highestSolidY,
  type MapDef,
} from "./builder.js";

function noise2(x: number, z: number): number {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

/** Smooth value noise: the hash sampled on a lattice and blended, so hills roll instead of spiking. */
function smooth2(x: number, z: number): number {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const fx = x - x0;
  const fz = z - z0;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = noise2(x0, z0);
  const b = noise2(x0 + 1, z0);
  const c = noise2(x0, z0 + 1);
  const d = noise2(x0 + 1, z0 + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

export function buildSunveil(): MapDef {
  const map = createEmptyMap("sunveil", "Sunveil Meadows", 80, 28, 80, { x: 40, y: 4, z: 60 }, false);

  // Heightmap terrain
  for (let z = 0; z < 80; z++) {
    for (let x = 0; x < 80; x++) {
      // gentle rolling meadow: broad terraces a block high, walkable everywhere
      const h = 2 + Math.round(smooth2(x / 16, z / 16) * 2.4 + smooth2(x / 7 + 40, z / 7 + 40) * 0.7 - 0.5);
      for (let y = 0; y <= h; y++) {
        let id = 2; // dirt
        if (y === h) id = 1; // grass
        if (y < h - 2) id = 3; // stone
        // Beach near north edge (portal from town conceptually south of map)
        if (z > 70 && h <= 3) id = y === h ? 6 : 2;
        setVoxel(map, x, y, z, id);
      }
    }
  }

  // Crystal outcrop center
  fillBox(map, 36, 3, 36, 44, 4, 44, 7);
  fillBox(map, 36, 5, 36, 44, 8, 44, 0);
  fillBox(map, 38, 5, 38, 42, 8, 42, 17);
  fillBox(map, 39, 9, 39, 41, 11, 41, 15);

  // Ruined tower
  fillBox(map, 60, 2, 20, 66, 10, 26, 16);
  fillBox(map, 61, 3, 21, 65, 9, 25, 0);
  fillBox(map, 62, 3, 20, 63, 5, 20, 0);

  // Pond: one block of water over a sand bed, its surface level with the bank, so wading in
  // leaves you a single block below the grass and a jump gets you out anywhere.
  fillBox(map, 15, 0, 50, 24, 1, 58, 2);
  fillBox(map, 15, 2, 50, 24, 2, 58, 6);
  fillBox(map, 15, 3, 50, 24, 3, 58, 12);
  fillBox(map, 15, 4, 50, 24, 8, 58, 0);
  // the bank: a level ring of grass all the way round, no ledges to get stuck under
  for (let z = 49; z <= 59; z++) {
    for (let x = 14; x <= 25; x++) {
      if (x >= 15 && x <= 24 && z >= 50 && z <= 58) continue;
      fillBox(map, x, 0, z, x, 2, z, 2);
      setVoxel(map, x, 3, z, 1);
      fillBox(map, x, 4, z, x, 8, z, 0);
    }
  }

  // Trees scattered
  for (let i = 0; i < 40; i++) {
    const tx = 5 + Math.floor(noise2(i, 1) * 70);
    const tz = 5 + Math.floor(noise2(i, 2) * 65);
    const ty = highestSolidY(map, tx, tz) + 1;
    if (ty < 2 || ty > 8) continue;
    // none in the pond or on its bank: the water's edge stays open all the way round
    if (tx >= 13 && tx <= 26 && tz >= 48 && tz <= 60) continue;
    fillBox(map, tx, ty, tz, tx, ty + 3, tz, 4);
    fillBox(map, tx - 1, ty + 3, tz - 1, tx + 1, ty + 5, tz + 1, 5);
  }

  // Flowers
  for (let i = 0; i < 60; i++) {
    const fx = 5 + Math.floor(noise2(i, 9) * 70);
    const fz = 5 + Math.floor(noise2(i, 11) * 70);
    const fy = highestSolidY(map, fx, fz) + 1;
    // not on the pond: flowers do not grow on water
    if (getSafe(map, fx, fy, fz) === 0 && getSafe(map, fx, fy - 1, fz) !== 12) setVoxel(map, fx, fy, fz, 11);
  }

  // Path from south spawn toward crystal
  for (let z = 45; z < 75; z++) {
    // level the three path columns to the centre one so the road has no stray steps
    const y = highestSolidY(map, 40, z);
    for (const x of [39, 40, 41]) {
      for (let yy = 1; yy <= y; yy++) if (getSafe(map, x, yy, z) === 0) setVoxel(map, x, yy, z, 2);
      for (let yy = y + 1; yy <= y + 6; yy++) setVoxel(map, x, yy, z, 0);
      setVoxel(map, x, y, z, 13);
    }
  }

  const portalY = highestSolidY(map, 40, 73) + 1;
  map.portals = [
    {
      id: "to_solhaven",
      from: "sunveil",
      to: "solhaven",
      position: { x: 40, y: portalY, z: 74 },
      radius: 2.5,
      spawnOnArrival: { x: 32, y: 2, z: 10 },
      label: "Solhaven",
    },
  ];
  fillBox(map, 39, 2, 74, 41, portalY + 2, 74, 17);

  // North gate to Emberfall Ridge, with the road carried on up to it
  for (let z = 6; z < 36; z++) {
    const y = highestSolidY(map, 40, z);
    for (const x of [39, 40, 41]) {
      for (let yy = 1; yy <= y; yy++) if (getSafe(map, x, yy, z) === 0) setVoxel(map, x, yy, z, 2);
      for (let yy = y + 1; yy <= y + 6; yy++) setVoxel(map, x, yy, z, 0);
      setVoxel(map, x, y, z, 13);
    }
  }
  const northY = highestSolidY(map, 40, 6) + 1;
  fillBox(map, 38, northY, 3, 42, northY + 6, 5, 0);
  fillBox(map, 39, northY, 3, 41, northY + 3, 3, 17);
  map.portals.push({
    id: "to_emberfall",
    from: "sunveil",
    to: "emberfall",
    position: { x: 40.5, y: northY, z: 5 },
    radius: 2.5,
    spawnOnArrival: { x: 40, y: 3, z: 70 },
    label: "Emberfall Ridge",
  });

  const spawnPoints: { type: string; x: number; z: number; level: number; elite?: boolean }[] = [
    { type: "cube_slime", x: 34, z: 56, level: 1 },
    { type: "cube_slime", x: 36, z: 50, level: 1 },
    { type: "cube_slime", x: 48, z: 52, level: 2 },
    { type: "cube_slime", x: 55, z: 45, level: 2 },
    { type: "meadow_sprout", x: 20, z: 35, level: 3 },
    { type: "meadow_sprout", x: 28, z: 30, level: 3 },
    { type: "meadow_sprout", x: 50, z: 32, level: 4 },
    { type: "prism_mite", x: 38, z: 40, level: 5 },
    { type: "prism_mite", x: 42, z: 38, level: 5 },
    { type: "prism_mite", x: 35, z: 42, level: 6 },
    { type: "cube_slime", x: 65, z: 30, level: 3 },
    { type: "meadow_sprout", x: 12, z: 20, level: 4 },
    { type: "sunveil_brute", x: 62, z: 22, level: 8, elite: true },
  ];

  map.spawns = spawnPoints.map((s, i) => {
    // ground level, not the top of a tree that happens to stand here
    let gy = highestSolidY(map, s.x, s.z);
    while (gy > 0 && [0, 4, 5, 11].includes(getSafe(map, s.x, gy, s.z))) gy--;
    const y = gy + 1;
    const base = mobStats(s.type, s.level);
    return {
      id: `spawn_${i}`,
      type: s.type,
      position: { x: s.x + 0.5, y, z: s.z + 0.5 },
      wander: s.elite ? 4 : 6,
      respawnMs: s.elite ? 60000 : 20000,
      level: s.level,
      ...base,
      isElite: s.elite,
    };
  });

  // Ore veins: copper across the meadow, a little iron up by the ruined tower
  const veins: [string, number, number][] = [
    ["copper_vein", 33, 62],
    ["copper_vein", 47, 63],
    ["copper_vein", 27, 44],
    ["copper_vein", 53, 50],
    ["copper_vein", 14, 30],
    ["copper_vein", 46, 26],
    ["copper_vein", 33, 18],
    ["copper_vein", 70, 44],
    ["iron_vein", 57, 24],
    ["iron_vein", 69, 21],
    ["iron_vein", 24, 12],
  ];
  map.nodes = veins.map(([type, x, z], i) => {
    let gy = highestSolidY(map, x, z);
    while (gy > 0 && [0, 4, 5, 11].includes(getSafe(map, x, gy, z))) gy--;
    return { id: `node_${i}`, type, position: { x: x + 0.5, y: gy + 1, z: z + 0.5 } };
  });

  // Fishing spots stand on the bank; the line is cast from there into the pond (see castPoint)
  for (const [i, [x, z]] of [
    [14.5, 54.5],
    [18.5, 49.5],
    [20.5, 59.5],
    [25.5, 53.5],
  ].entries())
    map.nodes.push({ id: `fish_${i}`, type: "fishing_spot", position: { x, y: 4, z } });

  // West gate to Coral Coast, past the pond: a level pad by the map's edge
  {
    // level with the highest ground around it, so the pad isn't sunk in a pit
    let gy = 0;
    for (let z = 61; z <= 67; z++)
      for (let x = 1; x <= 8; x++) {
        let y = highestSolidY(map, x, z);
        while (y > 0 && [0, 4, 5, 11].includes(getSafe(map, x, y, z))) y--;
        gy = Math.max(gy, y);
      }
    for (let z = 61; z <= 67; z++)
      for (let x = 1; x <= 7; x++) {
        for (let y = 1; y < gy; y++) if (getSafe(map, x, y, z) === 0) setVoxel(map, x, y, z, 2);
        setVoxel(map, x, gy, z, 13);
        for (let y = gy + 1; y <= gy + 7; y++) setVoxel(map, x, y, z, 0);
      }
    fillBox(map, 1, gy + 1, 62, 1, gy + 4, 66, 17);
    fillBox(map, 1, gy + 1, 63, 1, gy + 3, 65, 0);
    map.portals.push({
      id: "to_coral_coast",
      from: "sunveil",
      to: "coral_coast",
      position: { x: 2.5, y: gy + 1, z: 64.5 },
      radius: 2.2,
      spawnOnArrival: { x: 88.5, y: 4, z: 70.5 },
      label: "Coral Coast",
    });
  }

  map.spawn = { x: 40, y: highestSolidY(map, 40, 60) + 1.1, z: 60 };
  return map;
}

function getSafe(map: MapDef, x: number, y: number, z: number): number {
  if (x < 0 || y < 0 || z < 0 || x >= map.size.x || y >= map.size.y || z >= map.size.z) return 1;
  return map.voxels[y * map.size.x * map.size.z + z * map.size.x + x];
}

function mobStats(type: string, level: number) {
  switch (type) {
    case "cube_slime":
      return { hp: 40 + level * 12, atk: 4 + level, def: 1, xp: 12 + level * 4, shards: 3 + level };
    case "meadow_sprout":
      return { hp: 55 + level * 14, atk: 6 + level, def: 2, xp: 18 + level * 5, shards: 5 + level };
    case "prism_mite":
      return { hp: 70 + level * 16, atk: 8 + level * 1.2, def: 3, xp: 25 + level * 6, shards: 8 + level };
    case "sunveil_brute":
      return { hp: 280 + level * 20, atk: 14 + level, def: 6, xp: 120 + level * 10, shards: 40 };
    default:
      return { hp: 50, atk: 5, def: 1, xp: 10, shards: 2 };
  }
}
