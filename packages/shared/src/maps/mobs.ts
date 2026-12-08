/** Base stats for a field mob of a given type and level. */
export function mobStats(type: string, level: number): { hp: number; atk: number; def: number; xp: number; shards: number } {
  const L = level;
  switch (type) {
    // the Yule mobs fight like the Sunveil mob of the same tier
    case "cube_slime":
    case "jolly_slime":
      return { hp: 40 + L * 12, atk: 4 + L, def: 1, xp: 12 + L * 4, shards: 3 + L };
    case "meadow_sprout":
    case "gingerbrute":
      return { hp: 55 + L * 14, atk: 6 + L, def: 2, xp: 18 + L * 5, shards: 5 + L };
    case "prism_mite":
    case "tinsel_mite":
      return { hp: 70 + L * 16, atk: 8 + L * 1.2, def: 3, xp: 25 + L * 6, shards: 8 + L };
    case "sunveil_brute":
    case "coalheart":
      return { hp: 280 + L * 20, atk: 14 + L, def: 6, xp: 120 + L * 10, shards: 40 };
    case "ember_wisp":
      return { hp: 90 + L * 18, atk: 9 + L * 1.3, def: 4, xp: 30 + L * 8, shards: 8 + L };
    case "ash_crawler":
      return { hp: 120 + L * 20, atk: 10 + L * 1.4, def: 6, xp: 36 + L * 9, shards: 10 + L };
    case "magma_golem":
      return { hp: 200 + L * 24, atk: 12 + L * 1.5, def: 10, xp: 48 + L * 10, shards: 12 + L };
    case "cinder_drake":
      return { hp: 1500 + L * 70, atk: 22 + L * 1.6, def: 12, xp: 400 + L * 20, shards: 120 };
    case "frost_hare":
      return { hp: 150 + L * 20, atk: 12 + L * 1.5, def: 7, xp: 44 + L * 10, shards: 12 + L };
    case "ice_shardling":
      return { hp: 200 + L * 24, atk: 14 + L * 1.6, def: 10, xp: 52 + L * 11, shards: 14 + L };
    case "snow_stalker":
      return { hp: 260 + L * 26, atk: 16 + L * 1.7, def: 12, xp: 60 + L * 12, shards: 16 + L };
    case "frost_colossus":
      return { hp: 2600 + L * 100, atk: 28 + L * 1.8, def: 16, xp: 700 + L * 25, shards: 220 };
    // raid mobs are tuned against ten geared players, far above field mobs of the same level
    case "glass_acolyte":
      return { hp: 4500 + L * 200, atk: 60 + L * 4, def: 14, xp: 160 + L * 12, shards: 40 + L };
    case "prism_sentinel":
      return { hp: 13000 + L * 400, atk: 90 + L * 5, def: 17, xp: 420 + L * 20, shards: 140 };
    default:
      return { hp: 50, atk: 5, def: 1, xp: 10, shards: 2 };
  }
}

/** Display names. Types not listed are title-cased from their id. */
export const MOB_NAMES: Record<string, string> = {
  cube_slime: "Cube Slime",
  meadow_sprout: "Meadow Sprout",
  prism_mite: "Prism Mite",
  sunveil_brute: "Sunveil Brute",
  hollow_warden: "Hollow Warden",
  ember_wisp: "Ember Wisp",
  ash_crawler: "Ash Crawler",
  magma_golem: "Magma Golem",
  cinder_drake: "Cinder Drake",
  frost_hare: "Frost Hare",
  ice_shardling: "Ice Shardling",
  snow_stalker: "Snow Stalker",
  frost_colossus: "Frost Colossus",
  forge_tyrant: "Forge Tyrant",
  glass_acolyte: "Glass Acolyte",
  prism_sentinel: "Prism Sentinel",
  glass_seraph: "The Glass Seraph",
  jolly_slime: "Jolly Slime",
  gingerbrute: "Gingerbrute",
  tinsel_mite: "Tinsel Mite",
  coalheart: "The Coalheart",
};
