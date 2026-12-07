import { Schema, MapSchema, ArraySchema, defineTypes } from "@colyseus/schema";

export class PlayerState extends Schema {
  id: string = "";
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
  level: "number",
  x: "number",
  y: "number",
  z: "number",
  yaw: "number",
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
  anim: "number",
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
  x: "number",
  y: "number",
  z: "number",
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
  tick: "number",
});
