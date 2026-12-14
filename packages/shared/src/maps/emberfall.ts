import { fillBox, setVoxel, type MapDef } from "./builder.js";
import { plantRaceFlag, rallyMarshal } from "./racetrack.js";
import { fieldSpawns, gate, genField, groundTop, levelPad, noise2, roadZ, scatterTrees, type FieldPalette } from "./fieldgen.js";

const PAL: FieldPalette = { top: 26, under: 22, deep: 22, path: 10, trunk: 4, leaves: 24 };
const SKIP = [4, 24, 11];

/** Emberfall Ridge: an ash-covered volcanic field north of the meadows, for levels 8–14. */
export function buildEmberfall(): MapDef {
  const map = genField("emberfall", "Emberfall Ridge", 7, PAL, 3);

  // Magma seams: glowing veins set flush into the ground (hot to look at, safe to cross).
  for (let i = 0; i < 26; i++) {
    let x = 6 + Math.floor(noise2(i, 21, 7) * 68);
    let z = 6 + Math.floor(noise2(i, 22, 7) * 68);
    const len = 4 + Math.floor(noise2(i, 23, 7) * 6);
    for (let k = 0; k < len; k++) {
      setVoxel(map, x, groundTop(map, x, z, SKIP), z, 23);
      if (noise2(i, k, 9) > 0.5) x += noise2(k, i, 3) > 0.5 ? 1 : -1;
      else z += noise2(k, i, 4) > 0.5 ? 1 : -1;
      x = Math.max(2, Math.min(77, x));
      z = Math.max(2, Math.min(77, z));
    }
  }

  // Basalt spires
  for (let i = 0; i < 14; i++) {
    const x = 8 + Math.floor(noise2(i, 31, 7) * 64);
    const z = 8 + Math.floor(noise2(i, 32, 7) * 64);
    if (Math.abs(x - 40) < 5) continue;
    const y = groundTop(map, x, z, SKIP) + 1;
    const tall = 3 + Math.floor(noise2(i, 33, 7) * 5);
    fillBox(map, x, y, z, x + 1, y + tall, z + 1, 22);
    setVoxel(map, x, y + tall + 1, z, 23);
  }

  const clear = (x: number, z: number) => Math.abs(x - 40) < 4 || (x > 60 && Math.abs(z - 40) < 8);
  scatterTrees(map, 34, 7, PAL, clear);

  // Roads: south gate → north gate, and a spur east to the vault
  roadZ(map, 40, 6, 74, PAL, SKIP);
  const southY = levelPad(map, 40, 74, 3, PAL.path, PAL.under, SKIP) + 1;
  const northY = levelPad(map, 40, 5, 3, PAL.path, PAL.under, SKIP) + 1;

  // The Cinder Vault entrance: a ruined forge on the east side
  const forgeY = levelPad(map, 70, 40, 6, 10, PAL.under, SKIP) + 1;
  for (let x = 42; x <= 64; x++) {
    const y = groundTop(map, x, 40, SKIP);
    for (const z of [39, 40, 41]) {
      setVoxel(map, x, y, z, PAL.path);
      for (let yy = y + 1; yy <= y + 7; yy++) setVoxel(map, x, yy, z, 0);
    }
  }
  fillBox(map, 74, forgeY, 35, 76, forgeY + 6, 45, 16);
  fillBox(map, 66, forgeY, 34, 76, forgeY + 4, 34, 16);
  fillBox(map, 66, forgeY, 46, 76, forgeY + 4, 46, 16);
  fillBox(map, 66, forgeY + 3, 34, 67, forgeY + 5, 34, 23);
  fillBox(map, 66, forgeY + 3, 46, 67, forgeY + 5, 46, 23);
  gate(map, 74, 40, "x", forgeY);

  gate(map, 40, 77, "z", southY);
  gate(map, 40, 2, "z", northY);

  map.portals = [
    { id: "to_sunveil", from: "emberfall", to: "sunveil", position: { x: 40.5, y: southY, z: 75 }, radius: 2.5, spawnOnArrival: { x: 40, y: 3, z: 8 }, label: "Sunveil Meadows" },
    { id: "to_frostmere", from: "emberfall", to: "frostmere", position: { x: 40.5, y: northY, z: 4.5 }, radius: 2.5, spawnOnArrival: { x: 40, y: 3, z: 70 }, label: "Frostmere Reach" },
    { id: "to_cinder_vault", from: "emberfall", to: "cinder_vault", position: { x: 72.5, y: forgeY, z: 40.5 }, radius: 2.2, spawnOnArrival: { x: 22, y: 2, z: 6 }, label: "Cinder Vault" },
  ];

  map.spawns = fieldSpawns(
    map,
    [
      { type: "ember_wisp", x: 30, z: 62, level: 8 },
      { type: "ember_wisp", x: 50, z: 60, level: 8 },
      { type: "ember_wisp", x: 22, z: 52, level: 9 },
      { type: "ember_wisp", x: 56, z: 50, level: 9 },
      { type: "ash_crawler", x: 28, z: 42, level: 10 },
      { type: "ash_crawler", x: 52, z: 36, level: 10 },
      { type: "ash_crawler", x: 18, z: 34, level: 11 },
      { type: "ash_crawler", x: 60, z: 26, level: 11 },
      { type: "magma_golem", x: 30, z: 24, level: 12 },
      { type: "magma_golem", x: 50, z: 18, level: 12 },
      { type: "magma_golem", x: 22, z: 14, level: 13 },
      { type: "magma_golem", x: 60, z: 12, level: 13 },
      { type: "cinder_drake", x: 14, z: 22, level: 14, elite: true },
    ],
    SKIP
  );

  const veins: [string, number, number][] = [
    ["iron_vein", 34, 58],
    ["iron_vein", 47, 54],
    ["iron_vein", 24, 46],
    ["iron_vein", 58, 42],
    ["iron_vein", 38, 30],
    ["prism_vein", 26, 20],
    ["prism_vein", 56, 16],
    ["copper_vein", 44, 66],
  ];
  map.nodes = veins.map(([type, x, z], i) => ({ id: `node_${i}`, type, position: { x: x + 0.5, y: groundTop(map, x, z, SKIP) + 1, z: z + 0.5 } }));

  // the Rally Marshal has a paved corner of their own east of the south gate: far enough from the
  // gate that its prompt never reaches the marshal's, and out of reach of the nearest monsters
  fillBox(map, 43, southY - 1, 76, 51, southY - 1, 79, PAL.path);
  fillBox(map, 43, southY, 76, 51, southY + 6, 79, 0);
  map.npcs.push(rallyMarshal("Marshal Cyndra", 47.5, southY, 77.5, "Cinder Run"));
  plantRaceFlag(map, 46, southY, 79);

  map.spawn = { x: 40.5, y: groundTop(map, 40, 68, SKIP) + 1.1, z: 68.5 };
  return map;
}
