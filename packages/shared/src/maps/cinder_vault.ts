import { createEmptyMap, fillBox, setVoxel, type MapDef, type MobSpawnDef } from "./builder.js";
import { mobStats } from "./mobs.js";

/**
 * Cinder Vault: the second dungeon, a buried forge under Emberfall Ridge. Built for a party of four
 * around level 12–14. Three rooms of forge-hardened monsters, each sealed until it is cleared, then
 * the Forge Tyrant, who calls in help as it weakens and grows reckless near the end.
 *
 *   entrance → Slag Gate → Furnace Hall → Bellows Gallery (Cinder Drake) → Tyrant's Forge
 */

const WALL = 22; // basalt
const MAGMA = 23;
const DARK = 16;
const COBBLE = 10;
const ASH = 26;
const GOLD = 15;

/** Vault monsters are forge-hardened: tougher and harder-hitting than their kin on the ridge outside. */
const VAULT_HP = 2.5;
const VAULT_ATK = 1.25;
const VAULT_REWARD = 2;

function vaultMob(id: string, type: string, x: number, z: number, level: number, wander = 2): MobSpawnDef {
  const base = mobStats(type, level);
  return {
    id,
    type,
    position: { x, y: 2, z },
    wander,
    respawnMs: 999999,
    level,
    hp: Math.round(base.hp * VAULT_HP),
    atk: Math.round(base.atk * VAULT_ATK),
    def: base.def + 2,
    xp: Math.round(base.xp * VAULT_REWARD),
    shards: Math.round(base.shards * VAULT_REWARD),
    isElite: true,
  };
}

export function buildCinderVault(): MapDef {
  const map = createEmptyMap("cinder_vault", "Cinder Vault", 60, 24, 132, { x: 30, y: 2, z: 6 }, false);

  fillBox(map, 0, 0, 0, 59, 0, 131, WALL);
  fillBox(map, 1, 1, 1, 58, 1, 130, WALL);

  // room(x0,z0,x1,z1): walls with an open top so the camera can see in, floor in `floor`
  const room = (x0: number, z0: number, x1: number, z1: number, h: number, floor: number) => {
    fillBox(map, x0, 2, z0, x1, h, z1, WALL);
    fillBox(map, x0 + 1, 2, z0 + 1, x1 - 1, h, z1 - 1, 0);
    fillBox(map, x0 + 1, 1, z0 + 1, x1 - 1, 1, z1 - 1, floor);
  };
  // a doorway through the wall at z, from x0 to x1
  const door = (x0: number, x1: number, z: number) => {
    fillBox(map, x0, 2, z, x1, 4, z, 0);
    fillBox(map, x0, 1, z, x1, 1, z, COBBLE);
  };
  const pillar = (x: number, z: number, h: number) => {
    fillBox(map, x, 2, z, x + 1, h, z + 1, DARK);
    setVoxel(map, x, h + 1, z, MAGMA);
  };
  const brazier = (x: number, z: number) => {
    fillBox(map, x, 2, z, x, 3, z, DARK);
    setVoxel(map, x, 4, z, MAGMA);
  };

  /* ------------------------------------------------------------- entrance */
  room(25, 2, 35, 14, 6, COBBLE);
  brazier(27, 10);
  brazier(33, 10);

  /* ------------------------------------------------------- 1. Slag Gate */
  // a wide ash floor scattered with slag heaps and two cooling pools
  room(14, 14, 46, 36, 8, ASH);
  door(28, 32, 14);
  fillBox(map, 17, 2, 18, 19, 3, 19, DARK);
  fillBox(map, 41, 2, 30, 43, 3, 32, DARK);
  fillBox(map, 40, 2, 17, 41, 2, 18, DARK);
  fillBox(map, 18, 1, 28, 21, 1, 32, MAGMA);
  fillBox(map, 38, 1, 20, 42, 1, 23, MAGMA);
  pillar(23, 24, 5);
  pillar(36, 26, 5);

  /* ------------------------------------------------------- corridor A */
  room(26, 36, 34, 44, 6, COBBLE);
  door(28, 32, 36);
  fillBox(map, 27, 1, 37, 27, 1, 43, MAGMA);
  fillBox(map, 33, 1, 37, 33, 1, 43, MAGMA);

  /* ---------------------------------------------------- 2. Furnace Hall */
  // the biggest room: two rows of furnace pillars, magma channels along both walls, exit to the east
  room(6, 44, 54, 70, 9, DARK);
  door(28, 32, 44);
  for (const x of [13, 23, 36, 46]) {
    pillar(x, 50, 7);
    pillar(x, 62, 7);
  }
  fillBox(map, 7, 1, 45, 8, 1, 69, MAGMA);
  fillBox(map, 52, 1, 45, 53, 1, 69, MAGMA);
  // a furnace mouth on the west wall
  fillBox(map, 9, 2, 54, 10, 5, 59, WALL);
  fillBox(map, 10, 2, 55, 10, 3, 58, MAGMA);

  /* ------------------------------------------------------- corridor B */
  room(42, 70, 50, 80, 6, COBBLE);
  door(44, 48, 70);
  fillBox(map, 43, 1, 71, 43, 1, 79, MAGMA);
  fillBox(map, 49, 1, 71, 49, 1, 79, MAGMA);

  /* ------------------------------------------------- 3. Bellows Gallery */
  // great bellows (cloth on wood frames) along the north wall, and the drake that tends them
  room(10, 80, 50, 100, 9, COBBLE);
  door(44, 48, 80);
  // two on each side, clear of the exit to the forge in the middle
  for (const x of [14, 20, 35, 41]) {
    fillBox(map, x, 2, 95, x + 4, 4, 98, 19);
    fillBox(map, x, 5, 95, x + 4, 5, 98, 4);
    fillBox(map, x + 2, 2, 94, x + 2, 2, 94, DARK);
  }
  fillBox(map, 11, 1, 81, 12, 1, 99, MAGMA);
  pillar(20, 86, 6);
  pillar(38, 90, 6);

  /* ------------------------------------------------------- corridor C */
  room(26, 100, 34, 108, 6, COBBLE);
  door(28, 32, 100);
  fillBox(map, 27, 1, 101, 27, 1, 107, MAGMA);
  fillBox(map, 33, 1, 101, 33, 1, 107, MAGMA);

  /* ---------------------------------------------------- Tyrant's Forge */
  room(4, 108, 56, 130, 10, DARK);
  door(28, 32, 108);
  // magma moat at both ends, the walkway in, the anvil dais
  fillBox(map, 5, 1, 109, 55, 1, 110, MAGMA);
  fillBox(map, 5, 1, 128, 55, 1, 129, MAGMA);
  fillBox(map, 28, 1, 109, 32, 1, 110, DARK);
  fillBox(map, 27, 2, 122, 33, 2, 125, DARK);
  fillBox(map, 29, 3, 123, 31, 3, 124, GOLD);
  for (const [bx, bz] of [
    [9, 113],
    [51, 113],
    [9, 125],
    [51, 125],
    [18, 119],
    [42, 119],
  ] as const) {
    brazier(bx, bz);
  }

  map.portals = [
    { id: "exit_vault", from: "cinder_vault", to: "emberfall", position: { x: 30.5, y: 2, z: 4 }, radius: 2, spawnOnArrival: { x: 70, y: 3, z: 40 }, label: "Emberfall Ridge" },
  ];
  fillBox(map, 29, 2, 2, 31, 4, 2, 17);

  /* ---------------------------------------------------------- monsters */
  const slagGate = [
    vaultMob("vault_1", "ash_crawler", 22, 20, 12),
    vaultMob("vault_2", "ash_crawler", 36, 19, 12),
    vaultMob("vault_3", "ember_wisp", 26, 29, 12),
    vaultMob("vault_4", "ember_wisp", 34, 31, 12),
    vaultMob("vault_5", "magma_golem", 30, 25, 13),
    vaultMob("vault_6", "ash_crawler", 30, 33, 12),
  ];
  // two packs, so a careful party can take them one side at a time
  const furnaceHall = [
    vaultMob("vault_7", "magma_golem", 18, 56, 13),
    vaultMob("vault_8", "ash_crawler", 16, 60, 13),
    vaultMob("vault_9", "ember_wisp", 20, 53, 13),
    vaultMob("vault_10", "magma_golem", 42, 57, 13),
    vaultMob("vault_11", "ash_crawler", 44, 61, 13),
    vaultMob("vault_12", "ember_wisp", 40, 53, 13),
    vaultMob("vault_13", "ash_crawler", 30, 66, 13),
  ];
  const bellows = [
    vaultMob("vault_14", "ember_wisp", 40, 85, 14),
    vaultMob("vault_15", "ash_crawler", 34, 84, 14),
    vaultMob("vault_16", "ember_wisp", 24, 84, 14),
    vaultMob("vault_17", "magma_golem", 16, 88, 14),
    {
      ...vaultMob("vault_drake", "cinder_drake", 28, 91, 14, 1),
      // already a field elite outside: hardened, not tripled
      ...(() => {
        const b = mobStats("cinder_drake", 14);
        return { hp: Math.round(b.hp * 1.8), atk: Math.round(b.atk * 1.1), xp: b.xp * 2, shards: b.shards * 2 };
      })(),
    },
  ];

  const add = (id: string, type: string, x: number, z: number) => ({ ...vaultMob(id, type, x, z, 14, 4), xp: 0, shards: 0 });

  map.spawns = [
    ...slagGate,
    ...furnaceHall,
    ...bellows,
    {
      id: "boss_tyrant",
      type: "forge_tyrant",
      position: { x: 30.5, y: 2, z: 119.5 },
      wander: 2,
      respawnMs: 999999,
      level: 15,
      hp: 18000,
      atk: 46,
      def: 16,
      xp: 3000,
      shards: 900,
      isBoss: true,
      enrageBelowPct: 0.3,
      adds: [
        {
          belowPct: 0.7,
          text: "The Forge Tyrant strikes the anvil: crawlers pour out of the vents!",
          spawns: [add("tyrant_add_1", "ash_crawler", 10, 116), add("tyrant_add_2", "ash_crawler", 50, 116), add("tyrant_add_3", "ember_wisp", 30, 127)],
        },
        {
          belowPct: 0.4,
          text: "The Forge Tyrant roars: the furnace golems wake!",
          spawns: [add("tyrant_add_4", "magma_golem", 10, 124), add("tyrant_add_5", "magma_golem", 50, 124), add("tyrant_add_6", "ember_wisp", 30, 113)],
        },
      ],
    },
  ];

  const ids = (list: MobSpawnDef[]) => list.map((m) => m.id);
  map.seals = [
    { id: "seal_slag", mobs: ids(slagGate), box: { x0: 28, y0: 2, z0: 36, x1: 32, y1: 4, z1: 36 }, text: "The Slag Gate is clear. The seal to the Furnace Hall cracks open." },
    { id: "seal_furnace", mobs: ids(furnaceHall), box: { x0: 44, y0: 2, z0: 70, x1: 48, y1: 4, z1: 70 }, text: "The Furnace Hall falls silent. The way to the Bellows Gallery opens." },
    { id: "seal_bellows", mobs: ids(bellows), box: { x0: 28, y0: 2, z0: 100, x1: 32, y1: 4, z1: 100 }, text: "The drake is down. The Tyrant's Forge lies open." },
  ];
  for (const s of map.seals) fillBox(map, s.box.x0, s.box.y0, s.box.z0, s.box.x1, s.box.y1, s.box.z1, MAGMA);

  map.npcs = [];
  map.spawn = { x: 30.5, y: 2.1, z: 7.5 };
  return map;
}
