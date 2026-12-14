import type { ClassId, MapId } from "./constants.js";

export interface Appearance {
  skin: number;
  hair: number;
  hairColor: number;
  eyes: number;
  outfit: number;
}

export interface InventorySlot {
  itemId: string;
  qty: number;
  /** Enchant level of a piece of gear. It belongs to the item and goes wherever it goes. */
  enchant?: number;
}

export interface Equipment {
  weapon?: string;
  head?: string;
  chest?: string;
  legs?: string;
  accessory?: string;
}

export interface CharacterPublic {
  id: string;
  name: string;
  classId: ClassId;
  level: number;
  appearance: Appearance;
}

export interface AuthUser {
  id: string;
  email: string;
}

/** Client → Server messages */
export type ClientMessage =
  | { type: "move"; seq: number; x: number; y: number; z: number; yaw: number; vx: number; vz: number; jumping?: boolean }
  | { type: "skill"; skillId: string; targetId?: string; aimX?: number; aimY?: number; aimZ?: number }
  | { type: "chat"; channel: "global" | "proximity" | "party" | "guild"; text: string }
  | { type: "interact"; targetId: string }
  | { type: "pickup"; dropId: string }
  | { type: "use_item"; slot: number }
  | { type: "equip"; slot: number }
  | { type: "unequip"; equipSlot: keyof Equipment }
  | { type: "place_block"; x: number; y: number; z: number; blockId: number }
  | { type: "remove_block"; x: number; y: number; z: number }
  | { type: "portal"; portalId: string }
  | { type: "party_invite"; targetName: string }
  | { type: "party_accept" }
  | { type: "party_leave" }
  | { type: "respawn" }
  | { type: "quest_accept"; questId: string }
  | { type: "quest_turn_in"; questId: string }
  | { type: "shop_buy"; npcId: string; itemId: string; qty: number }
  | { type: "shop_sell"; npcId: string; slot: number; qty: number }
  | { type: "skill_upgrade"; skillId: string }
  | { type: "enchant"; equipSlot: keyof Equipment; charges?: number }
  | { type: "dismantle"; slot: number; itemId: string }
  | { type: "core_buy"; npcId: string; coreId: string }
  | { type: "core_equip"; slot: number; coreId: string | null }
  | { type: "channel"; channel: number }
  | { type: "mount"; mountId: string | null }
  | { type: "cash_sync" }
  /** Take today's login calendar reward. */
  | { type: "calendar_claim" }
  /** Wear an earned achievement's title under the name, or none. */
  | { type: "title_set"; id: string | null }
  | { type: "cash_buy"; id: string }
  | { type: "cash_wear"; kind: "outfit" | "mount" | "aura"; id: string | null }
  | { type: "lfg_post"; activity: string; note: string }
  | { type: "lfg_remove" }
  | { type: "lfg_list" }
  | { type: "party_decline" }
  | { type: "party_kick"; characterId: string }
  | { type: "party_promote"; characterId: string }
  | { type: "party_goto"; characterId: string }
  /** Let a friend into your home, wherever they are. */
  | { type: "home_invite"; targetName: string }
  /** Go to someone's home: by character id (an invite, a party member) or by name. */
  | { type: "home_visit"; ownerId?: string; name?: string }
  /** Owner only: who may come in. */
  | { type: "home_door"; door: "locked" | "friends" | "open" }
  /** Owner only: send a visitor back to town. */
  | { type: "home_kick"; name: string }
  /** Ask a party finder poster to invite you. */
  | { type: "party_ask"; characterId: string }
  | { type: "bounty_claim"; id: string }
  | { type: "bounty_reroll"; slot: number }
  | { type: "bounty_chest" }
  | { type: "bounty_weekly" }
  | { type: "bounty_buy"; entryId: string }
  | { type: "gather"; nodeId: string }
  | { type: "craft"; npcId: string; recipeId: string; qty: number }
  | { type: "craft_cancel" }
  | { type: "reel" }
  /** The reeling game is over: you kept the fish in the zone long enough, or you didn't. */
  | { type: "reel_end"; ok: boolean }
  /** Ask for the server-wide fish records and the derby standings. */
  | { type: "fish_info" }
  /** Trade Derby Medals with Old Tully. */
  | { type: "derby_buy"; itemId: string }
  | { type: "score_save"; slot: number; name: string; text: string }
  | { type: "score_delete"; slot: number }
  | { type: "perform"; slot: number }
  | { type: "perform_stop" }
  | { type: "guild_info" }
  | { type: "guild_create"; name: string }
  | { type: "guild_invite"; targetName: string }
  | { type: "guild_accept" }
  | { type: "guild_decline" }
  | { type: "guild_leave" }
  | { type: "guild_kick"; characterId: string }
  | { type: "guild_role"; characterId: string; role: "leader" | "officer" | "member" }
  | { type: "guild_checkin" }
  | { type: "guild_donate"; amount: number }
  | { type: "guild_notice"; text: string }
  | { type: "guild_house" }
  | { type: "assistant_hire"; npcId: string }
  | { type: "assistant_renew" }
  | { type: "assistant_talk" }
  | { type: "assistant_job"; recipeId: string; qty: number }
  | { type: "assistant_cancel" }
  | { type: "design_wear"; id: string | null }
  /** Sign up with a Rally Marshal for their track, drop out again, or say you are ready to go now. */
  | { type: "race_join"; trackId: string }
  | { type: "race_leave" }
  | { type: "race_ready" }
  /** Ask for the leaderboard, and the queue of a track if one is named. */
  | { type: "race_info"; trackId?: string }
  | { type: "race_upgrade"; stat: string }
  /** Claim the Prism Roadster, once the wins are there. */
  | { type: "race_redeem" }
  /** Which learned mount V calls; null goes back to the first one learned. */
  | { type: "mount_pick"; mountId: string | null }
  /** On the track: use the held item, cash in a charged drift, ask to be put back on the road, or go home early. */
  | { type: "race_item" }
  | { type: "race_drift" }
  | { type: "race_reset" }
  | { type: "race_exit" };

export interface ChatEvent {
  channel: string;
  from: string;
  text: string;
  at: number;
}

export interface DamageEvent {
  sourceId: string;
  targetId: string;
  damage: number;
  crit: boolean;
  skillId: string;
}

export interface DropEvent {
  id: string;
  itemId: string;
  qty: number;
  x: number;
  y: number;
  z: number;
}

export interface JoinOptions {
  token: string;
  characterId: string;
  mapId?: MapId;
  housingOwnerId?: string;
  /** Map the player just left through a portal, so they arrive at the gate that leads back. */
  fromMapId?: MapId;
  /** The race this join is for, on a race map. */
  raceId?: string;
}
