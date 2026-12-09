import { highestSolidY, getVoxel, type MapDef } from "./builder.js";
import { mobStats } from "./mobs.js";
import { SOLHAVEN_SPOTS } from "./solhaven.js";

/** Nan Holly's id, so an open town can send her home when the Yule window closes. */
export const YULE_NPC_ID = "nan_holly";

/** Blocks a mob should never be stood on: air, tree trunks, leaves, flowers. */
const NOT_GROUND = [0, 4, 5, 11];

/**
 * The Christmas mobs in Sunveil Meadows. Runs on a room's own copy of the map and only adds:
 * the meadow's own mobs stay where they are, since other quests need them.
 */
export function addYuleMobs(map: MapDef) {
  const points: { type: string; x: number; z: number; level: number; elite?: boolean }[] = [
    // Jolly Slimes play along the south road, where new players arrive
    { type: "jolly_slime", x: 30, z: 64, level: 2 },
    { type: "jolly_slime", x: 47, z: 66, level: 2 },
    { type: "jolly_slime", x: 50, z: 58, level: 3 },
    { type: "jolly_slime", x: 29, z: 48, level: 3 },
    { type: "jolly_slime", x: 60, z: 52, level: 4 },
    // Gingerbrutes stomp about the east and west fields
    { type: "gingerbrute", x: 17, z: 40, level: 4 },
    { type: "gingerbrute", x: 60, z: 38, level: 5 },
    { type: "gingerbrute", x: 25, z: 26, level: 5 },
    { type: "gingerbrute", x: 56, z: 30, level: 6 },
    // Tinsel Mites glitter round the crystal outcrop with the Prism Mites
    { type: "tinsel_mite", x: 47, z: 44, level: 6 },
    { type: "tinsel_mite", x: 33, z: 37, level: 6 },
    { type: "tinsel_mite", x: 46, z: 34, level: 7 },
    { type: "tinsel_mite", x: 33, z: 45, level: 7 },
    // the Coalheart lurks in the far north-west corner, out of the way of the road
    { type: "coalheart", x: 16, z: 14, level: 8, elite: true },
  ];
  points.forEach((s, i) => {
    let gy = highestSolidY(map, s.x, s.z);
    while (gy > 0 && NOT_GROUND.includes(getVoxel(map, s.x, gy, s.z))) gy--;
    map.spawns.push({
      id: `yule_${i}`,
      type: s.type,
      position: { x: s.x + 0.5, y: gy + 1, z: s.z + 0.5 },
      wander: s.elite ? 4 : 6,
      respawnMs: s.elite ? 120_000 : 20_000,
      level: s.level,
      ...mobStats(s.type, s.level),
      isElite: s.elite,
    });
  });
}

/**
 * Nan Holly, on the open ground between the Christmas tree and the plaza, with the presents at
 * her back. Kept well clear of the Guild Hall door, whose portal would otherwise win the E key.
 */
export function addNanHolly(map: MapDef) {
  map.npcs.push({
    id: YULE_NPC_ID,
    name: "Nan Holly",
    role: "yule",
    position: { x: SOLHAVEN_SPOTS.nanHolly.x, y: 2, z: SOLHAVEN_SPOTS.nanHolly.z },
    dialogue: [
      "Merry Yule, dear! Mind the tree, I've only just got the star to stay put.",
      "Somebody's been making off with the town's presents. I'd go myself, but my knees aren't what they were.",
    ],
  });
}
