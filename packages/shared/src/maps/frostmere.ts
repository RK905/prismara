import { fillBox, setVoxel, type MapDef } from "./builder.js";
import { plantRaceFlag, rallyMarshal } from "./racetrack.js";
import { fieldSpawns, gate, genField, groundTop, levelPad, noise2, roadZ, scatterTrees, type FieldPalette } from "./fieldgen.js";

const PAL: FieldPalette = { top: 20, under: 3, deep: 3, path: 10, trunk: 4, leaves: 25 };
const SKIP = [4, 25, 11];

/** Frostmere Reach: a snowfield around a frozen lake, for levels 14–20. */
export function buildFrostmere(): MapDef {
  const map = genField("frostmere", "Frostmere Reach", 19, PAL, 2.8);

  // Frozen lake in the middle: flat ice with a ring of shore
  const lakeY = 2;
  for (let z = 26; z <= 50; z++)
    for (let x = 18; x <= 62; x++) {
      const d = Math.hypot((x - 40) / 22, (z - 38) / 12);
      if (d > 1) continue;
      for (let y = lakeY + 1; y < 14; y++) setVoxel(map, x, y, z, 0);
      setVoxel(map, x, lakeY, z, d > 0.86 ? PAL.top : 21);
      setVoxel(map, x, lakeY - 1, z, 3);
    }

  // Ice spires
  for (let i = 0; i < 16; i++) {
    const x = 8 + Math.floor(noise2(i, 41, 19) * 64);
    const z = 8 + Math.floor(noise2(i, 42, 19) * 64);
    if (Math.abs(x - 40) < 5 && z > 50) continue;
    const y = groundTop(map, x, z, SKIP) + 1;
    const tall = 2 + Math.floor(noise2(i, 43, 19) * 5);
    fillBox(map, x, y, z, x, y + tall, z, 21);
    setVoxel(map, x, y + tall + 1, z, 7);
    setVoxel(map, x + 1, y, z, 21);
  }

  const clear = (x: number, z: number) => (Math.abs(x - 40) < 4 && z > 48) || Math.hypot((x - 40) / 23, (z - 38) / 13) < 1;
  scatterTrees(map, 46, 19, PAL, clear);

  // Road from the south gate down to the lake shore
  roadZ(map, 40, 51, 74, PAL, SKIP);
  const southY = levelPad(map, 40, 74, 3, PAL.path, PAL.under, SKIP) + 1;
  gate(map, 40, 77, "z", southY);

  // A lonely shrine on the north shore, something to walk toward
  const sy = levelPad(map, 40, 16, 3, 10, PAL.under, SKIP) + 1;
  fillBox(map, 39, sy, 15, 41, sy, 17, 21);
  setVoxel(map, 40, sy + 1, 16, 17);
  setVoxel(map, 40, sy + 2, 16, 7);

  map.portals = [
    { id: "to_emberfall", from: "frostmere", to: "emberfall", position: { x: 40.5, y: southY, z: 75 }, radius: 2.5, spawnOnArrival: { x: 40, y: 3, z: 8 }, label: "Emberfall Ridge" },
    // the shrine on the north shore is the way down into the raid
    { id: "to_cathedral", from: "frostmere", to: "glass_cathedral", position: { x: 40.5, y: sy, z: 19.5 }, radius: 2, spawnOnArrival: { x: 24, y: 2, z: 8 }, label: "Glass Cathedral" },
  ];

  map.spawns = fieldSpawns(
    map,
    [
      { type: "frost_hare", x: 28, z: 64, level: 14 },
      { type: "frost_hare", x: 52, z: 62, level: 14 },
      { type: "frost_hare", x: 18, z: 56, level: 15 },
      { type: "frost_hare", x: 62, z: 56, level: 15 },
      { type: "ice_shardling", x: 30, z: 40, level: 16 },
      { type: "ice_shardling", x: 50, z: 36, level: 16 },
      { type: "ice_shardling", x: 12, z: 38, level: 17 },
      { type: "ice_shardling", x: 68, z: 40, level: 17 },
      { type: "snow_stalker", x: 26, z: 20, level: 18 },
      { type: "snow_stalker", x: 54, z: 20, level: 18 },
      { type: "snow_stalker", x: 14, z: 12, level: 19 },
      { type: "snow_stalker", x: 66, z: 12, level: 19 },
      { type: "frost_colossus", x: 40, z: 10, level: 20, elite: true },
    ],
    SKIP
  );

  const veins: [string, number, number][] = [
    ["iron_vein", 33, 62],
    ["iron_vein", 48, 58],
    ["prism_vein", 22, 46],
    ["prism_vein", 58, 44],
    ["prism_vein", 36, 28],
    ["prism_vein", 48, 18],
  ];
  map.nodes = veins.map(([type, x, z], i) => ({ id: `node_${i}`, type, position: { x: x + 0.5, y: groundTop(map, x, z, SKIP) + 1, z: z + 0.5 } }));

  // the Rally Marshal has a paved corner of their own east of the south gate: far enough from the
  // gate that its prompt never reaches the marshal's, and out of reach of the nearest monsters
  fillBox(map, 43, southY - 1, 76, 51, southY - 1, 79, PAL.path);
  fillBox(map, 43, southY, 76, 51, southY + 6, 79, 0);
  map.npcs.push(rallyMarshal("Marshal Halvar", 47.5, southY, 77.5, "Glacier Dash"));
  plantRaceFlag(map, 46, southY, 79);

  map.spawn = { x: 40.5, y: groundTop(map, 40, 68, SKIP) + 1.1, z: 68.5 };
  return map;
}
