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

  // Cobble plaza center
  fillBox(map, 24, 1, 24, 40, 1, 40, 13);
  fillBox(map, 28, 1, 28, 36, 1, 36, 10);

  // Fountain / prism core monument
  fillBox(map, 30, 2, 30, 33, 2, 33, 3);
  fillBox(map, 31, 3, 31, 32, 6, 32, 17);
  setVoxel(map, 31, 7, 31, 15);
  setVoxel(map, 32, 7, 32, 15);

  // Castle keep (north)
  fillBox(map, 22, 2, 48, 42, 8, 58, 14);
  fillBox(map, 24, 2, 50, 40, 7, 56, 0); // hollow
  fillBox(map, 22, 9, 48, 42, 10, 58, 8); // roof
  // Door
  fillBox(map, 31, 2, 48, 32, 4, 48, 0);
  // Towers
  for (const [tx, tz] of [
    [22, 48],
    [40, 48],
    [22, 56],
    [40, 56],
  ] as const) {
    fillBox(map, tx, 2, tz, tx + 2, 12, tz + 2, 14);
    fillBox(map, tx, 13, tz, tx + 2, 13, tz + 2, 8);
  }

  // Market stalls (east)
  for (let i = 0; i < 4; i++) {
    const zx = 46 + (i % 2) * 6;
    const zz = 26 + Math.floor(i / 2) * 8;
    fillBox(map, zx, 2, zz, zx + 4, 2, zz + 3, 9);
    fillBox(map, zx, 3, zz, zx + 4, 5, zz + 3, 4);
    fillBox(map, zx, 6, zz, zx + 4, 6, zz + 3, 8);
  }

  // Houses west
  for (let i = 0; i < 3; i++) {
    const zx = 8;
    const zz = 18 + i * 10;
    fillBox(map, zx, 2, zz, zx + 8, 5, zz + 7, 9);
    fillBox(map, zx + 1, 2, zz + 1, zx + 7, 4, zz + 6, 0);
    fillBox(map, zx, 6, zz, zx + 8, 7, zz + 7, 8);
    fillBox(map, zx + 3, 2, zz, zx + 4, 3, zz, 0); // door
  }

  // Garden hedges + flowers
  fillBox(map, 18, 2, 18, 22, 3, 18, 18);
  fillBox(map, 18, 2, 18, 18, 3, 22, 18);
  for (let i = 0; i < 12; i++) {
    setVoxel(map, 20 + (i % 4), 2, 20 + Math.floor(i / 4), 11);
  }

  // Path to meadow portal (south)
  fillBox(map, 30, 1, 8, 33, 1, 24, 13);

  // Trees
  const trees = [
    [12, 12],
    [15, 40],
    [50, 12],
    [55, 40],
    [10, 55],
    [50, 55],
  ];
  for (const [tx, tz] of trees) {
    fillBox(map, tx, 2, tz, tx, 5, tz, 4);
    fillBox(map, tx - 1, 5, tz - 1, tx + 1, 7, tz + 1, 5);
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
      position: { x: 52, y: 2, z: 32 },
      radius: 2.2,
      spawnOnArrival: { x: 8, y: 2, z: 8 },
      label: "Hollow Prism",
    },
  ];

  // Portal markers
  fillBox(map, 31, 2, 5, 32, 4, 5, 17);
  fillBox(map, 11, 2, 31, 11, 4, 32, 7);
  fillBox(map, 51, 2, 31, 52, 4, 32, 16);

  map.npcs = [
    {
      id: "mira",
      name: "Mira the Guide",
      role: "guide",
      // a step clear of the monument's base (30..34), beside the path from the spawn point
      position: { x: 29, y: 2, z: 35.5 },
      dialogue: [
        "Welcome to Solhaven, Corebound!",
        "Take the south path to Sunveil Meadows to hunt.",
        "Your Homestead is west. The Hollow Prism dungeon is east.",
      ],
    },
    {
      id: "borin",
      name: "Borin the Vendor",
      role: "vendor",
      // in front of his stall, on the plaza side: the stalls are solid, nobody stands in one
      position: { x: 45, y: 2, z: 28 },
      dialogue: [
        "Shards for goods, goods for shards!",
        "Come back when you've got loot from the meadows.",
      ],
    },
    {
      id: "vael",
      name: "Sister Vael",
      role: "cores",
      position: { x: 26, y: 2, z: 30 },
      dialogue: [
        "The Cathedral under Frostmere sings once a week. Ten voices, no fewer.",
        "Bring me its sigils and I will set a core shard for you.",
      ],
    },
    {
      id: "garrik",
      name: "Garrik the Smith",
      role: "smith",
      position: { x: 44, y: 2, z: 25 },
      dialogue: [
        "Ore in, ingots out. That's the whole secret.",
        "Copper veins dot Sunveil Meadows. Bring me three ore for every bar you want.",
      ],
    },
    {
      id: "selene",
      name: "Selene of the Board",
      role: "dungeon",
      // in the lane between the stalls, on the way to the Hollow Prism portal
      position: { x: 47.5, y: 2, z: 32 },
      dialogue: [
        "The Hollow Prism cracks again.",
        "Gather a party of up to four — or brave it alone.",
      ],
    },
  ];

  map.spawn = { x: 32.5, y: 2.1, z: 38.5 }; // plaza, facing the Prism monument
  return map;
}
