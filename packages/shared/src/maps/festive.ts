import { hasHerald, seasonTheme, type SeasonPhase } from "../season.js";
import { fillBox, getVoxel, setVoxel, type MapDef } from "./builder.js";
import { SOLHAVEN_SPOTS } from "./solhaven.js";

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

  const S = SOLHAVEN_SPOTS;
  const g = S.guildFront;
  if (theme === "christmas") {
    christmasTree(map, S.tree.x, S.tree.z);
    for (const [x, z] of S.roadside) candyCane(map, x, z);
    for (const [x, z] of S.snowmen) snowman(map, x, z);
    // a garland of lights along the Guild Hall's front, and a wreath over its door
    for (let x = g.x0 + 1; x < g.x1; x++) if (x < g.doorX0 || x > g.doorX1) setVoxel(map, x, 8, g.z - 1, [RED, LAMP, GOLD, LEAVES][x % 4]);
    fillBox(map, g.doorX0, 9, g.z - 1, g.doorX1, 9, g.z - 1, LEAVES);
    setVoxel(map, (g.doorX0 + g.doorX1) >> 1, 9, g.z - 1, RED);
    // bows on the three gates
    for (const [x, y, z] of S.gateBows) setVoxel(map, x, y, z, RED);
  } else {
    // New Year: the year in lights over the Guild Hall, gold and crystal along the roads
    const mid = (g.x0 + g.x1) >> 1;
    writeNumber(map, String(newYear), mid + 7, 16, g.z, LAMP);
    fillBox(map, mid - 8, 11, g.z, mid + 8, 11, g.z, GOLD);
    for (const [x, z] of S.roadside) {
      fillBox(map, x, 2, z, x, 3, z, GOLD);
      setVoxel(map, x, 4, z, CRYSTAL);
      setVoxel(map, x, 5, z, LAMP);
    }
  }

  if (hasHerald(phase)) {
    // the Herald's lantern stand, beside the spawn point
    setVoxel(map, S.heraldLantern.x, 2, S.heraldLantern.z, GOLD);
    setVoxel(map, S.heraldLantern.x, 3, S.heraldLantern.z, GLOW);
    map.npcs.push({
      id: "herald",
      name: "Tolly the Midnight Herald",
      role: "herald",
      position: { x: S.herald.x, y: 2, z: S.herald.z },
      dialogue: [`The year is nearly out! Midnight Plaza is open, and the crystal ball drops at midnight Eastern to ring in ${newYear}.`],
    });
  }
}
