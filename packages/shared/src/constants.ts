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

export const VOXEL_SIZE = 1;

export type ClassId = "bladewarden" | "embermage" | "pathfinder";
export type MapId = "solhaven" | "sunveil" | "housing" | "guild_house" | "hollow_prism" | "emberfall" | "frostmere" | "cinder_vault" | "glass_cathedral";

export const CLASS_LABELS: Record<ClassId, string> = {
  bladewarden: "Bladewarden",
  embermage: "Embermage",
  pathfinder: "Pathfinder",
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
};
