import { createEmptyMap, fillBox, fillFloor, setVoxel, type MapDef } from "./builder.js";

/** Where the ball hangs before the drop and where it lands, for the client that draws it. */
/** How far the square sits back from the map's near edge: open ground for cameras to pull back over. */
const APRON = 24;
export const BALL_POLE = { x: 24, z: 26 + APRON, top: 18, bottom: 9 };

/**
 * Midnight Plaza: an open night square with one job, watching the crystal ball come down the
 * pole at midnight. Open only around New Year; the Midnight Herald in town sends you here.
 */
function buildSquare(): MapDef {
  const S = 48;
  const map = createEmptyMap("midnight_plaza", "Midnight Plaza", S, 40, S, { x: 24, y: 2, z: 12 }, true);
  fillFloor(map, 0, 22); // basalt
  fillFloor(map, 1, 20); // snow

  // the square: dark paving with a gold ring around the stage
  fillBox(map, 8, 1, 6, 39, 1, 40, 16);
  for (let x = 12; x <= 35; x++) for (let z = 14; z <= 37; z++) {
    const d = Math.hypot(x - 23.5, z - 25.5);
    if (d > 9.6 && d < 11) setVoxel(map, x, 1, z, 15);
  }
  fillBox(map, 22, 1, 6, 25, 1, 15, 10); // the walk in from the gate

  // stage and pole
  fillBox(map, 20, 2, 22, 27, 2, 29, 3);
  fillBox(map, 21, 3, 23, 26, 3, 28, 16);
  fillBox(map, 23, 4, 25, 24, 7, 26, 3); // tower base the ball lands on
  fillBox(map, 22, 8, 24, 25, 8, 27, 15);
  for (let y = 9; y <= 20; y++) setVoxel(map, 23, y, 26, 16); // the pole the ball rides down
  setVoxel(map, 23, 21, 26, 15);
  for (const [x, z] of [
    [20, 22],
    [27, 22],
    [20, 29],
    [27, 29],
  ] as const) {
    fillBox(map, x, 3, z, x, 5, z, 15);
    setVoxel(map, x, 6, z, 32);
  }

  // lamps and frosted trees round the edge
  for (const x of [10, 37]) for (const z of [8, 16, 24, 32, 38]) {
    fillBox(map, x, 2, z, x, 4, z, 16);
    setVoxel(map, x, 5, z, 32);
  }
  for (const [x, z] of [
    [4, 6],
    [43, 6],
    [4, 22],
    [43, 22],
    [4, 40],
    [43, 40],
    [16, 44],
    [31, 44],
  ] as const) {
    fillBox(map, x, 2, z, x, 5, z, 4);
    fillBox(map, x - 1, 5, z - 1, x + 1, 6, z + 1, 25);
    setVoxel(map, x, 7, z, 25);
  }
  // benches facing the stage
  for (const x of [14, 17, 30, 33]) setVoxel(map, x, 2, 18, 30);

  // low wall
  for (let i = 0; i < S; i++) {
    setVoxel(map, i, 2, 0, 3);
    setVoxel(map, i, 2, S - 1, 3);
    setVoxel(map, 0, 2, i, 3);
    setVoxel(map, S - 1, 2, i, 3);
  }

  // the way home: two lit posts and no arch, so nothing stands between the crowd's cameras and the sky
  for (const x of [20, 27]) {
    fillBox(map, x, 2, 3, x, 4, 3, 3);
    setVoxel(map, x, 5, 3, 17);
  }
  fillBox(map, 22, 1, 3, 25, 1, 6, 17);
  map.portals = [
    {
      id: "to_solhaven",
      from: "midnight_plaza",
      to: "solhaven",
      position: { x: 24, y: 2, z: 5 + APRON },
      radius: 2.2,
      spawnOnArrival: { x: 34.5, y: 2, z: 37.5 },
      label: "Solhaven",
    },
  ];
  map.npcs = [];
  map.spawns = [];
  return map;
}

export function buildMidnightPlaza(): MapDef {
  const square = buildSquare();
  const S = square.size.x;
  const map = createEmptyMap("midnight_plaza", "Midnight Plaza", S, square.size.y, S + APRON, { x: 24, y: 2, z: 12 + APRON }, true);
  fillFloor(map, 0, 22);
  fillFloor(map, 1, 20);
  // the square, set back behind a snowy apron (its own near wall is left out)
  for (let x = 0; x < S; x++)
    for (let y = 1; y < square.size.y; y++)
      for (let z = 1; z < S; z++) {
        const id = square.voxels[x + z * S + y * S * S];
        if (id) setVoxel(map, x, y, z + APRON, id);
      }
  for (const [x, z] of [
    [6, 6],
    [41, 6],
    [14, 14],
    [33, 14],
    [6, 20],
    [41, 20],
  ] as const) {
    fillBox(map, x, 2, z, x, 5, z, 4);
    fillBox(map, x - 1, 5, z - 1, x + 1, 6, z + 1, 25);
    setVoxel(map, x, 7, z, 25);
  }
  for (let i = 0; i < S; i++) setVoxel(map, i, 2, 0, 3);
  for (let z = 0; z <= APRON; z++) {
    setVoxel(map, 0, 2, z, 3);
    setVoxel(map, S - 1, 2, z, 3);
  }
  map.portals = square.portals;
  return map;
}
