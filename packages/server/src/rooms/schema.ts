import { Schema, MapSchema, ArraySchema, defineTypes } from "@colyseus/schema";

/**
 * x, y, z, yaw and anim are not synced fields: the room sends them in `pos` messages, only to
 * the clients close enough to care. See interest.ts.
 */
export class PlayerState extends Schema {
  id: string = "";
  /** Short number that stands for this player in `pos` messages. */
  nid: number = 0;
  characterId: string = "";
  name: string = "";
  classId: string = "";
  level: number = 1;
  x: number = 0;
  y: number = 0;
  z: number = 0;
  yaw: number = 0;
  hp: number = 100;
  maxHp: number = 100;
  sp: number = 100;
  ep: number = 120;
  shards: number = 0;
  xp: number = 0;
  dead: boolean = false;
  skin: number = 0;
  hair: number = 0;
  hairColor: number = 0;
  eyes: number = 0;
  outfit: number = 0;
  weapon: string = "";
  partyId: string = "";
  anim: number = 0;
  mount: string = "";
  /** Guild name shown under the nameplate; empty when guildless. */
  guild: string = "";
}
defineTypes(PlayerState, {
  id: "string",
  characterId: "string",
  name: "string",
  classId: "string",
  nid: "number",
  level: "number",
  hp: "number",
  maxHp: "number",
  sp: "number",
  ep: "number",
  shards: "number",
  xp: "number",
  dead: "boolean",
  skin: "number",
  hair: "number",
  hairColor: "number",
  eyes: "number",
  outfit: "number",
  weapon: "string",
  partyId: "string",
  mount: "string",
  guild: "string",
});

export class MobState extends Schema {
  id: string = "";
  type: string = "";
  x: number = 0;
  y: number = 0;
  z: number = 0;
  hp: number = 0;
  maxHp: number = 0;
  level: number = 1;
  alive: boolean = true;
  isBoss: boolean = false;
  isElite: boolean = false;
  telegraph: number = 0;
  telegraphUntil: number = 0;
}
defineTypes(MobState, {
  id: "string",
  type: "string",
  // a chasing mob moves every tick; float32 is 5 bytes a coordinate where a double is 9
  x: "float32",
  y: "float32",
  z: "float32",
  hp: "number",
  maxHp: "number",
  level: "number",
  alive: "boolean",
  isBoss: "boolean",
  isElite: "boolean",
  telegraph: "number",
  telegraphUntil: "number",
});

export class DropState extends Schema {
  id: string = "";
  itemId: string = "";
  qty: number = 1;
  x: number = 0;
  y: number = 0;
  z: number = 0;
}
defineTypes(DropState, {
  id: "string",
  itemId: "string",
  qty: "number",
  x: "number",
  y: "number",
  z: "number",
});

export class NodeState extends Schema {
  id: string = "";
  type: string = "";
  x: number = 0;
  y: number = 0;
  z: number = 0;
  /** false while the vein is spent and waiting to respawn */
  ready: boolean = true;
}
defineTypes(NodeState, {
  id: "string",
  type: "string",
  x: "number",
  y: "number",
  z: "number",
  ready: "boolean",
});

export class NpcState extends Schema {
  id: string = "";
  name: string = "";
  role: string = "";
  x: number = 0;
  y: number = 0;
  z: number = 0;
}
defineTypes(NpcState, {
  id: "string",
  name: "string",
  role: "string",
  x: "number",
  y: "number",
  z: "number",
});

export class PortalState extends Schema {
  id: string = "";
  label: string = "";
  to: string = "";
  x: number = 0;
  y: number = 0;
  z: number = 0;
  radius: number = 2;
}
defineTypes(PortalState, {
  id: "string",
  label: "string",
  to: "string",
  x: "number",
  y: "number",
  z: "number",
  radius: "number",
});

export class ChatLine extends Schema {
  channel: string = "";
  from: string = "";
  text: string = "";
  at: number = 0;
}
defineTypes(ChatLine, {
  channel: "string",
  from: "string",
  text: "string",
  at: "number",
});

export class WorldState extends Schema {
  mapId: string = "";
  players = new MapSchema<PlayerState>();
  mobs = new MapSchema<MobState>();
  drops = new MapSchema<DropState>();
  nodes = new MapSchema<NodeState>();
  npcs = new ArraySchema<NpcState>();
  portals = new ArraySchema<PortalState>();
  chat = new ArraySchema<ChatLine>();
  /** Server-side counter. Not synced: it would force a patch to every client every tick. */
  tick: number = 0;
}
defineTypes(WorldState, {
  mapId: "string",
  players: { map: PlayerState },
  mobs: { map: MobState },
  drops: { map: DropState },
  nodes: { map: NodeState },
  npcs: [NpcState],
  portals: [PortalState],
  chat: [ChatLine],
});
