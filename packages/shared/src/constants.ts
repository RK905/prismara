export const TICK_RATE = 20;
export const TICK_MS = 1000 / TICK_RATE;

export const MAX_SP = 100;
export const MAX_EP = 120; // 6 segments × 20
export const EP_SEGMENT = 20;

export const PLAYER_SPEED = 6.5;
export const PLAYER_JUMP_VELOCITY = 9;
export const GRAVITY = 28;
export const PLAYER_RADIUS = 0.35;
export const PLAYER_HEIGHT = 1.7;

export const INTERACT_RANGE = 3;
export const PICKUP_RANGE = 2.5;
export const PROXIMITY_CHAT_RANGE = 40;
export const MAX_PARTY_SIZE = 4;
export const MAX_CHARS_PER_ACCOUNT = 3;
export const MAX_LEVEL = 20;

export const ROOM_CAPACITY = 64;

/**
 * Channels: the two busy open maps run as several copies side by side. Everything else is a
 * private instance (a home, a guild hall, a dungeon, the raid) and has no channel.
 */
export const CHANNEL_MAPS: readonly string[] = ["solhaven", "sunveil", "coral_coast"];
export const CHANNEL_COUNT = 4;
export const hasChannels = (mapId: string) => CHANNEL_MAPS.includes(mapId);

/** The channel a request for `mapId` lands in: 1..CHANNEL_COUNT on a channelled map, none anywhere else. */
export function clampChannel(mapId: string, raw: unknown): number | undefined {
  if (!hasChannels(mapId)) return undefined;
  const n = Math.floor(Number(raw));
  return Number.isFinite(n) ? Math.min(CHANNEL_COUNT, Math.max(1, n)) : 1;
}

/** One row of the channel list. `players` counts every room running that channel. */
export interface ChannelInfo {
  channel: number;
  players: number;
  capacity: number;
}

export const VOXEL_SIZE = 1;

export type ClassId = "bladewarden" | "embermage" | "pathfinder" | "duskblade";
export type MapId = "solhaven" | "sunveil" | "housing" | "guild_house" | "hollow_prism" | "emberfall" | "frostmere" | "cinder_vault" | "glass_cathedral" | "midnight_plaza" | "coral_coast" | "race_solhaven" | "race_coral" | "race_ember" | "race_frost";

export const CLASS_LABELS: Record<ClassId, string> = {
  bladewarden: "Bladewarden",
  embermage: "Embermage",
  pathfinder: "Pathfinder",
  duskblade: "Duskblade",
};

export const MAP_LABELS: Record<MapId, string> = {
  solhaven: "Solhaven",
  sunveil: "Sunveil Meadows",
  housing: "Homestead",
  guild_house: "Guild Hall",
  hollow_prism: "Hollow Prism",
  emberfall: "Emberfall Ridge",
  frostmere: "Frostmere Reach",
  cinder_vault: "Cinder Vault",
  glass_cathedral: "Glass Cathedral",
  midnight_plaza: "Midnight Plaza",
  coral_coast: "Coral Coast",
  race_solhaven: "Sunring Circuit",
  race_coral: "Tidewind Loop",
  race_ember: "Cinder Run",
  race_frost: "Glacier Dash",
};
