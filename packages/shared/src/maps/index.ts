import type { MapId } from "../constants.js";
import { settleNpcs, type MapDef } from "./builder.js";
import { buildSolhaven } from "./solhaven.js";
import { buildSunveil } from "./sunveil.js";
import { buildHousingTemplate } from "./housing.js";
import { buildGuildHouse } from "./guild_house.js";
import { buildHollowPrism } from "./hollow_prism.js";
import { buildEmberfall } from "./emberfall.js";
import { buildFrostmere } from "./frostmere.js";
import { buildCinderVault } from "./cinder_vault.js";
import { buildGlassCathedral } from "./glass_cathedral.js";
import { buildMidnightPlaza } from "./midnight_plaza.js";
import { buildCoralCoast } from "./coral_coast.js";
import { buildRaceTrack } from "./racetrack.js";

const cache = new Map<MapId, MapDef>();

export function getMap(id: MapId): MapDef {
  let map = cache.get(id);
  if (!map) {
    switch (id) {
      case "solhaven":
        map = buildSolhaven();
        break;
      case "sunveil":
        map = buildSunveil();
        break;
      case "housing":
        map = buildHousingTemplate();
        break;
      case "guild_house":
        map = buildGuildHouse();
        break;
      case "hollow_prism":
        map = buildHollowPrism();
        break;
      case "emberfall":
        map = buildEmberfall();
        break;
      case "frostmere":
        map = buildFrostmere();
        break;
      case "cinder_vault":
        map = buildCinderVault();
        break;
      case "glass_cathedral":
        map = buildGlassCathedral();
        break;
      case "midnight_plaza":
        map = buildMidnightPlaza();
        break;
      case "coral_coast":
        map = buildCoralCoast();
        break;
      case "race_solhaven":
      case "race_coral":
      case "race_ember":
      case "race_frost":
        map = buildRaceTrack(id);
        break;
      default:
        throw new Error(`Unknown map: ${id}`);
    }
    settleNpcs(map);
    cache.set(id, map);
  }
  return map;
}

export function cloneMapVoxels(map: MapDef): Uint8Array {
  return new Uint8Array(map.voxels);
}

export * from "./builder.js";
export * from "./housing.js";
export * from "./guild_house.js";
export * from "./festive.js";
export * from "./midnight_plaza.js";
export * from "./yule.js";
export * from "./racetrack.js";
