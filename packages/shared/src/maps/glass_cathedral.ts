import { createEmptyMap, fillBox, setVoxel, type MapDef, type MobSpawnDef } from "./builder.js";
import { mobStats } from "./mobs.js";
import { RAID_BOSS, RAID_LAYOUT } from "../raid/defs.js";

/**
 * Glass Cathedral: the raid under Frostmere's north shore. An antechamber where the ten gather,
 * a nave of trash that stays dead, and the sanctum where the Seraph waits. Both gates start sealed;
 * the room opens them.
 */
export function buildGlassCathedral(): MapDef {
  const map = createEmptyMap("glass_cathedral", "Glass Cathedral", 48, 26, 78, { x: 24, y: 2, z: 8 }, false);
  const WALL = 16;
  const ICE = 21;
  const WHITE = 20;
  const CRYSTAL = 7;
  const GLOW = 17;

  fillBox(map, 0, 0, 0, 47, 0, 77, WALL);
  fillBox(map, 1, 1, 1, 46, 1, 76, WALL);

  const room = (x0: number, z0: number, x1: number, z1: number, h: number, floor: number) => {
    fillBox(map, x0, 2, z0, x1, h, z1, WALL);
    fillBox(map, x0 + 1, 2, z0 + 1, x1 - 1, h, z1 - 1, 0);
    fillBox(map, x0 + 1, 1, z0 + 1, x1 - 1, 1, z1 - 1, floor);
  };

  room(15, 2, 33, 16, 6, WHITE); // antechamber
  room(8, 16, 40, 44, 9, ICE); // nave
  room(6, 44, 42, 74, 11, WHITE); // sanctum

  // stained-glass bands: crystal and glow set into the top of every wall
  const band = (x0: number, z0: number, x1: number, z1: number, y: number) => {
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++) {
        if (x !== x0 && x !== x1 && z !== z0 && z !== z1) continue;
        const k = (x + z) % 4;
        setVoxel(map, x, y, z, k === 0 ? GLOW : k === 2 ? CRYSTAL : WALL);
        setVoxel(map, x, y - 1, z, k === 1 || k === 3 ? CRYSTAL : WALL);
      }
  };
  band(15, 2, 33, 16, 6);
  band(8, 16, 40, 44, 9);
  band(6, 44, 42, 74, 11);

  // the two gates: a doorway each, filled with crystal until the room opens it
  for (const g of [RAID_LAYOUT.gateA, RAID_LAYOUT.gateB]) {
    fillBox(map, g.x0, g.y0, g.z, g.x1, g.y1, g.z, RAID_LAYOUT.gateBlock);
    fillBox(map, g.x0, 1, g.z, g.x1, 1, g.z, CRYSTAL);
    fillBox(map, g.x0 - 1, 2, g.z, g.x0 - 1, g.y1 + 1, g.z, GLOW);
    fillBox(map, g.x1 + 1, 2, g.z, g.x1 + 1, g.y1 + 1, g.z, GLOW);
    fillBox(map, g.x0 - 1, g.y1 + 1, g.z, g.x1 + 1, g.y1 + 1, g.z, GLOW);
  }

  // Antechamber: a white carpet, two lamps of glow
  fillBox(map, 23, 1, 3, 25, 1, 15, ICE);
  for (const x of [18, 30]) {
    fillBox(map, x, 2, 9, x, 3, 9, WALL);
    setVoxel(map, x, 4, 9, GLOW);
  }

  // Nave: a centre aisle between two rows of crystal pillars
  fillBox(map, 22, 1, 17, 26, 1, 43, WHITE);
  for (const pz of [21, 28, 35, 41]) {
    for (const px of [15, 32]) {
      fillBox(map, px, 2, pz, px + 1, 6, pz + 1, CRYSTAL);
      fillBox(map, px, 7, pz, px + 1, 7, pz + 1, GLOW);
    }
  }

  // Sanctum: a ring of ice around the altar, four lit circles for Requiem, a glass altar at the back
  for (let x = 7; x <= 41; x++)
    for (let z = 45; z <= 73; z++) {
      const d = Math.hypot(x + 0.5 - RAID_LAYOUT.boss.x, z + 0.5 - RAID_LAYOUT.boss.z);
      if (d > 8.5 && d < 10) setVoxel(map, x, 1, z, ICE);
      if (d < 2.5) setVoxel(map, x, 1, z, CRYSTAL);
      for (const s of RAID_LAYOUT.safeSpots) {
        const ds = Math.hypot(x + 0.5 - s.x, z + 0.5 - s.z);
        if (ds < 4.6) setVoxel(map, x, 1, z, ds > 3.5 ? GLOW : ds < 1.2 ? CRYSTAL : ICE);
      }
    }
  fillBox(map, 20, 2, 71, 28, 2, 73, WHITE);
  fillBox(map, 22, 3, 72, 26, 3, 73, CRYSTAL);
  fillBox(map, 24, 4, 73, 24, 8, 73, GLOW);
  fillBox(map, 22, 6, 73, 26, 6, 73, GLOW);
  for (const x of [9, 39])
    for (const z of [47, 60, 72]) {
      fillBox(map, x, 2, z, x, 5, z, CRYSTAL);
      setVoxel(map, x, 6, z, GLOW);
    }

  map.portals = [
    { id: "exit_cathedral", from: "glass_cathedral", to: "frostmere", position: { x: 24.5, y: 2, z: 4 }, radius: 2, spawnOnArrival: { x: 40, y: 3, z: 20 }, label: "Frostmere Reach" },
  ];
  fillBox(map, 23, 2, 2, 25, 4, 2, GLOW);

  const trash = (id: string, type: string, x: number, z: number, level: number, isElite = false): MobSpawnDef => ({
    id,
    type,
    position: { x, y: 2, z },
    wander: 2,
    respawnMs: 999999,
    level,
    isElite,
    ...mobStats(type, level),
  });

  map.spawns = [
    trash("nave_1", "glass_acolyte", 19, 23, 19),
    trash("nave_2", "glass_acolyte", 29, 23, 19),
    trash("nave_3", "glass_acolyte", 20, 31, 19),
    trash("nave_4", "glass_acolyte", 28, 31, 19),
    trash("nave_5", "prism_sentinel", 21, 39, 20, true),
    trash("nave_6", "prism_sentinel", 27, 39, 20, true),
    {
      id: "boss_seraph",
      type: RAID_BOSS,
      position: { ...RAID_LAYOUT.boss },
      wander: 1,
      respawnMs: 999999,
      level: 20,
      // about four minutes for ten players in Frostmere gear
      hp: 420000,
      atk: 300,
      def: 22,
      xp: 4000,
      shards: 1500,
      isBoss: true,
    },
  ];

  map.npcs = [];
  map.spawn = { x: 24.5, y: 2.1, z: 8.5 };
  return map;
}
