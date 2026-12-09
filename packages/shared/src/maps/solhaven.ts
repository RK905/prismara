import {
  createEmptyMap,
  fillBox,
  fillFloor,
  setVoxel,
  type MapDef,
} from "./builder.js";

export function buildSolhaven(): MapDef {
  const map = createEmptyMap("solhaven", "Solhaven", 64, 24, 64, { x: 32, y: 3, z: 32 }, true);

  // Terrain base
  fillFloor(map, 0, 2); // dirt
  fillFloor(map, 1, 1); // grass

  /* The town is a cross of four roads meeting at the Prism Shrine. Each road ends at one
     place with a job: Sunveil gate (z 4), Guild Hall (z 48), Homestead gate (x 8) and the
     Hollow Prism gate (x 56). The market and the smithy face each other across the east road. */
  const PATH = 13;
  const COBBLE = 10;
  fillBox(map, 30, 1, 5, 33, 1, 47, PATH); // Sunveil gate to the Guild Hall
  fillBox(map, 9, 1, 30, 56, 1, 34, PATH); // Homestead gate to the Hollow Prism gate
  fillBox(map, 24, 1, 24, 40, 1, 40, PATH); // plaza
  fillBox(map, 27, 1, 27, 37, 1, 37, COBBLE);

  /** A lamp on a post, to line the roads. */
  const lampPost = (x: number, z: number) => {
    fillBox(map, x, 2, z, x, 4, z, 4);
    setVoxel(map, x, 5, z, 32);
  };

  // Prism Shrine: the Core on its dais, four lit pillars, and Sister Vael's altar
  fillBox(map, 30, 2, 30, 33, 2, 33, 3);
  fillBox(map, 31, 3, 31, 32, 7, 32, 17);
  setVoxel(map, 31, 8, 31, 15);
  setVoxel(map, 32, 8, 32, 15);
  for (const [px, pz] of [
    [28, 28],
    [35, 28],
    [28, 35],
    [35, 35],
  ] as const) {
    fillBox(map, px, 2, pz, px, 3, pz, 3);
    setVoxel(map, px, 4, pz, 32);
  }
  setVoxel(map, 27, 2, 30, 3);
  setVoxel(map, 27, 3, 30, 7);
  setVoxel(map, 27, 2, 33, 3);
  setVoxel(map, 27, 3, 33, 7);

  // Guild Hall (north): a closed keep. Its lit doorway is the way into your guild's hall.
  fillBox(map, 22, 2, 48, 42, 8, 58, 14);
  fillBox(map, 22, 9, 48, 42, 9, 58, 3);
  for (let x = 22; x <= 42; x += 2) {
    setVoxel(map, x, 10, 48, 3);
    setVoxel(map, x, 10, 58, 3);
  }
  for (let z = 48; z <= 58; z += 2) {
    setVoxel(map, 22, 10, z, 3);
    setVoxel(map, 42, 10, z, 3);
  }
  for (const [tx, tz] of [
    [21, 47],
    [41, 47],
    [21, 57],
    [41, 57],
  ] as const) {
    fillBox(map, tx, 2, tz, tx + 2, 12, tz + 2, 14);
    fillBox(map, tx, 13, tz, tx + 2, 13, tz + 2, 8);
    setVoxel(map, tx + 1, 14, tz + 1, 8);
  }
  fillBox(map, 30, 2, 47, 33, 7, 47, 3); // gate surround
  fillBox(map, 31, 2, 47, 32, 5, 48, 0);
  fillBox(map, 31, 2, 49, 32, 5, 49, 17);
  setVoxel(map, 31, 8, 47, 15);
  setVoxel(map, 32, 8, 47, 15);
  fillBox(map, 27, 4, 47, 27, 7, 47, 8); // banners
  fillBox(map, 36, 4, 47, 36, 7, 47, 8);
  lampPost(28, 44);
  lampPost(35, 44);

  // Market (north of the east road): Borin's stall, open at the front, counter to the road
  fillBox(map, 41, 1, 35, 49, 1, 40, COBBLE);
  fillBox(map, 42, 2, 36, 48, 2, 36, 9); // counter
  fillBox(map, 42, 2, 39, 48, 4, 39, 4); // back wall
  for (const x of [42, 48]) {
    fillBox(map, x, 2, 37, x, 4, 38, 4);
    fillBox(map, x, 3, 36, x, 4, 36, 4);
  }
  for (let x = 41; x <= 49; x++) fillBox(map, x, 5, 35, x, 5, 39, x % 2 ? 8 : 19); // striped awning
  setVoxel(map, 43, 2, 38, 9); // stock behind the counter
  setVoxel(map, 43, 3, 38, 15);
  setVoxel(map, 47, 2, 38, 9);
  setVoxel(map, 47, 3, 38, 7);
  setVoxel(map, 46, 2, 38, 9);

  // Smithy (south of the east road): open to the road, forge and chimney at the back
  fillBox(map, 40, 1, 23, 49, 1, 29, COBBLE);
  fillBox(map, 41, 2, 24, 48, 4, 24, 14); // back wall
  for (const x of [41, 48]) fillBox(map, x, 2, 25, x, 4, 26, 14);
  fillBox(map, 40, 5, 23, 49, 5, 26, 8); // roof over the forge only, so the yard stays open
  fillBox(map, 46, 2, 25, 47, 9, 25, 14); // chimney
  setVoxel(map, 46, 3, 25, 23);
  setVoxel(map, 47, 3, 25, 23);
  setVoxel(map, 42, 2, 25, 33); // forge station
  setVoxel(map, 46, 2, 28, 16); // anvil
  setVoxel(map, 42, 2, 28, 9); // ore crates
  setVoxel(map, 42, 3, 28, 3);
  setVoxel(map, 43, 2, 28, 9);

  // Hollow Prism gate (east end) and the dungeon board beside it
  fillBox(map, 56, 2, 29, 57, 6, 30, 16);
  fillBox(map, 56, 2, 34, 57, 6, 35, 16);
  fillBox(map, 56, 7, 29, 57, 8, 35, 16);
  fillBox(map, 57, 2, 31, 57, 6, 33, 17);
  setVoxel(map, 56, 9, 29, 7);
  setVoxel(map, 56, 9, 35, 7);
  setVoxel(map, 56, 9, 32, 7);
  fillBox(map, 51, 2, 28, 51, 4, 28, 4); // board
  fillBox(map, 54, 2, 28, 54, 4, 28, 4);
  fillBox(map, 52, 3, 28, 53, 4, 28, 9);

  // Bounty board (south side of the west road): two posts, a pinned board, and Warden Pell in front
  fillBox(map, 20, 2, 27, 20, 5, 27, 4);
  fillBox(map, 24, 2, 27, 24, 5, 27, 4);
  fillBox(map, 21, 3, 27, 23, 5, 27, 9);
  setVoxel(map, 21, 4, 27, 7); // notices pinned to it
  setVoxel(map, 23, 3, 27, 15);
  fillBox(map, 20, 6, 27, 24, 6, 27, 8); // little roof

  // Homestead gate (west end): a timber arch between hedges
  fillBox(map, 7, 2, 29, 8, 5, 30, 4);
  fillBox(map, 7, 2, 34, 8, 5, 35, 4);
  fillBox(map, 7, 6, 28, 8, 6, 36, 9);
  fillBox(map, 7, 7, 29, 8, 7, 35, 8);
  fillBox(map, 7, 2, 31, 7, 5, 33, 7);
  fillBox(map, 8, 2, 24, 8, 2, 28, 18);
  fillBox(map, 8, 2, 36, 8, 2, 40, 18);
  for (const z of [25, 27, 37, 39]) setVoxel(map, 9, 2, z, 11);

  // Sunveil gate (south end): the stone arch out to the meadows
  fillBox(map, 28, 2, 3, 29, 6, 4, 3);
  fillBox(map, 34, 2, 3, 35, 6, 4, 3);
  fillBox(map, 28, 7, 3, 35, 8, 4, 3);
  fillBox(map, 30, 2, 3, 33, 6, 3, 17);
  setVoxel(map, 28, 9, 4, 15);
  setVoxel(map, 35, 9, 4, 15);
  fillBox(map, 22, 2, 4, 27, 3, 4, 3); // wall either side of the arch
  fillBox(map, 36, 2, 4, 41, 3, 4, 3);

  // Lamps along the roads, kept clear of the stalls and gates so they never hide anyone
  for (const x of [29, 34]) lampPost(x, 16);
  for (const z of [29, 35]) {
    lampPost(17, z);
    lampPost(39, z);
  }

  // West green: hedged garden with benches, where the filler houses used to stand
  fillBox(map, 12, 2, 38, 22, 2, 38, 18);
  fillBox(map, 12, 2, 46, 22, 2, 46, 18);
  fillBox(map, 12, 2, 38, 12, 2, 46, 18);
  fillBox(map, 22, 2, 38, 22, 2, 46, 18);
  fillBox(map, 16, 2, 38, 18, 2, 38, 0); // way in from the road
  for (let x = 13; x <= 21; x += 2) for (let z = 40; z <= 44; z += 2) if (x !== 17) setVoxel(map, x, 2, z, 11);
  setVoxel(map, 14, 2, 45, 30);
  setVoxel(map, 20, 2, 45, 30);
  for (let i = 0; i < 14; i++) setVoxel(map, 13 + ((i * 5) % 9), 2, 19 + ((i * 3) % 8), 11);

  // Trees
  const trees = [
    [12, 12],
    [20, 16],
    [44, 12],
    [54, 16],
    [17, 42],
    [10, 56],
    [16, 52],
    [48, 46],
    [54, 42],
    [50, 56],
    [56, 22],
    [14, 24],
  ];
  for (const [tx, tz] of trees) {
    fillBox(map, tx, 2, tz, tx, 5, tz, 4);
    fillBox(map, tx - 1, 5, tz - 1, tx + 1, 6, tz + 1, 5);
    fillBox(map, tx, 7, tz, tx, 7, tz, 5);
    setVoxel(map, tx - 2, 5, tz, 5);
    setVoxel(map, tx + 2, 5, tz, 5);
    setVoxel(map, tx, 5, tz - 2, 5);
    setVoxel(map, tx, 5, tz + 2, 5);
  }

  // Border walls low
  for (let x = 0; x < 64; x++) {
    setVoxel(map, x, 2, 0, 3);
    setVoxel(map, x, 2, 63, 3);
  }
  for (let z = 0; z < 64; z++) {
    setVoxel(map, 0, 2, z, 3);
    setVoxel(map, 63, 2, z, 3);
  }

  map.portals = [
    {
      id: "to_sunveil",
      from: "solhaven",
      to: "sunveil",
      position: { x: 32, y: 2, z: 6 },
      radius: 2.5,
      spawnOnArrival: { x: 40, y: 3, z: 60 },
      label: "Sunveil Meadows",
    },
    {
      id: "to_housing",
      from: "solhaven",
      to: "housing",
      position: { x: 12, y: 2, z: 32 },
      radius: 2.2,
      spawnOnArrival: { x: 16, y: 2, z: 16 },
      label: "Your Homestead",
    },
    {
      id: "to_dungeon",
      from: "solhaven",
      to: "hollow_prism",
      position: { x: 54, y: 2, z: 32 },
      radius: 2.2,
      spawnOnArrival: { x: 8, y: 2, z: 8 },
      label: "Hollow Prism",
    },
    {
      // the server sends you to your own guild's hall; without a guild the door stays shut
      id: "to_guild_hall",
      from: "solhaven",
      to: "guild_house",
      position: { x: 32, y: 2, z: 45.5 },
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
      // beside the spawn point, where a new arrival sees her first
      position: { x: 30.5, y: 2, z: 37.5 },
      dialogue: [
        "Welcome to Solhaven, Corebound!",
        "Every road from the Prism Shrine ends somewhere useful. South is Sunveil Meadows, for hunting.",
        "East is the market, the smithy and the Hollow Prism gate. West is your Homestead. North is the Guild Hall.",
      ],
    },
    {
      id: "borin",
      name: "Borin the Vendor",
      role: "vendor",
      // behind the counter of his stall
      position: { x: 45.5, y: 2, z: 37.5 },
      dialogue: [
        "Shards for goods, goods for shards!",
        "Come back when you've got loot from the meadows.",
      ],
    },
    {
      id: "vael",
      name: "Sister Vael",
      role: "cores",
      // at the shrine, between her two altar stones
      position: { x: 27.5, y: 2, z: 32 },
      dialogue: [
        "The Cathedral under Frostmere sings once a week. Ten voices, no fewer.",
        "Bring me its sigils and I will set a core shard for you.",
      ],
    },
    {
      id: "garrik",
      name: "Garrik the Smith",
      role: "smith",
      // under the smithy roof, by the forge
      position: { x: 44.5, y: 2, z: 26.5 },
      dialogue: [
        "Ore in, ingots out. That's the whole secret.",
        "Copper veins dot Sunveil Meadows. Bring me three ore for every bar you want.",
      ],
    },
    {
      id: "pell",
      name: "Warden Pell",
      role: "bounty",
      // in front of the bounty board on the west road
      position: { x: 22.5, y: 2, z: 28.6 },
      dialogue: ["New bounties every morning. Do the work, take the pay.", "Three a day, one big one a week. Friends help: a party's kills count for everyone."],
    },
    {
      id: "selene",
      name: "Selene of the Board",
      role: "dungeon",
      // in front of the dungeon board, beside the Hollow Prism gate
      position: { x: 53, y: 2, z: 29.5 },
      dialogue: [
        "The Hollow Prism cracks again.",
        "Gather a party of up to four — or brave it alone.",
      ],
    },
  ];

  map.spawn = { x: 32.5, y: 2.1, z: 38.5 }; // plaza, facing the Prism monument
  return map;
}
