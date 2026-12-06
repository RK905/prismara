import { createEmptyMap, fillBox, setVoxel, type MapDef } from "./builder.js";

export function buildHollowPrism(): MapDef {
  const map = createEmptyMap(
    "hollow_prism",
    "Hollow Prism",
    40,
    24,
    48,
    { x: 8, y: 2, z: 8 },
    false
  );

  // Floor
  fillBox(map, 0, 0, 0, 39, 0, 47, 16);
  fillBox(map, 1, 1, 1, 38, 1, 46, 10);

  // Entrance corridor
  fillBox(map, 5, 2, 2, 11, 6, 18, 16);
  fillBox(map, 6, 2, 3, 10, 6, 17, 0); // open to the sky so the camera can see in
  fillBox(map, 6, 1, 3, 10, 1, 17, 13);

  // Trash room
  fillBox(map, 4, 2, 18, 20, 8, 30, 16);
  fillBox(map, 5, 2, 19, 19, 8, 29, 0);
  fillBox(map, 5, 1, 19, 19, 1, 29, 3);

  // Pillars
  for (const [px, pz] of [
    [7, 22],
    [16, 22],
    [7, 27],
    [16, 27],
  ] as const) {
    fillBox(map, px, 2, pz, px + 1, 6, pz + 1, 7);
  }

  // Bridge to boss
  fillBox(map, 10, 1, 30, 14, 1, 36, 17);
  fillBox(map, 9, 2, 30, 15, 5, 36, 0);

  // Boss arena
  fillBox(map, 6, 2, 36, 30, 10, 46, 16);
  fillBox(map, 7, 2, 37, 29, 10, 45, 0);
  // Doorways: corridor -> trash room, bridge -> boss arena
  fillBox(map, 7, 2, 18, 9, 4, 18, 0);
  fillBox(map, 11, 2, 36, 13, 4, 36, 0);
  fillBox(map, 10, 1, 36, 14, 1, 36, 17);
  fillBox(map, 7, 1, 37, 29, 1, 45, 7);
  // Center altar
  fillBox(map, 17, 2, 40, 20, 3, 43, 15);
  setVoxel(map, 18, 4, 41, 17);
  setVoxel(map, 19, 4, 42, 17);

  // Crystal walls decoration
  for (let x = 8; x < 28; x += 3) {
    setVoxel(map, x, 2, 37, 17);
    setVoxel(map, x, 2, 45, 17);
  }

  map.portals = [
    {
      id: "exit_dungeon",
      from: "hollow_prism",
      to: "solhaven",
      position: { x: 8, y: 2, z: 3 },
      radius: 2,
      spawnOnArrival: { x: 50, y: 2, z: 32 },
      label: "Solhaven",
    },
  ];
  fillBox(map, 7, 2, 2, 9, 4, 2, 17);

  map.spawns = [
    {
      id: "trash_1",
      type: "prism_mite",
      position: { x: 11, y: 2, z: 22 },
      wander: 3,
      respawnMs: 999999,
      level: 6,
      hp: 90,
      atk: 10,
      def: 3,
      xp: 40,
      shards: 12,
    },
    {
      id: "trash_2",
      type: "prism_mite",
      position: { x: 14, y: 2, z: 24 },
      wander: 3,
      respawnMs: 999999,
      level: 6,
      hp: 90,
      atk: 10,
      def: 3,
      xp: 40,
      shards: 12,
    },
    {
      id: "trash_3",
      type: "cube_slime",
      position: { x: 12, y: 2, z: 27 },
      wander: 3,
      respawnMs: 999999,
      level: 5,
      hp: 70,
      atk: 8,
      def: 2,
      xp: 30,
      shards: 8,
    },
    {
      id: "boss_warden",
      type: "hollow_warden",
      position: { x: 18.5, y: 2, z: 38.5 },
      wander: 2,
      respawnMs: 999999,
      level: 10,
      hp: 1200,
      atk: 22,
      def: 8,
      xp: 400,
      shards: 150,
      isBoss: true,
    },
  ];

  map.npcs = [];
  map.spawn = { x: 8, y: 2.1, z: 6 };
  return map;
}
