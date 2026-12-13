import { createEmptyMap, fillBox, fillFloor, setVoxel, type MapDef } from "./builder.js";
import { plantRaceFlag, rallyMarshal } from "./racetrack.js";

const GRASS = 1;
const STONE = 3;
const WOOD = 4;
const LEAVES = 5;
const SAND = 6;
const CRYSTAL = 7;
const ROOF = 8;
const PLANK = 9;
const COBBLE = 10;
const FLOWER = 11;
const WATER = 12;
const PATH = 13;
const BRICK = 14;
const GOLD = 15;
const DARK = 16;
const GLOW = 17;
const HEDGE = 18;
const CLOTH = 19;
const MAGMA = 23;
const CHAIR = 30;
const TABLE = 31;
const LAMP = 32;
const FORGE = 33;

export const SOLHAVEN_SIZE = 96;

/**
 * Where things stand in Solhaven, for the code that dresses the town for a season (festive.ts)
 * and places seasonal NPCs (yule.ts). Move something in the town here and the decorations follow.
 */
export const SOLHAVEN_SPOTS = {
  /** The Christmas tree, in the open middle of the west park. */
  tree: { x: 26, z: 68 },
  /** Nan Holly stands just inside the park gate. */
  nanHolly: { x: 24.5, z: 61.5 },
  /** The Midnight Herald and his lantern, beside the spawn point. */
  herald: { x: 53.5, z: 57.5 },
  heraldLantern: { x: 55, z: 58 },
  /** Candy canes and New Year posts stand along the roads. */
  roadside: [
    [44, 16],
    [52, 24],
    [44, 32],
    [33, 52],
    [21, 44],
    [63, 44],
    [80, 52],
    [44, 64],
    [52, 72],
  ] as [number, number][],
  /** Snowmen on the lawns. */
  snowmen: [
    [36, 22],
    [62, 30],
    [38, 66],
    [86, 60],
    [14, 30],
  ] as [number, number][],
  /** The Guild Hall's front wall: a garland along it, the year in lights above it. */
  guildFront: { x0: 34, x1: 62, z: 80, doorX0: 46, doorX1: 50 },
  /** Bows over the three town gates: [x, y, z]. */
  gateBows: [
    [47, 9, 3],
    [49, 9, 3],
    [5, 8, 48],
    [91, 9, 48],
  ] as [number, number, number][],
};

/**
 * Solhaven: four long roads meet at the Prism Shrine, and each ends at a gate with one job.
 * North to Sunveil, with the bounty board as the last stop out of town; east down Market Street
 * (Borin's stall, Garrik's smithy) to the Hollow Prism gate and Selene's board; west past the
 * cottages and the park to the Homestead; south to the Guild Hall. Everyone arrives on the
 * plaza, where Mira and Sister Vael meet them.
 */
export function buildSolhaven(): MapDef {
  const N = SOLHAVEN_SIZE;
  const map = createEmptyMap("solhaven", "Solhaven", N, 24, N, { x: 48, y: 3, z: 48 }, true);

  fillFloor(map, 0, 2); // dirt
  fillFloor(map, 1, GRASS);

  /** A lamp on a post. */
  const lampPost = (x: number, z: number) => {
    fillBox(map, x, 2, z, x, 4, z, WOOD);
    setVoxel(map, x, 5, z, LAMP);
  };
  /** A round tree: trunk, two layers of leaves and a tuft. */
  const tree = (x: number, z: number) => {
    fillBox(map, x - 1, 5, z - 1, x + 1, 6, z + 1, LEAVES);
    setVoxel(map, x, 7, z, LEAVES);
    setVoxel(map, x - 2, 5, z, LEAVES);
    setVoxel(map, x + 2, 5, z, LEAVES);
    setVoxel(map, x, 5, z - 2, LEAVES);
    setVoxel(map, x, 5, z + 2, LEAVES);
    fillBox(map, x, 2, z, x, 5, z, WOOD);
  };
  /** A closed cottage: brick walls, a plank door and crystal windows on the street side, a stepped red roof. */
  const cottage = (x0: number, z0: number, w: number, d: number, door: "n" | "s" | "e" | "w") => {
    const x1 = x0 + w - 1;
    const z1 = z0 + d - 1;
    fillBox(map, x0, 2, z0, x1, 4, z1, BRICK);
    fillBox(map, x0 + 1, 2, z0 + 1, x1 - 1, 4, z1 - 1, 0);
    for (let i = 0; i < Math.ceil(Math.min(w, d) / 2); i++) fillBox(map, x0 - 1 + i, 5 + i, z0 - 1 + i, x1 + 1 - i, 5 + i, z1 + 1 - i, ROOF);
    const mx = Math.floor((x0 + x1) / 2);
    const mz = Math.floor((z0 + z1) / 2);
    const [dx, dz] = door === "n" ? [mx, z0] : door === "s" ? [mx, z1] : door === "w" ? [x0, mz] : [x1, mz];
    fillBox(map, dx, 2, dz, dx, 3, dz, PLANK);
    if (door === "n" || door === "s") {
      setVoxel(map, dx - 2, 3, dz, CRYSTAL);
      setVoxel(map, dx + 2, 3, dz, CRYSTAL);
    } else {
      setVoxel(map, dx, 3, dz - 2, CRYSTAL);
      setVoxel(map, dx, 3, dz + 2, CRYSTAL);
    }
  };

  /* ---------------------------------------------------------------- roads */
  fillBox(map, 46, 1, 5, 50, 1, 36, PATH); // north avenue to the Sunveil gate
  fillBox(map, 46, 1, 60, 50, 1, 79, PATH); // south avenue to the Guild Hall
  fillBox(map, 7, 1, 46, 36, 1, 50, PATH); // west road to the Homestead gate
  fillBox(map, 60, 1, 46, 89, 1, 50, PATH); // Market Street, east to the Hollow Prism
  fillBox(map, 36, 1, 36, 60, 1, 60, PATH); // plaza
  fillBox(map, 39, 1, 39, 57, 1, 57, COBBLE);

  /* --------------------------------------------------------- Prism Shrine */
  fillBox(map, 46, 2, 46, 49, 2, 49, STONE); // dais
  fillBox(map, 47, 3, 47, 48, 8, 48, GLOW); // the Core
  setVoxel(map, 47, 9, 47, GOLD);
  setVoxel(map, 48, 9, 48, GOLD);
  for (const [px, pz] of [
    [41, 41],
    [54, 41],
    [41, 54],
    [54, 54],
  ] as const) {
    fillBox(map, px, 2, pz, px, 3, pz, STONE);
    setVoxel(map, px, 4, pz, LAMP);
  }
  // Sister Vael's two altar stones, on the west side of the Core
  for (const z of [46, 50]) {
    setVoxel(map, 42, 2, z, STONE);
    setVoxel(map, 42, 3, z, CRYSTAL);
  }
  // benches in the plaza's corners
  for (const [x, z, dz] of [
    [38, 38, 1],
    [57, 38, 1],
    [38, 57, -1],
    [57, 57, -1],
  ] as const) {
    setVoxel(map, x, 2, z, CHAIR);
    setVoxel(map, x, 2, z + dz, CHAIR);
  }

  /* -------------------------------------- north avenue and the Sunveil gate */
  fillBox(map, 43, 2, 3, 44, 6, 4, STONE);
  fillBox(map, 52, 2, 3, 53, 6, 4, STONE);
  fillBox(map, 43, 7, 3, 53, 8, 4, STONE);
  fillBox(map, 45, 2, 3, 51, 6, 3, GLOW);
  setVoxel(map, 43, 9, 4, GOLD);
  setVoxel(map, 53, 9, 4, GOLD);
  fillBox(map, 30, 2, 4, 42, 3, 4, STONE); // town wall either side
  fillBox(map, 54, 2, 4, 66, 3, 4, STONE);
  for (const z of [10, 20, 30]) {
    lampPost(45, z);
    lampPost(51, z);
  }

  // Bounty board, east of the avenue: the last stop before the meadows and the first back
  fillBox(map, 52, 1, 12, 58, 1, 18, COBBLE); // a little yard off the road
  fillBox(map, 58, 2, 12, 58, 5, 12, WOOD);
  fillBox(map, 58, 2, 18, 58, 5, 18, WOOD);
  fillBox(map, 58, 3, 13, 58, 5, 17, PLANK);
  setVoxel(map, 57, 4, 14, CLOTH); // notices pinned on the front
  setVoxel(map, 57, 3, 16, CLOTH);
  setVoxel(map, 57, 5, 15, GOLD);
  fillBox(map, 57, 6, 11, 59, 6, 19, ROOF);

  /* --------------------------------------------- Market Street (east) */
  // Borin's stall, north of the street: counter on the street side, striped awning
  fillBox(map, 64, 1, 36, 74, 1, 45, COBBLE);
  fillBox(map, 65, 2, 38, 73, 4, 38, WOOD); // back wall
  for (const x of [65, 73]) fillBox(map, x, 2, 39, x, 4, 41, WOOD);
  fillBox(map, 66, 2, 43, 72, 2, 43, PLANK); // counter, open at both ends to step behind it
  for (let x = 64; x <= 74; x++) fillBox(map, x, 5, 37, x, 5, 43, x % 2 ? ROOF : CLOTH);
  for (const [x, b] of [
    [66, GOLD],
    [67, PLANK],
    [71, CRYSTAL],
    [72, PLANK],
  ] as const) {
    setVoxel(map, x, 2, 39, PLANK);
    setVoxel(map, x, 3, 39, b);
  }

  // Garrik's smithy, south of the street: open yard to the road, forge and chimney at the back
  fillBox(map, 64, 1, 51, 75, 1, 61, COBBLE);
  fillBox(map, 65, 2, 60, 74, 4, 60, BRICK); // back wall
  for (const x of [65, 74]) fillBox(map, x, 2, 57, x, 4, 59, BRICK);
  fillBox(map, 64, 5, 56, 75, 5, 61, ROOF); // roof over the forge
  fillBox(map, 71, 2, 59, 72, 9, 59, BRICK); // chimney
  setVoxel(map, 71, 3, 58, MAGMA);
  setVoxel(map, 72, 3, 58, MAGMA);
  setVoxel(map, 67, 2, 59, FORGE);
  setVoxel(map, 70, 2, 54, DARK); // anvil
  setVoxel(map, 66, 2, 53, PLANK); // ore crates
  setVoxel(map, 66, 3, 53, STONE);
  setVoxel(map, 67, 2, 53, PLANK);

  for (const x of [62, 78, 86]) {
    lampPost(x, 44);
    lampPost(x, 52);
  }

  // The Hollow Prism gate at the street's end, and Selene's board beside it
  fillBox(map, 91, 2, 43, 92, 6, 44, DARK);
  fillBox(map, 91, 2, 52, 92, 6, 53, DARK);
  fillBox(map, 91, 7, 43, 92, 8, 53, DARK);
  fillBox(map, 92, 2, 45, 92, 6, 51, GLOW);
  for (const z of [43, 48, 53]) setVoxel(map, 91, 9, z, CRYSTAL);
  fillBox(map, 92, 2, 32, 92, 3, 42, DARK); // wall either side
  fillBox(map, 92, 2, 54, 92, 3, 64, DARK);
  fillBox(map, 80, 2, 55, 80, 4, 55, WOOD); // Selene's board
  fillBox(map, 84, 2, 55, 84, 4, 55, WOOD);
  fillBox(map, 81, 3, 55, 83, 4, 55, PLANK);
  setVoxel(map, 82, 4, 55, CRYSTAL);
  fillBox(map, 79, 1, 51, 85, 1, 54, COBBLE);

  // two cottages behind the smithy, on a lane of their own
  cottage(64, 68, 8, 7, "n");
  cottage(78, 68, 8, 7, "n");
  fillBox(map, 64, 1, 64, 86, 1, 65, PATH);
  fillBox(map, 77, 1, 51, 78, 1, 64, PATH);

  /* ---------------------------------------------- west: cottages, park, gate */
  // Homestead gate: a timber arch with a curtain of leaves
  fillBox(map, 4, 2, 43, 5, 5, 44, WOOD);
  fillBox(map, 4, 2, 52, 5, 5, 53, WOOD);
  fillBox(map, 4, 6, 42, 5, 6, 54, PLANK);
  fillBox(map, 4, 7, 43, 5, 7, 53, ROOF);
  fillBox(map, 4, 2, 45, 4, 5, 51, LEAVES);
  fillBox(map, 6, 2, 30, 6, 2, 42, HEDGE);
  fillBox(map, 6, 2, 54, 6, 2, 66, HEDGE);
  for (const x of [16, 28]) {
    lampPost(x, 44);
    lampPost(x, 52);
  }

  // cottages north of the west road, doors to the street, and a well between them
  cottage(11, 35, 8, 7, "s");
  cottage(25, 35, 8, 7, "s");
  cottage(11, 22, 7, 7, "e");
  fillBox(map, 15, 1, 42, 15, 1, 45, PATH);
  fillBox(map, 29, 1, 42, 29, 1, 45, PATH);
  fillBox(map, 18, 1, 25, 23, 1, 25, PATH);
  fillBox(map, 23, 1, 25, 23, 1, 34, PATH);
  fillBox(map, 22, 1, 34, 23, 1, 45, PATH);
  fillBox(map, 26, 2, 24, 28, 2, 26, STONE);
  setVoxel(map, 27, 2, 25, WATER);
  fillBox(map, 26, 3, 24, 26, 4, 24, WOOD);
  fillBox(map, 28, 3, 26, 28, 4, 26, WOOD);
  fillBox(map, 26, 5, 24, 28, 5, 26, ROOF);

  // the park south of the west road: hedged all round, a pond, picnic tables, flowers,
  // and open ground in the middle for the Christmas tree
  fillBox(map, 12, 2, 58, 36, 2, 58, HEDGE);
  fillBox(map, 12, 2, 82, 36, 2, 82, HEDGE);
  fillBox(map, 12, 2, 58, 12, 2, 82, HEDGE);
  fillBox(map, 36, 2, 58, 36, 2, 82, HEDGE);
  fillBox(map, 22, 2, 58, 26, 2, 58, 0); // way in from the road
  fillBox(map, 22, 1, 51, 26, 1, 60, PATH);
  fillBox(map, 15, 1, 72, 21, 1, 79, SAND);
  fillBox(map, 16, 1, 73, 20, 1, 78, WATER);
  for (const [x, z] of [
    [30, 63],
    [30, 77],
    [15, 63],
  ] as const) {
    setVoxel(map, x, 2, z, CHAIR);
    setVoxel(map, x + 1, 2, z, TABLE);
    setVoxel(map, x + 2, 2, z, CHAIR);
  }
  for (let i = 0; i < 40; i++) {
    const x = 14 + ((i * 7) % 21);
    const z = 60 + ((i * 5) % 21);
    const nearTree = Math.abs(x - SOLHAVEN_SPOTS.tree.x) <= 4 && Math.abs(z - SOLHAVEN_SPOTS.tree.z) <= 4;
    const onPond = x >= 15 && x <= 21 && z >= 72;
    const onPath = x >= 22 && x <= 26 && z <= 62;
    if (!nearTree && !onPond && !onPath) setVoxel(map, x, 2, z, FLOWER);
  }

  /* ---------------------------------------------- south avenue, Guild Hall */
  const g = SOLHAVEN_SPOTS.guildFront;
  fillBox(map, g.x0, 2, g.z, g.x1, 8, 92, BRICK); // keep
  fillBox(map, g.x0, 9, g.z, g.x1, 9, 92, STONE);
  for (let x = g.x0; x <= g.x1; x += 2) {
    setVoxel(map, x, 10, g.z, STONE);
    setVoxel(map, x, 10, 92, STONE);
  }
  for (let z = g.z; z <= 92; z += 2) {
    setVoxel(map, g.x0, 10, z, STONE);
    setVoxel(map, g.x1, 10, z, STONE);
  }
  for (const [tx, tz] of [
    [g.x0 - 1, g.z - 1],
    [g.x1 - 1, g.z - 1],
    [g.x0 - 1, 90],
    [g.x1 - 1, 90],
  ] as const) {
    fillBox(map, tx, 2, tz, tx + 2, 12, tz + 2, BRICK);
    fillBox(map, tx, 13, tz, tx + 2, 13, tz + 2, ROOF);
    setVoxel(map, tx + 1, 14, tz + 1, ROOF);
  }
  fillBox(map, g.doorX0, 2, g.z, g.doorX1, 7, g.z, STONE); // gate surround
  fillBox(map, g.doorX0 + 1, 2, g.z, g.doorX1 - 1, 5, g.z + 1, 0); // doorway
  fillBox(map, g.doorX0 + 1, 2, g.z + 2, g.doorX1 - 1, 5, g.z + 2, GLOW);
  setVoxel(map, g.doorX0 + 1, 8, g.z, GOLD);
  setVoxel(map, g.doorX1 - 1, 8, g.z, GOLD);
  fillBox(map, 42, 4, g.z, 42, 7, g.z, ROOF); // banners
  fillBox(map, 54, 4, g.z, 54, 7, g.z, ROOF);
  for (const z of [66, 74]) {
    lampPost(45, z);
    lampPost(51, z);
  }

  /* ---------------------------------------------------------------- trees */
  for (const [tx, tz] of [
    [12, 10],
    [24, 12],
    [36, 12],
    [38, 28],
    [32, 18],
    [64, 22],
    [74, 12],
    [86, 10],
    [76, 28],
    [86, 24],
    [86, 36],
    [10, 88],
    [24, 89],
    [70, 88],
    [84, 86],
    [88, 74],
    [40, 68],
    [57, 68],
    [32, 70],
    [18, 66],
  ] as const)
    tree(tx, tz);
  for (let i = 0; i < 30; i++) {
    const x = 62 + ((i * 11) % 28);
    const z = 8 + ((i * 7) % 26);
    setVoxel(map, x, 2, z, FLOWER); // wildflowers in the north-east meadow
  }

  /* --------------------------------------------------------------- border */
  for (let i = 0; i < N; i++) {
    setVoxel(map, i, 2, 0, STONE);
    setVoxel(map, i, 2, N - 1, STONE);
    setVoxel(map, 0, 2, i, STONE);
    setVoxel(map, N - 1, 2, i, STONE);
  }

  map.portals = [
    {
      id: "to_sunveil",
      from: "solhaven",
      to: "sunveil",
      position: { x: 48.5, y: 2, z: 6.5 },
      radius: 2.5,
      spawnOnArrival: { x: 40, y: 3, z: 60 },
      label: "Sunveil Meadows",
    },
    {
      id: "to_housing",
      from: "solhaven",
      to: "housing",
      position: { x: 8.5, y: 2, z: 48.5 },
      radius: 2.2,
      spawnOnArrival: { x: 16, y: 2, z: 16 },
      label: "Your Homestead",
    },
    {
      id: "to_dungeon",
      from: "solhaven",
      to: "hollow_prism",
      position: { x: 88.5, y: 2, z: 48.5 },
      radius: 2.2,
      spawnOnArrival: { x: 8, y: 2, z: 8 },
      label: "Hollow Prism",
    },
    {
      id: "to_guild_hall",
      from: "solhaven",
      to: "guild_house",
      position: { x: 48.5, y: 2, z: 78 },
      radius: 2,
      spawnOnArrival: { x: 16, y: 2, z: 16 },
      label: "Guild Hall",
    },
  ];

  map.npcs = [
    {
      id: "mira",
      name: "Mira the Guide",
      role: "guide",
      // beside the spawn point, the first face a new arrival sees
      position: { x: 44.5, y: 2, z: 57.5 },
      dialogue: [
        "Welcome to Solhaven, Corebound!",
        "Four roads leave the Prism Shrine. North is Sunveil Meadows for hunting, with the bounty board on the way out.",
        "East is Market Street: Borin's stall, Garrik's smithy, and the Hollow Prism at the end. West is your Homestead. South is the Guild Hall.",
      ],
    },
    {
      id: "vael",
      name: "Sister Vael",
      role: "cores",
      // at the shrine, between her two altar stones
      position: { x: 42.5, y: 2, z: 48.5 },
      dialogue: [
        "The Cathedral under Frostmere sings once a week. Ten voices, no fewer.",
        "Bring me its sigils and I will set a core shard for you.",
      ],
    },
    {
      id: "pell",
      name: "Warden Pell",
      role: "bounty",
      // in front of the bounty board, beside the road out to the meadows
      position: { x: 55.5, y: 2, z: 15.5 },
      dialogue: [
        "New bounties every morning. Do the work, take the pay.",
        "Three a day, one big one a week. Friends help: a party's kills count for everyone.",
      ],
    },
    {
      id: "borin",
      name: "Borin the Vendor",
      role: "vendor",
      // behind the counter of his stall
      position: { x: 69.5, y: 2, z: 42.3 },
      dialogue: ["Shards for goods, goods for shards!", "Come back when you've got loot from the meadows."],
    },
    {
      id: "garrik",
      name: "Garrik the Smith",
      role: "smith",
      // in the smithy yard, by the anvil
      position: { x: 69.5, y: 2, z: 55.5 },
      dialogue: [
        "Ore in, ingots out. That's the whole secret.",
        "Copper veins dot Sunveil Meadows. Bring me three ore for every bar you want.",
      ],
    },
    {
      id: "selene",
      name: "Selene of the Board",
      role: "dungeon",
      // in front of her board, a few steps from the Hollow Prism gate
      position: { x: 82.5, y: 2, z: 53.5 },
      dialogue: ["The Hollow Prism cracks again.", "Gather a party of up to four — or brave it alone."],
    },
  ];

  // the Rally Marshal, on the lawn beside the south road, under a chequered flag
  map.npcs.push(rallyMarshal("Marshal Wren", 53.5, 2, 62.5, "Sunring Circuit"));
  plantRaceFlag(map, 55, 2, 63);

  map.spawn = { x: 48.5, y: 2.1, z: 56.5 }; // south side of the plaza, looking at the Core
  return map;
}
