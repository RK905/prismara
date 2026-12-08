import { hasHerald, seasonTheme, type SeasonPhase } from "../season.js";
import { fillBox, getVoxel, setVoxel, type MapDef } from "./builder.js";

const GRASS = 1;
const STONE = 3;
const WOOD = 4;
const LEAVES = 5;
const CRYSTAL = 7;
const RED = 8;
const GOLD = 15;
const GLOW = 17;
const CLOTH = 19;
const SNOW = 20;
const FROST_LEAVES = 25;
const LAMP = 32;

/** 3 x 5 digits, top row first. */
const DIGITS: Record<string, string[]> = {
  "0": ["###", "# #", "# #", "# #", "###"],
  "1": [" # ", "## ", " # ", " # ", "###"],
  "2": ["###", "  #", "###", "#  ", "###"],
  "3": ["###", "  #", "###", "  #", "###"],
  "4": ["# #", "# #", "###", "  #", "  #"],
  "5": ["###", "#  ", "###", "  #", "###"],
  "6": ["###", "#  ", "###", "# #", "###"],
  "7": ["###", "  #", "  #", "  #", "  #"],
  "8": ["###", "# #", "###", "# #", "###"],
  "9": ["###", "# #", "###", "  #", "###"],
};

/**
 * Write a number in blocks on a wall at depth `z`, read by someone standing on the low-z side
 * looking toward high z. From there +x is on the reader's left, so the first digit goes at high x.
 */
export function writeNumber(map: MapDef, text: string, xRight: number, yTop: number, z: number, block: number) {
  let x = xRight;
  for (const ch of text) {
    const rows = DIGITS[ch];
    if (rows) for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (rows[r][c] === "#") setVoxel(map, x - c, yTop - r, z, block);
    x -= 4;
  }
}

/** Snow over the lawns and frost in the trees. */
function winterGround(map: MapDef) {
  for (let i = 0; i < map.voxels.length; i++) {
    if (map.voxels[i] === GRASS) map.voxels[i] = SNOW;
    else if (map.voxels[i] === LEAVES) map.voxels[i] = FROST_LEAVES;
  }
}

/** A striped pole with a light on top. */
function candyCane(map: MapDef, x: number, z: number) {
  for (let y = 2; y <= 4; y++) setVoxel(map, x, y, z, y % 2 ? CLOTH : RED);
  setVoxel(map, x, 5, z, LAMP);
}

function snowman(map: MapDef, x: number, z: number) {
  setVoxel(map, x, 2, z, SNOW);
  setVoxel(map, x, 3, z, SNOW);
  setVoxel(map, x, 4, z, CLOTH);
  setVoxel(map, x, 5, z, RED);
}

function christmasTree(map: MapDef, cx: number, cz: number) {
  fillBox(map, cx, 2, cz, cx, 4, cz, WOOD);
  const tiers: [number, number, number][] = [
    [3, 4, 3],
    [5, 6, 2],
    [7, 8, 1],
  ];
  let n = 0;
  for (const [y0, y1, r] of tiers) {
    for (let y = y0; y <= y1; y++) {
      const rr = y === y1 ? r : r; // both rows of a tier are the same width, like stacked skirts
      for (let dx = -rr; dx <= rr; dx++) {
        for (let dz = -rr; dz <= rr; dz++) {
          if (Math.abs(dx) === rr && Math.abs(dz) === rr && rr > 1) continue; // rounded corners
          const edge = Math.max(Math.abs(dx), Math.abs(dz)) === rr;
          // ornaments on the outside only, in a fixed scatter
          const ornament = edge && (n++ * 7) % 5 === 0 ? [RED, GOLD, LAMP, CRYSTAL][n % 4] : LEAVES;
          setVoxel(map, cx + dx, y, cz + dz, ornament);
        }
      }
    }
  }
  setVoxel(map, cx, 9, cz, LEAVES);
  setVoxel(map, cx, 10, cz, GOLD);
  setVoxel(map, cx, 11, cz, LAMP);
  // presents round the foot
  const gifts: [number, number, number][] = [
    [-2, -4, RED],
    [1, -4, GOLD],
    [3, -4, CLOTH],
    [-4, 1, CRYSTAL],
    [4, -1, RED],
    [-4, -2, GOLD],
    [0, 4, RED],
    [-3, 4, CLOTH],
  ];
  for (const [dx, dz, block] of gifts) if (getVoxel(map, cx + dx, 2, cz + dz) === 0) setVoxel(map, cx + dx, 2, cz + dz, block);
}

/**
 * Dress Solhaven for the season. Runs on a room's own copy of the map, so the plain town is
 * untouched and comes back by itself when the season ends.
 */
export function decorateSolhaven(map: MapDef, phase: SeasonPhase, newYear: number) {
  const theme = seasonTheme(phase);
  if (!theme) return;
  winterGround(map);

  if (theme === "christmas") {
    christmasTree(map, 25, 43);
    for (const z of [10, 22]) {
      candyCane(map, 29, z);
      candyCane(map, 34, z);
    }
    for (const x of [22, 44, 52]) candyCane(map, x, 35);
    snowman(map, 20, 26);
    snowman(map, 38, 20);
    snowman(map, 50, 38);
    // a garland of lights along the Guild Hall's front, and a wreath over its door
    for (let x = 24; x <= 40; x++) if (x < 30 || x > 33) setVoxel(map, x, 8, 47, [RED, LAMP, GOLD, LEAVES][x % 4]);
    fillBox(map, 30, 9, 47, 33, 9, 47, LEAVES);
    setVoxel(map, 31, 9, 47, RED);
    // bows on the three gates
    setVoxel(map, 31, 9, 3, RED);
    setVoxel(map, 32, 9, 3, RED);
    setVoxel(map, 8, 8, 32, RED);
    setVoxel(map, 56, 9, 31, RED);
  } else {
    // New Year: the year in lights over the Guild Hall, gold and crystal along the roads
    writeNumber(map, String(newYear), 39, 16, 48, LAMP);
    fillBox(map, 24, 11, 48, 40, 11, 48, GOLD);
    for (const z of [10, 22]) {
      for (const x of [29, 34]) {
        fillBox(map, x, 2, z, x, 4, z, STONE);
        setVoxel(map, x, 5, z, GOLD);
        setVoxel(map, x, 6, z, GLOW);
      }
    }
    for (const [x, z] of [
      [22, 35],
      [44, 35],
      [52, 35],
      [25, 43],
      [38, 43],
    ] as const) {
      fillBox(map, x, 2, z, x, 3, z, GOLD);
      setVoxel(map, x, 4, z, CRYSTAL);
      setVoxel(map, x, 5, z, LAMP);
    }
  }

  if (hasHerald(phase)) {
    // the Herald's lantern stand, beside the spawn point
    setVoxel(map, 36, 2, 39, GOLD);
    setVoxel(map, 36, 3, 39, GLOW);
    map.npcs.push({
      id: "herald",
      name: "Tolly the Midnight Herald",
      role: "herald",
      position: { x: 34.5, y: 2, z: 39.5 },
      dialogue: [`The year is nearly out! Midnight Plaza is open, and the crystal ball drops at midnight Eastern to ring in ${newYear}.`],
    });
  }
}
