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

export function buildSunveil(): MapDef {
  const map = createEmptyMap("sunveil", "Sunveil Meadows", 80, 28, 80, { x: 40, y: 4, z: 60 }, false);

  // Heightmap terrain
  for (let z = 0; z < 80; z++) {
    for (let x = 0; x < 80; x++) {
      const h =
        2 +
        Math.floor(noise2(x * 0.08, z * 0.08) * 3) +
        Math.floor(noise2(x * 0.2, z * 0.2) * 2);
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
  fillBox(map, 36, 4, 36, 44, 4, 44, 7);
  fillBox(map, 38, 5, 38, 42, 8, 42, 17);
  fillBox(map, 39, 9, 39, 41, 11, 41, 15);

  // Ruined tower
  fillBox(map, 60, 3, 20, 66, 10, 26, 16);
  fillBox(map, 61, 3, 21, 65, 9, 25, 0);
  fillBox(map, 62, 3, 20, 63, 5, 20, 0);

  // Pond
  fillBox(map, 15, 2, 50, 24, 2, 58, 12);
  fillBox(map, 15, 3, 50, 24, 3, 58, 0);

  // Trees scattered
  for (let i = 0; i < 40; i++) {
    const tx = 5 + Math.floor(noise2(i, 1) * 70);
    const tz = 5 + Math.floor(noise2(i, 2) * 65);
    const ty = highestSolidY(map, tx, tz) + 1;
    if (ty < 2 || ty > 8) continue;
    fillBox(map, tx, ty, tz, tx, ty + 3, tz, 4);
    fillBox(map, tx - 1, ty + 3, tz - 1, tx + 1, ty + 5, tz + 1, 5);
  }

  // Flowers
  for (let i = 0; i < 60; i++) {
    const fx = 5 + Math.floor(noise2(i, 9) * 70);
    const fz = 5 + Math.floor(noise2(i, 11) * 70);
    const fy = highestSolidY(map, fx, fz) + 1;
    if (getSafe(map, fx, fy, fz) === 0) setVoxel(map, fx, fy, fz, 11);
  }

  // Path from south spawn toward crystal
  for (let z = 45; z < 75; z++) {
    const y = highestSolidY(map, 40, z);
    setVoxel(map, 39, y, z, 13);
    setVoxel(map, 40, y, z, 13);
    setVoxel(map, 41, y, z, 13);
  }

  map.portals = [
    {
      id: "to_solhaven",
      from: "sunveil",
      to: "solhaven",
      position: { x: 40, y: 3, z: 74 },
      radius: 2.5,
      spawnOnArrival: { x: 32, y: 2, z: 10 },
      label: "Return to Solhaven",
    },
  ];
  fillBox(map, 39, 3, 74, 41, 5, 74, 17);

  const spawnPoints: { type: string; x: number; z: number; level: number; elite?: boolean }[] = [
    { type: "cube_slime", x: 25, z: 55, level: 1 },
    { type: "cube_slime", x: 30, z: 48, level: 1 },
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
    const y = highestSolidY(map, s.x, s.z) + 1;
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
