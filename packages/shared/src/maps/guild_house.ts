import { createEmptyMap, fillBox, fillFloor, setVoxel, type MapDef } from "./builder.js";

/**
 * The guild hall. One private room per guild, built on the same blueprint mechanism as a
 * homestead: the template below plus a saved list of block edits. The buildable plot in the
 * middle grows with guild level, so donations and check-ins buy the guild more room.
 */
export const GUILD_HALL_SIZE = 40;
export const GUILD_PLOT_MIN = 12;
export const GUILD_PLOT_MAX = 30;
/** Blocks may be placed from the floor up to this height. */
export const GUILD_BUILD_TOP = 14;

/** Side length of the buildable plot at a guild level: 12 at level 1, 30 at level 10. */
export function guildPlotSize(level: number): number {
  return Math.min(GUILD_PLOT_MAX, GUILD_PLOT_MIN + (Math.max(1, level) - 1) * 2);
}

/** The plot as inclusive block bounds. */
export function guildPlotBounds(level: number): { min: number; max: number } {
  const size = guildPlotSize(level);
  const min = GUILD_HALL_SIZE / 2 - size / 2;
  return { min, max: min + size - 1 };
}

/** Whether a block edit at this cell is inside the plot for the level. The floor itself can't be dug out. */
export function inGuildPlot(level: number, x: number, y: number, z: number): boolean {
  const { min, max } = guildPlotBounds(level);
  return x >= min && x <= max && z >= min && z <= max && y >= 2 && y <= GUILD_BUILD_TOP;
}

export function buildGuildHouse(level = 1): MapDef {
  const S = GUILD_HALL_SIZE;
  const map = createEmptyMap("guild_house", "Guild Hall", S, 20, S, { x: S / 2, y: 2, z: 8 }, true);
  fillFloor(map, 0, 3);
  fillFloor(map, 1, 1);

  // the plot: a plank floor with a stone border one block outside it, and a lamp post at each corner
  const { min, max } = guildPlotBounds(level);
  fillBox(map, min - 1, 1, min - 1, max + 1, 1, max + 1, 3);
  fillBox(map, min, 1, min, max, 1, max, 9);
  for (const [x, z] of [
    [min - 1, min - 1],
    [max + 1, min - 1],
    [min - 1, max + 1],
    [max + 1, max + 1],
  ]) {
    setVoxel(map, x, 2, z, 18);
    setVoxel(map, x, 3, z, 18);
    setVoxel(map, x, 4, z, 32);
  }

  // stone path from the gate to the plot
  fillBox(map, S / 2 - 1, 1, 3, S / 2, 1, min - 1, 3);

  map.portals = [
    {
      id: "to_solhaven",
      from: "guild_house",
      to: "solhaven",
      position: { x: S / 2, y: 2, z: 3 },
      radius: 2,
      // out through the Guild Hall's doorway in town
      spawnOnArrival: { x: 32, y: 2, z: 43 },
      label: "Solhaven",
    },
  ];
  fillBox(map, S / 2 - 1, 2, 2, S / 2, 4, 2, 17);

  map.npcs = [];
  map.spawns = [];
  map.spawn = { x: S / 2, y: 2.1, z: 7.5 };
  return map;
}
