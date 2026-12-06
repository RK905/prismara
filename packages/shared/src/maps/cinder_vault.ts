import { createEmptyMap, fillBox, setVoxel, type MapDef, type MobSpawnDef } from "./builder.js";
import { mobStats } from "./mobs.js";

/** Cinder Vault: the second dungeon, a buried forge under Emberfall Ridge. Tuned for a party around level 12–14. */
export function buildCinderVault(): MapDef {
  const map = createEmptyMap("cinder_vault", "Cinder Vault", 44, 24, 58, { x: 22, y: 2, z: 6 }, false);
  const WALL = 22;

  fillBox(map, 0, 0, 0, 43, 0, 57, WALL);
  fillBox(map, 1, 1, 1, 42, 1, 56, WALL);

  // room(x0,z0,x1,z1): walls with an open top so the camera can see in, floor in `floor`
  const room = (x0: number, z0: number, x1: number, z1: number, h: number, floor: number) => {
    fillBox(map, x0, 2, z0, x1, h, z1, WALL);
    fillBox(map, x0 + 1, 2, z0 + 1, x1 - 1, h, z1 - 1, 0);
    fillBox(map, x0 + 1, 1, z0 + 1, x1 - 1, 1, z1 - 1, floor);
  };

  room(18, 2, 26, 14, 6, 10); // entrance corridor
  room(6, 14, 38, 28, 8, 26); // furnace hall
  room(18, 28, 26, 35, 6, 10); // bridge
  room(4, 35, 40, 55, 10, 16); // tyrant's forge

  // doorways
  fillBox(map, 20, 2, 14, 24, 4, 14, 0);
  fillBox(map, 20, 2, 28, 24, 4, 28, 0);
  fillBox(map, 20, 2, 35, 24, 4, 35, 0);
  fillBox(map, 20, 1, 14, 24, 1, 14, 10);
  fillBox(map, 20, 1, 28, 24, 1, 28, 10);
  fillBox(map, 20, 1, 35, 24, 1, 35, 10);

  // Furnace hall: pillars and magma channels along the walls
  for (const [px, pz] of [
    [12, 18],
    [30, 18],
    [12, 24],
    [30, 24],
  ] as const) {
    fillBox(map, px, 2, pz, px + 1, 6, pz + 1, 16);
    setVoxel(map, px, 7, pz, 23);
  }
  fillBox(map, 7, 1, 15, 8, 1, 27, 23);
  fillBox(map, 36, 1, 15, 37, 1, 27, 23);

  // Bridge: magma on both sides of the walkway
  fillBox(map, 19, 1, 29, 19, 1, 34, 23);
  fillBox(map, 25, 1, 29, 25, 1, 34, 23);

  // Tyrant's forge: anvil dais, magma ring, glowing braziers
  fillBox(map, 5, 1, 36, 39, 1, 37, 23);
  fillBox(map, 5, 1, 53, 39, 1, 54, 23);
  fillBox(map, 20, 1, 36, 24, 1, 37, 16);
  fillBox(map, 19, 2, 47, 25, 2, 50, 16);
  fillBox(map, 21, 3, 48, 23, 3, 49, 15);
  for (const [bx, bz] of [
    [8, 40],
    [36, 40],
    [8, 50],
    [36, 50],
  ] as const) {
    fillBox(map, bx, 2, bz, bx, 3, bz, 16);
    setVoxel(map, bx, 4, bz, 23);
  }

  map.portals = [
    { id: "exit_vault", from: "cinder_vault", to: "emberfall", position: { x: 22.5, y: 2, z: 4 }, radius: 2, spawnOnArrival: { x: 70, y: 3, z: 40 }, label: "Emberfall Ridge" },
  ];
  fillBox(map, 21, 2, 2, 23, 4, 2, 17);

  const trash = (id: string, type: string, x: number, z: number, level: number): MobSpawnDef => ({
    id,
    type,
    position: { x, y: 2, z },
    wander: 3,
    respawnMs: 999999,
    level,
    ...mobStats(type, level),
  });

  map.spawns = [
    trash("vault_1", "ash_crawler", 16, 20, 12),
    trash("vault_2", "ash_crawler", 28, 20, 12),
    trash("vault_3", "magma_golem", 22, 22, 13),
    trash("vault_4", "ember_wisp", 18, 25, 12),
    trash("vault_5", "ember_wisp", 27, 25, 12),
    {
      id: "boss_tyrant",
      type: "forge_tyrant",
      position: { x: 22.5, y: 2, z: 43.5 },
      wander: 2,
      respawnMs: 999999,
      level: 14,
      hp: 2600,
      atk: 38,
      def: 14,
      xp: 1200,
      shards: 400,
      isBoss: true,
    },
  ];

  map.npcs = [];
  map.spawn = { x: 22.5, y: 2.1, z: 7.5 };
  return map;
}
