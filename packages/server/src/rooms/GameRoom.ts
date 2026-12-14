import { Room, type Client } from "@colyseus/core";
import {
  ACHIEVEMENT_LIST,
  ACHIEVEMENTS,
  BUNDLES,
  COSMETICS,
  achievementValue,
  killStats,
  type StatKey,
  YULE_NPC_ID,
  addNanHolly,
  addYuleMobs,
  ballDropAt,
  clampChannel,
  decorateSolhaven,
  hasHerald,
  newYearOf,
  questInSeason,
  seasonPhase,
  seasonTheme,
  yuleActive,
  type SeasonPhase,
  type Worn,
} from "@lumerus/shared";
import { LEVEL_STEPS, accountKey, characterKey, track, trackOnce } from "../analytics.js";
import { tally } from "../stats.js";
import { onInviteNews, payInvite, tellAccount } from "../invites.js";
import { accountShop, buyListing, claimCalendar, shopState, type AccountShop } from "../shop/store.js";
import { worldNow } from "../clock.js";
import { guildChat, guildOnJoin, guildOnLeave, guildSeat, handleGuildMessage, isGuildMessage } from "../guilds.js";
import {
  everyoneOnline,
  partyAccept,
  partyAsk,
  partyChat,
  partyDecline,
  partyIdOf,
  partyInvite,
  partyKick,
  partyLeave,
  partyMemberPresence,
  partyOnJoin,
  partyOnLeave,
  partyPromote,
} from "../parties.js";
import { claimPrizes, derbyInfo, derbyWeighIn, offPrize, onPrize } from "../derby.js";
import { allRecords, offerRecord } from "../fishrecords.js";
import { offerTrackRecord, pendingRace, raceBoard, raceJoin, raceLeave, raceQueueInfo, raceReady, standingWrite, type PendingRace } from "../racing.js";
import { RaceDirector } from "./race.js";
import { homeInvite, homeOwner, homeOwnerByName, revokePass, setDoor, tellOwner, visitRefusal } from "../homes.js";
import {
  RACE_KART,
  RACE_MOUNT,
  RACE_NPC_ROLE,
  TRACK_OF_HOME,
  TRACK_SPECS,
  isRaceMap,
  kartUpgradeBlocker,
  kartUpgradeCost,
  raceReward,
  raceRoadBlocks,
  roadsterBlocker,
  trackLayout,
  type KartStatId,
  type RaceHome,
  type RaceMapId,
  applyHousingBlueprint,
  MAP_LABELS,
  gearGateStatus,
  gearScore,
  ENCHANT_CHARGE_CAP,
  ENCHANT_DUST,
  dismantleYield,
  enchantChance,
  usefulCharges,
  ASSISTANT_HIRE_COST,
  ASSISTANT_NAME,
  ASSISTANT_NPC_ID,
  ASSISTANT_STATION,
  ASSISTANT_UPKEEP,
  ASSISTANT_XP_SHARE,
  STATION_BLOCK_ID,
  STATION_ITEM_ID,
  assistantActive,
  assistantBonusChance,
  assistantItemMs,
  assistantJobBlocker,
  canTalkToday,
  contractEnd,
  buildGuildHouse,
  guildLevel,
  inGuildPlot,
  applyResourceCosts,
  BLOCKS,
  canAffordSkill,
  computeDamage,
  levelThreatMul,
  EP_REGEN_DELAY_MS,
  EP_REGEN_PER_SEC,
  getMap,
  getSkill,
  ENCHANT_MATERIAL,
  CLASS_INSTRUMENT,
  FISH_BITE_MS,
  FISH_CHARACTER_XP,
  FISH_WAIT_MS,
  ANIM_FISHING,
  bestRod,
  spotBlocker,
  FISH_SPOTS,
  isFishingSpot,
  rollWeight,
  isTrophy,
  fightParams,
  formatWeight,
  DERBY_SHOP,
  DERBY_MAP,
  type Catch,
  type FightParams,
  type RodStats,
  type Water,
  WATER,
  fishBlocker,
  MUSIC_DAILY_XP,
  parseScore,
  PERFORM_COOLDOWN_MS,
  rollCatch,
  SCORE_NAME_MAX,
  SCORE_SLOTS,
  scoreXp,
  BUFFS,
  buffTotals,
  craftBlocker,
  CRAFT_MS,
  gatherBlocker,
  GATHER_RANGE,
  NODE_TYPES,
  professionLevel,
  PROFESSIONS,
  RECIPES,
  toolBonus,
  utcDay,
  LFG_ACTIVITIES,
  LFG_TTL_MS,
  MOUNTS,
  MOUNT_LEVEL,
  enchantBlocker,
  maxEnchantFor,
  enchantCost,
  gearTotalsEnchanted,
  normalizeProgress,
  rankedSkill,
  skillUpgradeBlocker,
  type CharacterProgress,
  type LfgListing,
  HP_REGEN_PER_SEC,
  ITEMS,
  MAX_EP,
  PARTY_SHARE_RANGE,
  PARTY_LOOT_LOCK_MS,
  PARTY_GOTO_COOLDOWN_MS,
  PARTY_GOTO_COMBAT_MS,
  BUILD_REACH,
  HOME_VISIT_COOLDOWN_MS,
  isHomeDoor,
  type HomeDoor,
  type HomeInfo,
  partyShare,
  BOUNTIES,
  WEEKLY_BOUNTIES,
  BOUNTY_SHOP,
  BOUNTY_XP_PCT,
  BOUNTY_SHARDS,
  BOUNTY_MARKS,
  BOUNTY_CHEST,
  WEEKLY_REWARD,
  freshBounties,
  bountyMatches,
  bountyProgress,
  rerollBounty,
  rerollCost,
  MAX_SP,
  MOB_DROPS,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  PROXIMITY_CHAT_RANGE,
  ROOM_CAPACITY,
  SP_REGEN_PER_SEC,
  statsFor,
  TICK_MS,
  xpToNext,
  INVITE_LEVEL,
  type Appearance,
  type ClientMessage,
  type Equipment,
  type InventorySlot,
  type MapDef,
  type MapId,
  type ClassId,
  getVoxel,
  isSolidAt,
  equipBlocker,
  QUESTS,
  SHOPS,
  skillUnlocked,
  bagRoomFor,
  buyPrice,
  sellPrice,
  npcQuest,
  questBlocker,
  questReady,
  turnInNpc,
  type QuestState,
  CLASSES,
  CORES,
  REGEN_FLUSH_TICKS,
  INTEREST_LEAVE,
  coreBuyBlocker,
  coreTotals,
  isRaidMap,
  MOB_NAMES,
  mobRadius,
  pushOutOf,
  PLAYER_BODY_RADIUS,
  BODY_BLOCK_HEIGHT,
  CONTACT_REACH,
  CONTACT_DAMAGE_MUL,
  CONTACT_ELITE_MUL,
  CONTACT_BOSS_MUL,
  CONTACT_INVULN_MS,
  KNOCKBACK_DISTANCE,
  KNOCKBACK_MS,
  MOB_HIT_PUSH,
  MOB_CRIT_PUSH,
  MOB_STAGGER_MS,
} from "@lumerus/shared";
import { prisma } from "../db.js";
import { RAID_TEST_SIZE, RaidDirector, raidLockedOut } from "./raid.js";
import { PositionSync, inEarshot } from "./interest.js";
import { liveSession } from "../auth/routes.js";
import { claimCharacter, type Claim } from "../sessions.js";
import type { Prisma } from "@prisma/client";
import { NodeState,
  DropState,
  MobState,
  NpcState,
  PlayerState,
  PortalState,
  WorldState,
} from "./schema.js";

interface InternalPlayer {
  /** Stops this player hearing about their invites, on leave. */
  inviteOff?: () => void;
  /** When stats were last sent to the client; kills are frequent, so the count goes out in batches. */
  statsSentAt?: number;
  sessionId: string;
  characterId: string;
  userId: string;
  inventory: InventorySlot[];
  equipment: Equipment;
  atkBonus: number;
  defBonus: number;
  bagFullAt?: number;
  gateWarned?: { portalId: string; at: number };
  quests: QuestState;
  progress: CharacterProgress;
  /** Cash shop cosmetics the account owns, as last read from the database. */
  cosmetics: string[];
  gems: number;
  skillCd: Map<string, number>;
  lastEpUse: number;
  /** Regen earned but not yet handed out; it reaches the synced value in whole points. */
  regen: { hp: number; sp: number; ep: number };
  lastMoveAt: number;
  /** Background saving: when to look next, what was last written, and whether a write is under way. */
  nextSaveAt: number;
  savedKey: string;
  positionSavedAt: number;
  saving: boolean;
  /** The tail of this character's queue of saves. */
  saveChain: Promise<void>;
  guardUntil: number;
  /** A bump from a mob cannot land again before this. */
  contactUntil?: number;
  /** While a knockback plays out the client moves faster than it could walk. */
  knockUntil?: number;
  /** share of damage the active guard soaks, from the ranked skill */
  guardBlock?: number;
  /** A cash shop purchase is under way: one at a time. */
  buying?: boolean;
  /** Last time this player took damage, and last "go to" a party member. */
  hurtAt?: number;
  gotoAt?: number;
  /** Last trip to someone's home, for the cooldown. */
  homeVisitAt?: number;
  homeAskAt?: number;
  /** A vein being worked: finishes at `doneAt` unless the player moves off or is interrupted. */
  gathering?: { nodeId: string; doneAt: number; x: number; z: number };
  /** A forge batch in progress, one item every CRAFT_MS. */
  crafting?: { recipeId: string; npcId: string; left: number; nextAt: number };
  /** A line in the water. `biteUntil` is set once something bites. */
  lastBuildNotice?: number;
  fishing?: {
    nodeId: string;
    biteAt: number;
    biteUntil?: number;
    x: number;
    z: number;
    water: Water;
    rod: RodStats;
    /** Once hooked: what is on the line, rolled by the server, and the fight that started. */
    hooked?: { c: Catch; weight: number; startedAt: number; params: FightParams };
  };
  /** Stops Coral Derby prizes being paid into this room. */
  prizeOff?: () => void;
  /** A piece being performed, and the XP it pays if it is finished. */
  performing?: { endsAt: number; xp: number; key: string; x: number; z: number };
  lastPerformAt?: number;
  seq: number;
  vx: number;
  vz: number;
}

interface InternalMob {
  spawnId: string;
  home: { x: number; y: number; z: number };
  wander: number;
  respawnMs: number;
  atk: number;
  def: number;
  xp: number;
  shards: number;
  type: string;
  attackCd: number;
  telegraphSkill: number;
  deadAt: number;
  targetId: string | null;
  aiTimer: number;
  /** False while no player is anywhere near: the mob does nothing and nobody is told about it. */
  awake?: boolean;
  /** Body radius on the ground, for blocking and contact. */
  radius: number;
  /** Reeling from a hit: no chasing and no swinging until then. */
  staggerUntil?: number;
  /** Called in by a dungeon boss: hunts across the whole room, drops nothing, goes when the boss resets. */
  summoned?: boolean;
  /** Dungeon boss: last time a living player was in reach, waves of adds already called (bits), and enraged. */
  engagedAt?: number;
  wavesDone?: number;
  enraged?: boolean;
}

/** A dungeon boss with nobody in reach this long heals to full and starts over. */
const BOSS_LEASH_MS = 10_000;

/** Party finder listings, shared by every map room in this server process. */
const lfgBoard = new Map<string, LfgListing>();

function lfgListings(): LfgListing[] {
  const now = Date.now();
  for (const [id, l] of lfgBoard) if (now - l.at > LFG_TTL_MS) lfgBoard.delete(id);
  return [...lfgBoard.values()].sort((a, b) => b.at - a.at);
}

/** Cell size of the per-tick player grid the mob AI searches. */
const GRID_CELL = 16;
/** Close code for a session that lost its character to a newer one. */
const SUPERSEDED = 4010;

/** A character is looked at for saving this often; the first look is at a random point in the window so a room never saves all at once. */
const SAVE_EVERY_MS = 15_000;
/** Standing somewhere new is not worth a write on its own more often than this. */
const SAVE_POSITION_MS = 120_000;
/** Most characters written per second by the background saver. */
const SAVE_BATCH = 12;

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function dist(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  const dz = az - bz;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function rollDrops(type: string): { itemId: string; qty: number }[] {
  const table = MOB_DROPS[type] || [];
  const out: { itemId: string; qty: number }[] = [];
  for (const e of table) {
    if (Math.random() < e.chance) {
      const qty = e.min + Math.floor(Math.random() * (e.max - e.min + 1));
      out.push({ itemId: e.itemId, qty });
    }
  }
  return out;
}

/** What a client may send from a race track. */
const RACE_MESSAGES = new Set<ClientMessage["type"]>(["move", "chat", "race_item", "race_drift", "race_reset", "race_exit", "race_info", "title_set", "cash_sync"]);

/** Where a knocked-out player wakes up. */
const TOWN_MAP = "solhaven";

export class GameRoom extends Room<WorldState> {
  /** ROOM_CAPACITY in the environment overrides the default, for load tests and for tuning a deployment. */
  maxClients = Math.floor(Number(process.env.ROOM_CAPACITY)) || ROOM_CAPACITY;

  private map!: MapDef;
  private mapId!: MapId;
  private internals = new Map<string, InternalPlayer>();
  private mobInternals = new Map<string, InternalMob>();
  /** Drops from a party's kill: only that party may pick them up until `until`. */
  private dropLocks = new Map<string, { partyId: string; until: number }>();
  private dropSeq = 0;
  private housingOwnerId: string | null = null;
  /** In a Homestead: whose it is and who may come in, as told to everyone inside. */
  private home: { ownerName: string; door: HomeDoor } | null = null;
  /** Guild hall only: the guild level the plot was laid out for, and the template edits are diffed against. */
  private guildPlotLevel = 1;
  private housingTemplate: MapDef | null = null;
  /** Set on the raid map only. */
  private raid: RaidDirector | null = null;
  /** Set on a race track only: the race this room was opened for, and who was sent to it. */
  private race: RaceDirector | null = null;
  private raceEntry: PendingRace | null = null;
  private positions = new PositionSync();
  private nextNid = 1;
  private freeNids: number[] = [];
  private nextMobNid = 1;
  private simulationInterval?: ReturnType<typeof setInterval>;
  private saveInterval?: ReturnType<typeof setInterval>;

  /** 1..CHANNEL_COUNT on Solhaven and Sunveil, undefined on every private instance. */
  private channel: number | undefined;

  /** The season this room was dressed for. */
  private phase: SeasonPhase = "";
  /** Whether this room was built inside the Yule window (Nan Holly in town, Christmas mobs in Sunveil). */
  private yule = false;

  /**
   * The calendar moved on while this room was open: close it to newcomers and walk everyone
   * through the door again, so they land in a room dressed for the new season. Midnight Plaza
   * simply sends its guests home when the event is over.
   */
  private checkSeason() {
    const now = worldNow();
    const phase = seasonPhase(now);
    const yule = yuleActive(now);
    if (this.mapId === "sunveil") {
      // the Christmas mobs come and go with the Yule window: hand everyone over to a fresh meadow,
      // standing where they stood
      if (yule === this.yule) return;
      this.yule = yule;
      void this.lock();
      for (const client of this.clients) {
        client.send("notice", { text: yule ? "Something festive is stirring in the meadow..." : "The Yule mischief-makers have gone home until next December." });
        client.send("transfer", { mapId: "sunveil", channel: this.channel ?? 1, fromMapId: "sunveil" });
      }
      return;
    }
    const yuleMoved = this.mapId === "solhaven" && yule !== this.yule;
    if (yuleMoved && !yule && phase === this.phase) {
      // midnight on New Year's Day: the town keeps its party and its fireworks, Nan Holly simply goes home
      this.yule = false;
      this.removeNpc(YULE_NPC_ID);
      return;
    }
    if (phase === this.phase && !yuleMoved) return;
    this.phase = phase;
    this.yule = yule;
    void this.lock();
    const over = this.mapId === "midnight_plaza" && !hasHerald(phase);
    for (const client of this.clients) {
      if (over) client.send("notice", { text: "Midnight Plaza has closed until next year." });
      client.send("transfer", { mapId: "solhaven", channel: this.channel ?? 1, atSpawn: over || undefined, fromMapId: over ? undefined : "solhaven" });
    }
  }

  async onCreate(options: { mapId?: MapId; housingOwnerId?: string; channel?: number; raceId?: string }) {
    this.setState(new WorldState());
    this.mapId = (options.mapId || "solhaven") as MapId;
    this.housingOwnerId = options.housingOwnerId || null;
    // the matchmaker filed this room under whatever the client sent; file it under the real channel
    this.channel = clampChannel(this.mapId, options.channel);
    if (this.channel === undefined) delete this.listing.channel;
    else this.listing.channel = this.channel;

    let map = getMap(this.mapId);
    if (this.mapId === "guild_house") {
      // one private hall per guild; the plot is as big as the guild's level allows
      const guild = this.housingOwnerId ? await prisma.guild.findUnique({ where: { id: this.housingOwnerId } }) : null;
      if (!guild) throw new Error("No such guild");
      this.guildPlotLevel = guildLevel(guild.xp);
      this.housingTemplate = buildGuildHouse(this.guildPlotLevel);
      map = applyHousingBlueprint(this.housingTemplate, parseJson<{ x: number; y: number; z: number; id: number }[]>(guild.housing, []));
      this.setMetadata({ mapId: this.mapId, housingOwnerId: this.housingOwnerId });
    } else if (this.mapId === "housing" && this.housingOwnerId) {
      const char = await prisma.character.findUnique({ where: { id: this.housingOwnerId } });
      if (!char) throw new Error("No such home");
      this.home = { ownerName: char.name, door: isHomeDoor(char.homeDoor) ? char.homeDoor : "friends" };
      const edits = char ? parseJson<{ x: number; y: number; z: number; id: number }[]>(char.housing, []) : [];
      map = applyHousingBlueprint(getMap("housing"), edits);
      this.setMetadata({ mapId: this.mapId, housingOwnerId: this.housingOwnerId });
    } else {
      // Clone voxels so housing edits / dungeon don't mutate shared cache incorrectly for housing
      map = {
        ...map,
        voxels: new Uint8Array(map.voxels),
        portals: [...map.portals],
        npcs: [...map.npcs],
        spawns: map.spawns.map((s) => ({ ...s, position: { ...s.position } })),
      };
      this.setMetadata({ mapId: this.mapId, channel: this.channel });
    }

    // seasonal dressing goes on this room's own copy of the town
    this.phase = seasonPhase(worldNow());
    this.yule = yuleActive(worldNow());
    if (this.mapId === "solhaven") decorateSolhaven(map, this.phase, newYearOf(worldNow()));
    if (this.mapId === "solhaven" && this.yule) addNanHolly(map);
    if (this.mapId === "sunveil" && this.yule) addYuleMobs(map);
    if (this.mapId === "solhaven" || this.mapId === "midnight_plaza" || this.mapId === "sunveil") this.clock.setInterval(() => this.checkSeason(), 20_000);

    this.map = map;
    this.state.mapId = this.mapId;

    for (const npc of map.npcs) {
      const n = new NpcState();
      n.id = npc.id;
      n.name = npc.name;
      n.role = npc.role;
      n.x = npc.position.x;
      n.y = npc.position.y;
      n.z = npc.position.z;
      this.state.npcs.push(n);
    }

    for (const node of map.nodes ?? []) {
      const ns = new NodeState();
      ns.id = node.id;
      ns.type = node.type;
      ns.x = node.position.x;
      ns.y = node.position.y;
      ns.z = node.position.z;
      this.state.nodes.set(node.id, ns);
    }

    for (const p of map.portals) {
      const ps = new PortalState();
      ps.id = p.id;
      ps.label = p.label;
      ps.to = p.to;
      ps.x = p.position.x;
      ps.y = p.position.y;
      ps.z = p.position.z;
      ps.radius = p.radius;
      this.state.portals.push(ps);
    }

    for (const spawn of map.spawns) {
      this.spawnMob(spawn);
    }

    if (isRaceMap(this.mapId)) this.openRace(this.mapId, options.raceId);

    if (isRaidMap(this.mapId)) {
      this.raid = new RaidDirector({
        state: this.state,
        clients: this.clients,
        broadcast: (type, msg) => this.broadcast(type, msg),
        mobAtk: (id) => this.mobInternals.get(id)?.atk ?? 0,
        resetMob: (id) => this.resetMob(id),
        damagePlayer: (sid, amount, sourceId) => this.damagePlayer(sid, amount, sourceId),
        respawnPlayer: (sid) => {
          const p = this.state.players.get(sid);
          const i = this.internals.get(sid);
          if (p && i) this.respawnPlayer(p, i);
        },
        setVoxel: (x, y, z, id) => {
          this.map.voxels[y * this.map.size.x * this.map.size.z + z * this.map.size.x + x] = id;
          this.broadcast("voxel", { x, y, z, id });
        },
        characterId: (sid) => this.internals.get(sid)?.characterId,
        payClear: async (sid, amount, lockout) => {
          const i = this.internals.get(sid);
          if (!i) return false;
          // the lockout row and the sigils are one write: no pay without the lock, no lock without the pay
          i.progress.sigils += amount;
          try {
            await this.persistWith(sid, [lockout]);
          } catch {
            i.progress.sigils -= amount;
            return false;
          }
          this.clients.find((c) => c.sessionId === sid)?.send("progress", i.progress);
          this.bumpStats(sid, ["raid"]);
          return true;
        },
        lock: () => void this.lock(),
      });
      // exactly this many: the room is full when the raid can start
      this.maxClients = this.raid.need;
    }

    this.onMessage("*", (client, type, message) => {
      this.handleMessage(client, { type, ...(message as object) } as ClientMessage);
    });

    // Also accept typed messages sent as full objects
    this.onMessage("msg", (client, message: ClientMessage) => {
      this.handleMessage(client, message);
    });

    this.simulationInterval = setInterval(() => this.tick(), TICK_MS);
    this.saveInterval = setInterval(() => this.saveDue(), 1000);
    // a player online across midnight UTC gets a fresh bounty board without having to do anything
    this.clock.setInterval(() => {
      this.internals.forEach((internal, sid) => {
        const player = this.state.players.get(sid);
        if (player && this.rollBounties(internal, player)) this.clients.find((c) => c.sessionId === sid)?.send("progress", internal.progress);
      });
    }, 30_000);

    this.setSeatReservationTime(20);
  }

  async onAuth(client: Client, options: { token?: string; characterId?: string; channel?: unknown }) {
    if (!options?.token || !options?.characterId) throw new Error("Missing auth");
    // a channel that is out of range, or sent for a private instance, would open a stray copy of the map
    if (options.channel !== undefined && options.channel !== this.channel) throw new Error("No such channel");
    const payload = await liveSession(options.token);
    if (!payload) throw new Error("Invalid token");
    const owned = await prisma.character.findFirst({ where: { id: options.characterId, userId: payload.userId }, select: { id: true } });
    if (!owned) throw new Error("Character not found");
    // one live session per character: whoever holds it leaves and saves before this one reads a thing
    let superseded = false;
    const claim = await claimCharacter(owned.id, () => {
      superseded = true;
      client.leave(SUPERSEDED);
    });
    try {
      const auth = await this.admit(client, payload.userId, owned.id, claim);
      // lost the character to a newer session, or hung up, while still at the door: refuse here,
      // where the room still counts the seat back out and the hold is let go
      if (superseded || client.readyState !== 1) throw new Error("Superseded");
      return auth;
    } catch (err) {
      this.claims.delete(client.sessionId);
      claim.release();
      throw err;
    }
  }

  private async admit(client: Client, userId: string, characterId: string, claim: Claim) {
    const character = await prisma.character.findUnique({ where: { id: characterId } });
    if (!character) throw new Error("Character not found");
    // a hard gear door holds here too, so joining the room directly can't skip the portal's check
    const score = gearScore(parseJson<Equipment>(character.equipment, {}), normalizeProgress(parseJson(character.progress, {})).enchants);
    const raidTest = RAID_TEST_SIZE > 0 && isRaidMap(this.mapId);
    if (gearGateStatus(this.mapId, score)?.hard && !raidTest) throw new Error("Gear score too low");
    // the weekly lockout holds at the door of the room, not only at the portal
    if (isRaidMap(this.mapId) && (await raidLockedOut(character.id))) throw new Error("Already cleared this week");
    if (this.mapId === "guild_house") {
      const membership = await prisma.guildMember.findUnique({ where: { characterId: character.id } });
      if (!membership || membership.guildId !== this.housingOwnerId) throw new Error("Guild members only");
    }
    if (this.mapId === "housing") {
      // the door holds here too, so joining the room directly can't skip the visit check
      if (!this.housingOwnerId) throw new Error("No such home");
      const refusal = await visitRefusal(this.housingOwnerId, character.id);
      if (refusal) throw new Error(refusal);
    }
    if (this.mapId === "midnight_plaza" && !hasHerald(seasonPhase(worldNow()))) throw new Error("Midnight Plaza is closed");
    // a race room takes the racers its queue sent, and only until the lights start
    if (this.race) {
      if (!this.raceEntry?.entrants.some((e) => e.characterId === character.id)) throw new Error("You are not entered in this race");
      if (this.race.phase !== "waiting") throw new Error("That race has already started");
    }
    const shop = await accountShop(userId);
    this.claims.set(client.sessionId, claim);
    return { userId, character, shop };
  }

  /** The hold each session has on its character, from the door until it has left and saved. */
  private claims = new Map<string, Claim>();

  async onJoin(client: Client, options: { fromMapId?: string } | undefined, auth?: { userId: string; character: any; shop?: AccountShop }) {
    try {
      if (!auth?.character) throw new Error("Unauthorized join");
      this.enter(client, options, auth.character, auth.shop ?? { gems: 0, owned: [], calendar: { claimed: 0, lastDay: -1, next: null, resetIn: 0 } });
      this.claims.get(client.sessionId)?.joined();
    } catch (err) {
      this.claims.get(client.sessionId)?.release();
      this.claims.delete(client.sessionId);
      throw err;
    }
  }

  private enter(client: Client, options: { fromMapId?: string } | undefined, character: any, shop: AccountShop) {
    const appearance = parseJson<Appearance>(character.appearance, {
      skin: 0,
      hair: 0,
      hairColor: 0,
      eyes: 0,
      outfit: 0,
    });
    const inventory = parseJson<InventorySlot[]>(character.inventory, []).map((s) => {
      const ench = Math.floor(Number(s.enchant) || 0);
      const top = maxEnchantFor(ITEMS[s.itemId]);
      return ench > 0 && top > 0 ? { itemId: s.itemId, qty: s.qty, enchant: Math.min(ench, top) } : { itemId: s.itemId, qty: s.qty };
    });
    const equipment = parseJson<Equipment>(character.equipment, {});
    const quests = parseJson<QuestState>(character.quests, {});
    const classId = character.classId as ClassId;
    const stats = statsFor(classId, character.level);

    const progress = normalizeProgress(parseJson<Partial<CharacterProgress>>(character.progress, {}));
    const gear = gearTotalsEnchanted(equipment, progress.enchants);
    const atkBonus = gear.atk;
    const defBonus = gear.def;
    const hpBonus = gear.hp;

    const player = new PlayerState();
    player.nid = this.freeNids.pop() ?? this.nextNid++; // reused, so the numbers stay small however long the room lives
    player.id = client.sessionId;
    player.characterId = character.id;
    player.name = character.name;
    player.classId = classId;
    player.level = character.level;
    // a channel switch arrives from the same map: stand where you stood
    const sameSpot = options?.fromMapId === this.mapId && character.mapId === this.mapId && this.channel !== undefined;
    const arrival = sameSpot ? { x: character.posX, y: character.posY, z: character.posZ } : this.arrivalPoint(options?.fromMapId);
    player.x = arrival.x;
    player.z = arrival.z;
    // stand on whatever ground is actually there, never inside it
    let sy = Math.floor(arrival.y);
    while (sy < this.map.size.y - 2 && isSolidAt(this.map, player.x, sy, player.z)) sy++;
    while (sy > 0 && !isSolidAt(this.map, player.x, sy - 0.5, player.z)) sy--;
    player.y = sy + 0.01;
    player.hp = stats.maxHp + hpBonus;
    player.maxHp = stats.maxHp + hpBonus;
    player.sp = MAX_SP;
    player.ep = MAX_EP;
    player.shards = character.shards;
    player.xp = character.xp;
    player.skin = appearance.skin;
    player.hair = appearance.hair;
    player.hairColor = appearance.hairColor;
    player.eyes = appearance.eyes;
    player.outfit = appearance.outfit;
    this.showGear(player, equipment, progress.worn, shop.owned);
    player.honor = progress.title ? ACHIEVEMENTS[progress.title]?.title ?? "" : "";
    if (this.race) {
      // onto the grid, in a kart
      const slot = this.race.join(client.sessionId, character.name, progress.racing.upgrades, Date.now());
      if (!slot) throw new Error("That race has already started");
      player.x = slot.x;
      player.z = slot.z;
      player.y = this.race.layout.groundY + 0.01;
      player.yaw = slot.yaw;
      player.mount = RACE_KART;
    }
    this.state.players.set(client.sessionId, player);

    this.internals.set(client.sessionId, {
      sessionId: client.sessionId,
      characterId: character.id,
      userId: character.userId,
      inventory,
      equipment,
      atkBonus,
      defBonus,
      quests,
      progress,
      cosmetics: shop.owned,
      gems: shop.gems,
      skillCd: new Map(),
      lastEpUse: 0,
      regen: { hp: 0, sp: 0, ep: 0 },
      lastMoveAt: 0,
      nextSaveAt: Date.now() + Math.random() * SAVE_EVERY_MS,
      savedKey: "",
      positionSavedAt: Date.now(),
      saving: false,
      saveChain: Promise.resolve(),
      guardUntil: 0,
      seq: 0,
      vx: 0,
      vz: 0,
    });

    this.listenForInvites(client, player, this.internals.get(client.sessionId)!);
    track("played", accountKey(character.userId));
    trackOnce("entered", characterKey(character.id));

    // Defer personal payloads so clients can register onMessage handlers after join
    this.clock.setTimeout(() => {
      client.send("inventory", { inventory, equipment, shards: character.shards });
      // arriving somewhere can itself be a quest objective
      this.questEvent(client, "visit", this.mapId);
      client.send("quests", { state: quests });
      client.send("progress", progress);
      client.send("cashshop", shopState(shop, progress.worn));
      // milestones reached before achievements existed (a level, quests done) unlock on arrival
      this.checkAchievements(client.sessionId);
      // an invite whose payout was missed (a crash between the level-up and the save) pays now
      if (player.level >= INVITE_LEVEL) void this.checkInvite(client.sessionId);
      for (const [sid, perf] of this.performances) {
        if (sid !== client.sessionId) client.send("perform", { ...perf.msg, sessionId: sid, elapsed: Date.now() - perf.startedAt });
      }
      if (this.raid) client.send("raid", this.raid.status());
      client.send("map_meta", {
        mapId: this.mapId,
        channel: this.channel,
        size: this.map.size,
        safeZone: this.map.safeZone,
        voxels: Buffer.from(this.map.voxels).toString("base64"),
        season: seasonTheme(this.phase),
        now: worldNow(),
        dropAt: ballDropAt(worldNow()),
      });
    }, 50);

    // guild tag, roster and any waiting invite; guild traffic follows the player across maps
    const joined = this.internals.get(client.sessionId);
    if (joined) this.ensureAssistantNpc(joined);
    if (joined) this.rollBounties(joined, player); // before the progress goes out, so the board is today's
    if (joined) joined.savedKey = this.saveKey(player, joined); // nothing to write until something changes
    void guildOnJoin(character.id, client, player, this.mapId).catch((err) => console.error("guild join failed", err));
    // the party follows the character from room to room
    partyOnJoin(character.id, {
      client,
      player,
      mapId: this.mapId,
      channel: this.channel,
      reachable: !this.housingOwnerId && !isRaidMap(this.mapId) && !this.race,
    });
    // Coral Derby prizes: any waiting now, and any won while here
    const payPrizes = () => void this.payDerbyPrizes(client.sessionId, character.id);
    onPrize(character.id, payPrizes);
    if (joined) joined.prizeOff = () => offPrize(character.id, payPrizes);
    payPrizes();
    if (this.mapId === DERBY_MAP) client.send("derby", derbyInfo());
    if (this.mapId === "housing" && this.home && this.housingOwnerId) {
      client.send("home_info", this.homeInfo(character.id));
      if (character.id !== this.housingOwnerId) {
        tellOwner(this.housingOwnerId, `${player.name} came to visit your home.`);
        for (const c of this.clients) if (c !== client) c.send("notice", { text: `${player.name} came to visit.` });
      }
    }

    // keep a party finder listing pointing at where the player actually is
    const listing = lfgBoard.get(character.id);
    if (listing) {
      listing.mapId = this.mapId;
      listing.level = character.level;
    }

    // comings and goings are only news to whoever is standing nearby
    this.pushChat("system", "System", `${character.name} entered ${this.map.name}`, player);
  }

  async onLeave(client: Client) {
    const internal = this.internals.get(client.sessionId);
    const player = this.state.players.get(client.sessionId);
    try {
      if (internal && player) {
        await this.persistPlayer(client.sessionId);
        partyOnLeave(internal.characterId, client);
        // walking away from the Rally Marshal's hub gives up your place in the queue
        raceLeave(internal.characterId);
        this.race?.leave(client.sessionId);
        internal.inviteOff?.();
        internal.prizeOff?.();
        this.stopPerformance(client.sessionId, internal, false);
        guildOnLeave(internal.characterId, client);
        this.pushChat("system", "System", `${player.name} left`, player);
      }
    } finally {
      if (player) this.freeNids.push(player.nid);
      this.state.players.delete(client.sessionId);
      this.internals.delete(client.sessionId);
      this.positions.remove(client.sessionId);
      // only now may the character be read by its next session
      this.claims.get(client.sessionId)?.release();
      this.claims.delete(client.sessionId);
    }
  }

  onDispose() {
    if (this.simulationInterval) clearInterval(this.simulationInterval);
    if (this.saveInterval) clearInterval(this.saveInterval);
  }

  private spawnMob(spawn: MapDef["spawns"][number]) {
    const mob = new MobState();
    mob.nid = this.nextMobNid++;
    mob.id = spawn.id;
    mob.type = spawn.type;
    mob.x = spawn.position.x;
    mob.y = spawn.position.y;
    mob.z = spawn.position.z;
    mob.hp = spawn.hp;
    mob.maxHp = spawn.hp;
    mob.level = spawn.level;
    mob.alive = true;
    mob.isBoss = !!spawn.isBoss;
    mob.isElite = !!spawn.isElite;
    this.state.mobs.set(spawn.id, mob);

    this.mobInternals.set(spawn.id, {
      spawnId: spawn.id,
      home: { ...spawn.position },
      wander: spawn.wander,
      respawnMs: spawn.respawnMs,
      atk: spawn.atk,
      def: spawn.def,
      xp: spawn.xp,
      shards: spawn.shards,
      type: spawn.type,
      attackCd: 0,
      telegraphSkill: 0,
      deadAt: 0,
      targetId: null,
      aiTimer: 0,
      radius: mobRadius(spawn.type, !!spawn.isBoss, !!spawn.isElite),
    });
  }

  private resetMob(mobId: string) {
    const mob = this.state.mobs.get(mobId);
    const mi = this.mobInternals.get(mobId);
    if (!mob || !mi) return;
    mob.alive = true;
    mob.hp = mob.maxHp;
    mob.x = mi.home.x;
    mob.y = mi.home.y;
    mob.z = mi.home.z;
    mob.telegraph = 0;
    mi.targetId = null;
    mi.telegraphSkill = 0;
    mi.attackCd = 0;
  }

  private handleMessage(client: Client, msg: ClientMessage) {
    const player = this.state.players.get(client.sessionId);
    const internal = this.internals.get(client.sessionId);
    if (!player || !internal) return;

    if (isGuildMessage(msg)) {
      const before = player.shards;
      // founding and donating spend shards: the spend is saved in the same write as what it pays for
      const commit = (ops: Prisma.PrismaPromise<unknown>[]) => this.persistWith(client.sessionId, ops);
      void handleGuildMessage(internal.characterId, client, player, msg, commit).then(() => {
        if (player.shards === before || !this.internals.has(client.sessionId)) return;
        client.send("inventory", { inventory: internal.inventory, equipment: internal.equipment, shards: player.shards });
      });
      return;
    }

    // on a track there is only driving, talking and the race itself
    if (this.race && !RACE_MESSAGES.has(msg.type)) return;

    switch (msg.type) {
      case "move":
        if (this.race) this.handleRaceMove(player, internal, msg);
        else this.handleMove(client.sessionId, player, internal, msg);
        break;
      case "race_join":
        this.handleRaceJoin(client, player, internal, msg.trackId);
        break;
      case "race_leave":
        raceLeave(internal.characterId);
        break;
      case "race_ready":
        raceReady(internal.characterId);
        break;
      case "race_info":
        void this.sendRaceInfo(client, internal, msg.trackId);
        break;
      case "race_upgrade":
        this.handleRaceUpgrade(client, player, internal, msg.stat);
        break;
      case "race_redeem":
        this.handleRaceRedeem(client, internal);
        break;
      case "mount_pick":
        this.handleMountPick(client, player, internal, msg.mountId);
        break;
      case "race_item":
        this.race?.useItem(client.sessionId, Date.now());
        break;
      case "race_drift":
        this.race?.drift(client.sessionId, Date.now());
        break;
      case "race_reset":
        this.race?.reset(client.sessionId, Date.now());
        break;
      case "race_exit":
        if (this.race) this.sendRacerHome(client.sessionId);
        break;
      case "skill":
        if (!player.dead) this.handleSkill(client.sessionId, player, internal, msg);
        break;
      case "chat":
        this.handleChat(client.sessionId, player, internal, msg);
        break;
      case "interact":
        this.handleInteract(client, player, msg.targetId);
        break;
      case "pickup":
        this.handlePickup(client, player, internal, msg.dropId);
        break;
      case "use_item":
        this.handleUseItem(client, player, internal, msg.slot);
        break;
      case "equip":
        this.handleEquip(client, player, internal, msg.slot);
        break;
      case "unequip":
        this.handleUnequip(client, player, internal, msg.equipSlot);
        break;
      case "place_block":
        if (this.mapId === "housing" || this.mapId === "guild_house") this.handlePlaceBlock(client, player, internal, msg);
        break;
      case "remove_block":
        if (this.mapId === "housing" || this.mapId === "guild_house") this.handleRemoveBlock(client, player, internal, msg);
        break;
      case "design_wear":
        void this.handleDesignWear(client, internal, msg.id);
        break;
      case "assistant_hire":
      case "assistant_renew":
      case "assistant_talk":
      case "assistant_job":
      case "assistant_cancel":
        this.handleAssistant(client, player, internal, msg);
        break;
      case "portal":
        this.handlePortal(client, player, msg.portalId);
        break;
      case "channel":
        void this.handleChannel(client, player, msg.channel);
        break;
      case "party_invite":
        partyInvite(internal.characterId, msg.targetName);
        break;
      case "party_accept":
        partyAccept(internal.characterId);
        break;
      case "party_leave":
        partyLeave(internal.characterId);
        break;
      case "party_decline":
        partyDecline(internal.characterId);
        break;
      case "party_kick":
        partyKick(internal.characterId, String(msg.characterId));
        break;
      case "party_promote":
        partyPromote(internal.characterId, String(msg.characterId));
        break;
      case "party_ask":
        partyAsk(internal.characterId, String(msg.characterId));
        break;
      case "bounty_claim":
      case "bounty_reroll":
      case "bounty_chest":
      case "bounty_weekly":
      case "bounty_buy":
        this.handleBounty(client, player, internal, msg);
        break;
      case "party_goto":
        this.handlePartyGoto(client, player, internal, String(msg.characterId));
        break;
      case "home_invite":
        client.send("notice", { text: homeInvite(internal.characterId, String(msg.targetName ?? "")) });
        break;
      case "home_visit":
        void this.handleHomeVisit(client, player, internal, msg);
        break;
      case "home_door":
        void this.handleHomeDoor(internal, msg.door);
        break;
      case "home_kick":
        this.handleHomeKick(client, internal, String(msg.name ?? ""));
        break;
      case "quest_accept":
        this.handleQuestAccept(client, player, internal, msg.questId);
        break;
      case "quest_turn_in":
        this.handleQuestTurnIn(client, player, internal, msg.questId);
        break;
      case "shop_buy":
        this.handleShopBuy(client, player, internal, msg.npcId, msg.itemId, msg.qty);
        break;
      case "shop_sell":
        this.handleShopSell(client, player, internal, msg.npcId, msg.slot, msg.qty);
        break;
      case "skill_upgrade":
        this.handleSkillUpgrade(client, player, internal, msg.skillId);
        break;
      case "enchant":
        this.handleEnchant(client, player, internal, msg.equipSlot, msg.charges);
        break;
      case "dismantle":
        this.handleDismantle(client, player, internal, msg.slot, msg.itemId);
        break;
      case "core_buy":
        this.handleCoreBuy(client, player, internal, msg.npcId, msg.coreId);
        break;
      case "core_equip":
        this.handleCoreEquip(client, internal, msg.slot, msg.coreId);
        break;
      case "cash_sync":
        void this.syncCash(client, player, internal);
        break;
      case "calendar_claim":
        void this.handleCalendarClaim(client, player, internal);
        break;
      case "title_set":
        this.handleTitleSet(client, player, internal, msg.id);
        break;
      case "cash_buy":
        void this.handleCashBuy(client, player, internal, msg.id);
        break;
      case "cash_wear":
        this.handleCashWear(client, player, internal, msg.kind, msg.id);
        break;
      case "mount":
        this.handleMount(client, player, internal, msg.mountId);
        break;
      case "gather":
        this.handleGather(client, player, internal, msg.nodeId);
        break;
      case "craft":
        this.handleCraft(client, player, internal, msg.npcId, msg.recipeId, msg.qty);
        break;
      case "craft_cancel":
        this.stopWork(client, internal);
        break;
      case "reel":
        this.handleReel(client, player, internal);
        break;
      case "reel_end":
        void this.handleReelEnd(client, player, internal, msg.ok === true);
        break;
      case "fish_info":
        void allRecords().then((records) => client.send("fish_info", { records, derby: derbyInfo() }));
        break;
      case "derby_buy":
        this.handleDerbyBuy(client, player, internal, msg.itemId);
        break;
      case "score_save":
        this.handleScoreSave(client, internal, msg.slot, msg.name, msg.text);
        break;
      case "score_delete":
        if (Number.isInteger(msg.slot) && msg.slot >= 0 && msg.slot < SCORE_SLOTS) {
          internal.progress.scores[msg.slot] = null;
          client.send("progress", internal.progress);
        }
        break;
      case "perform":
        this.handlePerform(client, player, internal, msg.slot);
        break;
      case "perform_stop":
        this.stopPerformance(client.sessionId, internal, false);
        break;
      case "lfg_post":
        this.handleLfgPost(client, player, internal, msg.activity, msg.note);
        break;
      case "lfg_remove":
        lfgBoard.delete(internal.characterId);
        client.send("lfg", { listings: lfgListings() });
        break;
      case "lfg_list":
        client.send("lfg", { listings: lfgListings() });
        break;
      case "respawn":
        if (!player.dead) break;
        if (this.raid && !this.raid.canRespawn()) client.send("notice", { text: "You stay down until the Seraph falls or the raid does." });
        else {
          this.respawnPlayer(player, internal);
          // out in the world a knockout sends you home: revive at the shrine in town, not next to what killed you
          if (this.mapId !== TOWN_MAP && !isRaidMap(this.mapId)) {
            client.send("transfer", { mapId: TOWN_MAP, channel: clampChannel(TOWN_MAP, this.channel ?? 1), atSpawn: true });
          }
        }
        break;
    }
  }

  private handleMove(
    sessionId: string,
    player: PlayerState,
    internal: InternalPlayer,
    msg: Extract<ClientMessage, { type: "move" }>
  ) {
    if (player.dead) return;
    if (msg.seq < internal.seq) return;
    internal.seq = msg.seq;

    // Clamp speed
    const dx = msg.x - player.x;
    const dz = msg.z - player.z;
    const distXZ = Math.sqrt(dx * dx + dz * dz);
    const knocked = (internal.knockUntil ?? 0) > Date.now();
    const maxStep = PLAYER_SPEED * (MOUNTS[player.mount]?.speedMul ?? 1) * (TICK_MS / 1000) * 3.5 * (knocked ? 1.8 : 1);
    let nx = msg.x;
    let nz = msg.z;
    if (distXZ > maxStep) {
      nx = player.x + (dx / distXZ) * maxStep;
      nz = player.z + (dz / distXZ) * maxStep;
    }

    // Bounds
    nx = Math.max(0.5, Math.min(this.map.size.x - 0.5, nx));
    nz = Math.max(0.5, Math.min(this.map.size.z - 0.5, nz));

    // Simple collision: if target cell solid at feet/body, reject XZ
    const feetY = Math.floor(player.y);
    if (isSolidAt(this.map, nx, feetY + 0.5, nz) || isSolidAt(this.map, nx, feetY + 1.2, nz)) {
      nx = player.x;
      nz = player.z;
    }

    // Mobs are solid: walking into one slides round it instead of through it
    const blocked = this.pushOutOfMobs(player.x, player.y, player.z, nx, nz, msg.y);
    if (blocked.x !== nx || blocked.z !== nz) {
      const fy = Math.floor(player.y);
      if (!isSolidAt(this.map, blocked.x, fy + 0.5, blocked.z) && !isSolidAt(this.map, blocked.x, fy + 1.2, blocked.z)) {
        nx = blocked.x;
        nz = blocked.z;
      } else {
        nx = player.x;
        nz = player.z;
      }
    }

    // Ground snap
    let gy = Math.floor(msg.y);
    while (gy > 0 && !isSolidAt(this.map, nx, gy - 0.1, nz)) gy--;
    while (gy < this.map.size.y - 2 && isSolidAt(this.map, nx, gy, nz)) gy++;
    // Stand on the ground; never trust a height below it. Above it, allow a rough jump arc.
    let ny = gy + 0.05;
    if (msg.y > gy + 0.2) ny = Math.min(msg.y, gy + 4);

    player.x = nx;
    player.y = ny;
    player.z = nz;
    player.yaw = msg.yaw;
    internal.vx = msg.vx;
    internal.vz = msg.vz;
    internal.lastMoveAt = Date.now();
    player.anim = distXZ > 0.02 ? 1 : internal.performing ? 5 : internal.fishing ? ANIM_FISHING : 0;
  }

  private handleSkill(
    sessionId: string,
    player: PlayerState,
    internal: InternalPlayer,
    msg: Extract<ClientMessage, { type: "skill" }>
  ) {
    const baseSkill = getSkill(player.classId as ClassId, msg.skillId);
    if (!baseSkill || !skillUnlocked(baseSkill, player.level)) return;
    this.flushRegen(player, internal); // so a skill is never refused over regen that is owed
    const skill = rankedSkill(baseSkill, internal.progress.skillRanks[baseSkill.id] || 0);
    const now = Date.now();
    const last = internal.skillCd.get(skill.id) || 0;
    if (!canAffordSkill(skill, player.sp, player.ep, now, last)) return;

    const costs = applyResourceCosts(skill, player.sp, player.ep);
    player.sp = costs.sp;
    player.ep = costs.ep;
    internal.skillCd.set(skill.id, now);
    if (skill.epCost > 0) internal.lastEpUse = now;
    player.mount = ""; // fighting means getting off
    this.stopWork(this.clients.find((c) => c.sessionId === sessionId), internal);

    if (skill.blockReduction) {
      internal.guardUntil = now + 2500;
      internal.guardBlock = skill.blockReduction;
    }
    if (skill.healMul) {
      player.hp = Math.min(player.maxHp, Math.round(player.hp + player.maxHp * skill.healMul));
    }

    // Dash
    if (skill.dashDistance) {
      const rad = player.yaw;
      const dx = Math.sin(rad) * skill.dashDistance;
      const dz = Math.cos(rad) * skill.dashDistance;
      let nx = player.x + dx;
      let nz = player.z + dz;
      nx = Math.max(0.5, Math.min(this.map.size.x - 0.5, nx));
      nz = Math.max(0.5, Math.min(this.map.size.z - 0.5, nz));
      if (!isSolidAt(this.map, nx, Math.floor(player.y) + 0.5, nz)) {
        player.x = nx;
        player.z = nz;
      }
    }

    player.anim = 2;
    const stats = statsFor(player.classId as ClassId, player.level);
    stats.atk = (stats.atk + internal.atkBonus) * (1 + buffTotals(internal.progress.buffs, now).atkPct);

    // Where the skill lands. A live target in reach is the aim, wherever the client said it was
    // pointing; without one the client's aim counts, pulled back to the skill's range.
    const origin = {
      x: msg.aimX ?? player.x + Math.sin(player.yaw) * 1.2,
      y: msg.aimY ?? player.y + 1,
      z: msg.aimZ ?? player.z + Math.cos(player.yaw) * 1.2,
    };
    const target = msg.targetId ? this.state.mobs.get(msg.targetId) : undefined;
    if (target?.alive && dist(player.x, player.y, player.z, target.x, target.y, target.z) <= skill.range + 2) {
      origin.x = target.x;
      origin.y = target.y + 0.5;
      origin.z = target.z;
    } else {
      const ax = origin.x - player.x;
      const az = origin.z - player.z;
      const reach = Math.hypot(ax, az);
      if (!Number.isFinite(reach) || reach > skill.range) {
        const k = Number.isFinite(reach) && reach > 0 ? skill.range / reach : 0;
        origin.x = player.x + ax * k || player.x;
        origin.z = player.z + az * k || player.z;
      }
      if (!Number.isFinite(origin.y) || Math.abs(origin.y - player.y) > 6) origin.y = player.y + 1;
    }
    // a ranged skill travels from the caster to that point and hits what stands in its way
    const pathX = origin.x - player.x;
    const pathZ = origin.z - player.z;
    const pathLen2 = pathX * pathX + pathZ * pathZ;
    const offPath = (mx: number, mz: number) => {
      const t = pathLen2 > 0 ? Math.max(0, Math.min(1, ((mx - player.x) * pathX + (mz - player.z) * pathZ) / pathLen2)) : 0;
      return Math.hypot(mx - (player.x + pathX * t), mz - (player.z + pathZ * t));
    };

    const cores = coreTotals(internal.progress.cores);
    const skillIndex = CLASSES[player.classId as ClassId].skills.findIndex((s) => s.id === baseSkill.id);
    const coreMul = 1 + (cores.skillPct[skillIndex] ?? 0) + cores.allPct;

    // Hit mobs in range/radius
    const events: { sourceId: string; targetId: string; damage: number; crit: boolean; skillId: string; kill?: boolean }[] = [];
    this.state.mobs.forEach((mob, mobId) => {
      if (!mob.alive) return;
      const dPlayer = dist(player.x, player.y, player.z, mob.x, mob.y, mob.z);
      const dAim = dist(origin.x, origin.y, origin.z, mob.x, mob.y, mob.z);
      const inRange =
        skill.range <= 3
          ? dPlayer <= skill.range + skill.radius
          : dAim <= skill.radius + 1.2 || (Math.abs(mob.y - player.y) <= 3 && offPath(mob.x, mob.z) <= Math.min(skill.radius, 1) + 0.6);
      if (!inRange && !(skill.dashDistance && dPlayer <= skill.radius + 2)) return;

      const mi = this.mobInternals.get(mobId);
      if (!mi) return;
      const rolled = computeDamage(stats, mi.def, skill, Math.random, mob.level - player.level);
      if (rolled.damage <= 0) return;
      const crit = rolled.crit;
      const damage = Math.max(1, Math.round(rolled.damage * coreMul * (crit ? 1 + cores.critPct : 1)));
      if (crit && cores.epOnCrit) player.ep = Math.min(MAX_EP, player.ep + cores.epOnCrit);
      this.raid?.noteDamage(sessionId, Math.min(damage, mob.hp));
      mob.hp = Math.max(0, mob.hp - damage);
      const kill = mob.hp <= 0;
      events.push(kill ? { sourceId: sessionId, targetId: mobId, damage, crit, skillId: skill.id, kill } : { sourceId: sessionId, targetId: mobId, damage, crit, skillId: skill.id });
      mi.targetId = sessionId;
      if (kill) this.killMob(mobId, sessionId);
      else if (!mob.isBoss) {
        // the hit lands: the mob reels back from whoever struck it
        const ax = mob.x - player.x;
        const az = mob.z - player.z;
        const al = Math.hypot(ax, az) || 1;
        const push = crit ? MOB_CRIT_PUSH : MOB_HIT_PUSH;
        this.moveMob(mob, (ax / al) * push, (az / al) * push);
        mi.staggerUntil = Date.now() + MOB_STAGGER_MS * (crit ? 1.6 : 1);
      }
    });

    this.broadcastNear(player.x, player.z, "combat", { events, casterId: sessionId, skillId: skill.id, x: origin.x, y: origin.y, z: origin.z });
  }

  /** Height a walker at (x, z) near `fromY` stands at: steps up small ledges, drops into dips. */
  /** Where a player joining from another map appears: just inside the gate that leads back there. */
  private arrivalPoint(fromMapId?: string): { x: number; y: number; z: number } {
    const spawn = this.map.spawn;
    if (fromMapId && isRaceMap(fromMapId) && TRACK_SPECS[fromMapId].home === this.mapId) {
      // back from a race: beside the Rally Marshal who sent you
      const marshal = this.map.npcs.find((n) => n.role === RACE_NPC_ROLE);
      if (marshal)
        for (const [ox, oz] of [[-1.6, 1.2], [1.6, 1.2], [0, 2], [-2, -1], [2, -1]]) {
          const x = marshal.position.x + ox, z = marshal.position.z + oz;
          const y = this.groundY(x, z, marshal.position.y);
          if (Math.abs(y - marshal.position.y) <= 1 && !isSolidAt(this.map, x, y + 0.5, z) && !isSolidAt(this.map, x, y + 1.5, z)) return { x, y, z };
        }
    }
    const gate = fromMapId ? this.map.portals.find((p) => p.to === fromMapId) : undefined;
    if (!gate) return spawn;
    const dx = spawn.x - gate.position.x;
    const dz = spawn.z - gate.position.z;
    const len = Math.hypot(dx, dz);
    // step out of the gate toward the middle of the map, trying shorter steps if something is in the way
    for (const step of [gate.radius + 1.5, gate.radius + 0.5, 1]) {
      if (len <= step) continue;
      const x = gate.position.x + (dx / len) * step;
      const z = gate.position.z + (dz / len) * step;
      const y = this.groundY(x, z, gate.position.y);
      if (Math.abs(y - gate.position.y) <= 2 && !isSolidAt(this.map, x, y + 0.5, z) && !isSolidAt(this.map, x, y + 1.5, z))
        return { x, y, z };
    }
    return spawn;
  }

  /** True when no solid block sits between two bodies (checked at chest height). */
  private lineOfSight(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const d = dist(ax, ay, az, bx, by, bz);
    const steps = Math.ceil(d / 0.3);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (isSolidAt(this.map, ax + (bx - ax) * t, ay + 0.9 + (by - ay) * t, az + (bz - az) * t)) return false;
    }
    return true;
  }

  /** Where a player stepping from (fromX, fromZ) to (nx, nz) ends up once no living mob is overlapped. */
  private pushOutOfMobs(fromX: number, fromY: number, fromZ: number, nx: number, nz: number, y: number): { x: number; z: number } {
    let x = nx;
    let z = nz;
    this.state.mobs.forEach((mob, mobId) => {
      if (!mob.alive || Math.abs(mob.y - y) > BODY_BLOCK_HEIGHT) return;
      const mi = this.mobInternals.get(mobId);
      if (!mi) return;
      const minD = mi.radius + PLAYER_BODY_RADIUS;
      if (Math.abs(x - mob.x) > minD + 2 || Math.abs(z - mob.z) > minD + 2) return;
      const out = pushOutOf(x, z, mob.x, mob.z, minD, fromX, fromZ);
      x = out.x;
      z = out.z;
    });
    return { x, z };
  }

  /** True when a mob of this radius standing at (x, z) would be inside a living player it was not already inside. */
  private mobBlockedByPlayer(radius: number, fromX: number, fromZ: number, x: number, y: number, z: number): boolean {
    const minD = radius + PLAYER_BODY_RADIUS - 0.05;
    let blocked = false;
    this.state.players.forEach((p) => {
      if (blocked || p.dead || Math.abs(p.y - y) > BODY_BLOCK_HEIGHT) return;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < minD && d < Math.hypot(p.x - fromX, p.z - fromZ)) blocked = true;
    });
    return blocked;
  }

  /** Move a mob by (dx, dz) unless a wall is in the way; slides along it when one axis is free. */
  private moveMob(mob: { x: number; y: number; z: number }, dx: number, dz: number, radius = 0) {
    for (const [sx, sz] of [
      [dx, dz],
      [dx, 0],
      [0, dz],
    ]) {
      if (!sx && !sz) continue;
      const nx = mob.x + sx;
      const nz = mob.z + sz;
      const ny = this.groundY(nx, nz, mob.y);
      // walls and ledges taller than one block stop it; so does a low ceiling
      if (ny - mob.y > 1.01 || isSolidAt(this.map, nx, ny + 0.5, nz)) continue;
      // players are solid too
      if (radius > 0 && this.mobBlockedByPlayer(radius, mob.x, mob.z, nx, ny, nz)) continue;
      mob.x = nx;
      mob.y = ny;
      mob.z = nz;
      return;
    }
  }

  private groundY(x: number, z: number, fromY: number): number {
    let y = Math.floor(fromY);
    let up = 0;
    while (up < 3 && y < this.map.size.y - 2 && isSolidAt(this.map, x, y + 0.5, z)) {
      y++;
      up++;
    }
    while (y > 0 && !isSolidAt(this.map, x, y - 0.5, z)) y--;
    return y;
  }

  /** Seals whose room is cleared come down: the blocks go, and everyone inside is told. */
  private openedSeals = new Set<string>();
  private checkSeals() {
    const size = this.map.size;
    for (const seal of this.map.seals ?? []) {
      if (this.openedSeals.has(seal.id)) continue;
      if (!seal.mobs.every((id) => this.state.mobs.get(id)?.alive === false)) continue;
      this.openedSeals.add(seal.id);
      const changes: { x: number; y: number; z: number; id: number }[] = [];
      const b = seal.box;
      for (let y = b.y0; y <= b.y1; y++)
        for (let z = b.z0; z <= b.z1; z++)
          for (let x = b.x0; x <= b.x1; x++) {
            this.map.voxels[y * size.x * size.z + z * size.x + x] = 0;
            changes.push({ x, y, z, id: 0 });
          }
      this.broadcast("voxels", { changes });
      this.pushChat("system", "System", seal.text);
    }
  }

  /**
   * A dungeon boss's script: waves of adds as its health drops, an enrage near the end, and a reset
   * to full when nobody has been in reach for a while (a wipe, or a party that walked off).
   * True when the boss just reset and has nothing more to do this tick.
   */
  private bossPhases(mob: MobState, mobId: string, mi: InternalMob, eachNear: (x: number, z: number, r: number, cb: (p: { sid: string }) => void) => void, now: number): boolean {
    const def = this.map.spawns.find((s) => s.id === mobId);
    if (!def) return false;
    let engaged = false;
    eachNear(mob.x, mob.z, 18, () => (engaged = true));
    if (engaged || mi.engagedAt === undefined) mi.engagedAt = now;

    if (!engaged && now - mi.engagedAt > BOSS_LEASH_MS && (mob.hp < mob.maxHp || mi.wavesDone)) {
      mob.hp = mob.maxHp;
      mob.x = mi.home.x;
      mob.y = mi.home.y;
      mob.z = mi.home.z;
      mob.telegraph = 0;
      mi.telegraphSkill = 0;
      mi.targetId = null;
      mi.wavesDone = 0;
      mi.enraged = false;
      for (const wave of def.adds ?? [])
        for (const add of wave.spawns) {
          this.state.mobs.delete(add.id);
          this.mobInternals.delete(add.id);
        }
      this.pushChat("system", "System", `The ${MOB_NAMES[mob.type] ?? "boss"} recovers its strength.`);
      return true;
    }

    const pct = mob.hp / mob.maxHp;
    (def.adds ?? []).forEach((wave, i) => {
      if (pct >= wave.belowPct || ((mi.wavesDone ?? 0) & (1 << i))) return;
      mi.wavesDone = (mi.wavesDone ?? 0) | (1 << i);
      for (const add of wave.spawns) {
        this.spawnMob(add);
        const ai = this.mobInternals.get(add.id);
        if (ai) ai.summoned = true;
      }
      this.pushChat("system", "System", wave.text);
    });
    if (def.enrageBelowPct && !mi.enraged && pct < def.enrageBelowPct) {
      mi.enraged = true;
      this.pushChat("system", "System", `The ${MOB_NAMES[mob.type] ?? "boss"} is enraged!`);
    }
    return false;
  }

  private killMob(mobId: string, killerSessionId: string) {
    const mob = this.state.mobs.get(mobId);
    const mi = this.mobInternals.get(mobId);
    const killer = this.state.players.get(killerSessionId);
    const internal = this.internals.get(killerSessionId);
    if (!mob || !mi || !killer || !internal) return;

    mob.alive = false;
    mob.hp = 0;
    mi.deadAt = Date.now();
    mi.targetId = null;
    tally("monstersSlain");
    this.checkSeals();

    // XP, shards and quest credit: shared with party members close by, with a bonus for grouping
    const sharers = this.killSharers(killerSessionId, mob);
    const xp = partyShare(mi.xp, sharers.length);
    const shards = partyShare(mi.shards, sharers.length);
    for (const sid of sharers) {
      const p = this.state.players.get(sid);
      const pi = this.internals.get(sid);
      if (!p || !pi) continue;
      p.shards += shards;
      this.grantXp(sid, p, pi, xp);
      const c = this.clients.find((c) => c.sessionId === sid);
      if (c) this.questEvent(c, "kill", mi.type);
      this.bountyEvent(sid, "kill", mi.type);
      this.bumpStats(sid, killStats(mi.type, mob.isBoss, !!this.raid));
    }
    const cores = coreTotals(internal.progress.cores);
    if (cores.healOnKill && !killer.dead) killer.hp = Math.min(killer.maxHp, Math.round(killer.hp + killer.maxHp * cores.healOnKill));
    if (cores.spOnKill) killer.sp = Math.min(MAX_SP, killer.sp + cores.spOnKill);

    // Drops: a party's kill is the party's loot for a little while
    const partyId = partyIdOf(internal.characterId);
    for (const drop of mi.summoned ? [] : rollDrops(mi.type)) {
      const id = this.spawnDrop(drop.itemId, drop.qty, mob.x, mob.y, mob.z);
      if (partyId) this.dropLocks.set(id, { partyId, until: Date.now() + PARTY_LOOT_LOCK_MS });
    }

    this.broadcast("mob_death", { mobId, x: mob.x, y: mob.y, z: mob.z });
  }

  /** Who shares a kill: the killer, plus their party members in this room who are alive and close to the mob. */
  private killSharers(killerSessionId: string, mob: { x: number; y: number; z: number }): string[] {
    const killer = this.state.players.get(killerSessionId);
    if (!killer?.partyId) return [killerSessionId];
    const out = [killerSessionId];
    this.state.players.forEach((p, sid) => {
      if (sid === killerSessionId || p.partyId !== killer.partyId || p.dead) return;
      if (dist(p.x, p.y, p.z, mob.x, mob.y, mob.z) <= PARTY_SHARE_RANGE) out.push(sid);
    });
    return out;
  }

  private grantXp(sessionId: string, player: PlayerState, internal: InternalPlayer, xp: number) {
    player.xp += xp;
    while (player.xp >= xpToNext(player.level) && player.level < 20) {
      player.xp -= xpToNext(player.level);
      player.level += 1;
      const stats = statsFor(player.classId as ClassId, player.level);
      player.maxHp = stats.maxHp + this.equipHpBonus(internal);
      player.hp = player.maxHp;
      this.broadcast("levelup", { sessionId, level: player.level });
      this.checkAchievements(sessionId);
      if (player.level === INVITE_LEVEL) void this.checkInvite(sessionId);
      if (LEVEL_STEPS.includes(player.level)) trackOnce(`level_${player.level}`, characterKey(internal.characterId));
    }
  }

  /* ----------------------------------------------------------------- quests */

  /** Advance every active quest that has a matching kill or visit objective. */
  private questEvent(client: Client, type: "kill" | "visit", key: string) {
    const internal = this.internals.get(client.sessionId);
    if (!internal) return;
    let changed = false;
    const now = worldNow();
    for (const [id, entry] of Object.entries(internal.quests)) {
      const q = QUESTS[id];
      if (!q || entry.status !== "active" || !questInSeason(q, now)) continue;
      q.objectives.forEach((o, i) => {
        const match = (o.type === "kill" && type === "kill" && o.mob === key) || (o.type === "visit" && type === "visit" && o.mapId === key);
        const target = o.type === "kill" ? o.count : 1;
        if (!match || (entry.progress[i] ?? 0) >= target) return;
        entry.progress[i] = (entry.progress[i] ?? 0) + 1;
        changed = true;
      });
    }
    if (changed) client.send("quests", { state: internal.quests });
  }

  /* --------------------------------------------------------------- bounties */

  /** Turn the character's board over to today (and this week). True if anything changed. */
  private rollBounties(internal: InternalPlayer, player: PlayerState): boolean {
    const before = internal.progress.bounties;
    const after = freshBounties(before, worldNow(), player.level, internal.characterId);
    if (after === before) return false;
    internal.progress.bounties = after;
    return true;
  }

  /** A kill, a catch or a vein: move on any bounty it counts for. Party-shared kills come here for each sharer. */
  private bountyEvent(sessionId: string, kind: "kill" | "fish" | "gather", mobType = "") {
    const internal = this.internals.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!internal || !player) return;
    const rolled = this.rollBounties(internal, player);
    const st = internal.progress.bounties;
    const finished: string[] = [];
    let changed = rolled;
    for (const id of st.picks) {
      const def = BOUNTIES[id];
      if (!def || def.kind === "collect" || st.claimed.includes(id) || !bountyMatches(def, kind, mobType, this.mapId)) continue;
      const now = st.progress[id] ?? 0;
      if (now >= def.count) continue;
      st.progress[id] = now + 1;
      changed = true;
      if (now + 1 >= def.count) finished.push(def.label);
    }
    const weekly = WEEKLY_BOUNTIES[st.weeklyId];
    if (weekly && !st.weeklyClaimed && weekly.kind !== "collect" && st.weeklyProgress < weekly.count && bountyMatches(weekly, kind, mobType, this.mapId)) {
      st.weeklyProgress += 1;
      changed = true;
      if (st.weeklyProgress >= weekly.count) finished.push(weekly.label);
    }
    if (!changed) return;
    const client = this.clients.find((c) => c.sessionId === sessionId);
    client?.send("progress", internal.progress);
    for (const label of finished) client?.send("bounty_done", { label });
  }

  /** XP as a share of the next level, so a bounty is worth the same effort at every level. */
  private payBounty(client: Client, player: PlayerState, internal: InternalPlayer, reward: { xpPct: number; shards?: number; marks: number; enchantCharges?: number }) {
    const xp = Math.max(1, Math.round(xpToNext(player.level) * reward.xpPct));
    player.shards += reward.shards ?? 0;
    internal.progress.marks += reward.marks;
    if (reward.enchantCharges) internal.progress.enchantCharges = Math.min(30, internal.progress.enchantCharges + reward.enchantCharges);
    this.grantXp(client.sessionId, player, internal, xp);
    const parts = [`+${xp} XP`, reward.shards ? `+${reward.shards} shards` : "", `+${reward.marks} Bounty Marks`, reward.enchantCharges ? `+${reward.enchantCharges} enchant charges` : ""];
    client.send("notice", { text: parts.filter(Boolean).join(" · ") });
  }

  private handleBounty(
    client: Client,
    player: PlayerState,
    internal: InternalPlayer,
    msg: Extract<ClientMessage, { type: "bounty_claim" | "bounty_reroll" | "bounty_chest" | "bounty_weekly" | "bounty_buy" }>
  ) {
    const say = (text: string) => client.send("notice", { text });
    this.rollBounties(internal, player);
    const st = internal.progress.bounties;
    // rerolling works anywhere; paying out and the shop are at the board
    if (msg.type !== "bounty_reroll" && !this.nearNpc(player, "pell")) return say("Hand in bounties to Warden Pell at the board in Solhaven.");

    if (msg.type === "bounty_claim") {
      const def = BOUNTIES[msg.id];
      if (!def || !st.picks.includes(def.id) || st.claimed.includes(def.id)) return;
      if (bountyProgress(def, st, internal.inventory) < def.count) return say("That bounty isn't finished yet.");
      if (def.kind === "collect") this.takeItems(internal, def.target, def.count);
      st.claimed.push(def.id);
      say(`Bounty claimed: ${def.label}`);
      this.bumpStats(client.sessionId, ["bounty"]);
      this.payBounty(client, player, internal, { xpPct: BOUNTY_XP_PCT, shards: BOUNTY_SHARDS[def.tier], marks: BOUNTY_MARKS[def.tier] });
    } else if (msg.type === "bounty_chest") {
      if (st.chestClaimed || !st.picks.every((id) => st.claimed.includes(id))) return say("Finish all of today's bounties first.");
      st.chestClaimed = true;
      say("Daily bounty chest opened!");
      this.payBounty(client, player, internal, BOUNTY_CHEST);
    } else if (msg.type === "bounty_weekly") {
      const def = WEEKLY_BOUNTIES[st.weeklyId];
      if (!def || st.weeklyClaimed) return;
      if (bountyProgress(def, st, internal.inventory, true) < def.count) return say("The weekly bounty isn't finished yet.");
      st.weeklyClaimed = true;
      say(`Weekly bounty claimed: ${def.label}`);
      this.payBounty(client, player, internal, WEEKLY_REWARD);
    } else if (msg.type === "bounty_reroll") {
      const slot = Number(msg.slot);
      if (!Number.isInteger(slot) || slot < 0 || slot >= st.picks.length) return;
      const old = st.picks[slot];
      if (st.claimed.includes(old)) return say("That bounty is already done for today.");
      const cost = rerollCost(st.rerolls.reduce((n, r) => n + (r ?? 0), 0));
      if (player.shards < cost) return say(`Another reroll costs ${cost} shards.`);
      const next = rerollBounty(internal.characterId, st.day, player.level, st.picks, slot, (st.rerolls[slot] ?? 0) + 1);
      if (!next) return say("There's nothing else on the board for you today.");
      player.shards -= cost;
      st.rerolls[slot] = (st.rerolls[slot] ?? 0) + 1;
      delete st.progress[old];
      st.picks[slot] = next.id;
      say(cost ? `New bounty: ${next.label} (-${cost} shards)` : `New bounty: ${next.label}`);
    } else {
      const entry = BOUNTY_SHOP.find((e) => e.id === msg.entryId);
      if (!entry) return;
      if (internal.progress.marks < entry.marks) return say(`You need ${entry.marks} Bounty Marks.`);
      if (entry.charges) {
        if (internal.progress.enchantCharges + entry.charges > 30) return say("You can't bank any more enchant charges.");
        internal.progress.enchantCharges += entry.charges;
      } else if (!entry.itemId || !this.addItem(internal, entry.itemId, entry.qty)) return say("Your bag is full");
      internal.progress.marks -= entry.marks;
      say(`Bought ${entry.label}`);
      if (entry.itemId) client.send("loot", { itemId: entry.itemId, qty: entry.qty });
    }
    this.sendBag(client, player, internal);
    client.send("progress", internal.progress);
    void this.persistPlayer(client.sessionId);
  }

  /** Take a seasonal NPC out of a live room, from the map and from every client's view. */
  private removeNpc(npcId: string) {
    const i = this.state.npcs.findIndex((n) => n.id === npcId);
    if (i >= 0) this.state.npcs.splice(i, 1);
    this.map.npcs = this.map.npcs.filter((n) => n.id !== npcId);
  }

  private nearNpc(player: PlayerState, npcId: string): boolean {
    const npc = this.state.npcs.find((n) => n.id === npcId);
    return !!npc && dist(player.x, player.y, player.z, npc.x, npc.y, npc.z) <= 4.5;
  }

  private handleQuestAccept(client: Client, player: PlayerState, internal: InternalPlayer, questId: string) {
    const q = QUESTS[questId];
    if (!q || !this.nearNpc(player, q.giver)) return;
    const blocker = questBlocker(q, internal.quests, player.level, worldNow());
    if (blocker) {
      client.send("notice", { text: `${q.name}: ${blocker}` });
      return;
    }
    internal.quests[q.id] = { status: "active", progress: q.objectives.map(() => 0) };
    client.send("quests", { state: internal.quests, accepted: q.id });
  }

  private handleQuestTurnIn(client: Client, player: PlayerState, internal: InternalPlayer, questId: string) {
    const q = QUESTS[questId];
    if (!q || !questInSeason(q, worldNow()) || !this.nearNpc(player, turnInNpc(q))) return;
    if (!questReady(q, internal.quests[q.id], internal.inventory)) return;

    // hand over collected items
    for (const o of q.objectives) {
      if (o.type !== "collect") continue;
      let need = o.count;
      for (let i = internal.inventory.length - 1; i >= 0 && need > 0; i--) {
        const s = internal.inventory[i];
        if (s.itemId !== o.itemId) continue;
        const take = Math.min(need, s.qty);
        s.qty -= take;
        need -= take;
        if (s.qty <= 0) internal.inventory.splice(i, 1);
      }
    }

    internal.quests[q.id] = { status: "done", progress: [] };
    player.shards += q.rewards.shards;
    const items = [...(q.rewards.items ?? [])];
    const classItem = q.rewards.classItem?.[player.classId as ClassId];
    if (classItem) items.push({ itemId: classItem, qty: 1 });
    for (const it of items) {
      // rewards never vanish: what doesn't fit lands at the player's feet
      if (this.addItem(internal, it.itemId, it.qty)) client.send("loot", { itemId: it.itemId, qty: it.qty });
      else this.spawnDrop(it.itemId, it.qty, player.x, player.y, player.z);
    }
    this.grantXp(client.sessionId, player, internal, q.rewards.xp);
    this.checkAchievements(client.sessionId);
    client.send("inventory", { inventory: internal.inventory, equipment: internal.equipment, shards: player.shards });
    client.send("quests", { state: internal.quests, completed: q.id });
    void this.persistPlayer(client.sessionId);
  }

  private handleSkillUpgrade(client: Client, player: PlayerState, internal: InternalPlayer, skillId: string) {
    const blocker = skillUpgradeBlocker(player.classId as ClassId, skillId, player.level, internal.progress.skillRanks);
    if (blocker) {
      client.send("notice", { text: blocker });
      return;
    }
    internal.progress.skillRanks[skillId] = (internal.progress.skillRanks[skillId] || 0) + 1;
    client.send("progress", internal.progress);
    void this.persistPlayer(client.sessionId);
  }

  private handleEnchant(client: Client, player: PlayerState, internal: InternalPlayer, slot: keyof Equipment, rawCharges?: number) {
    if (!["weapon", "head", "chest", "legs", "accessory"].includes(slot)) return;
    if (!this.map.safeZone) {
      client.send("notice", { text: "Enchanting is only possible in town" });
      return;
    }
    const blocker = enchantBlocker(slot, internal.equipment, internal.progress.enchants, player.shards, internal.inventory);
    if (blocker) {
      client.send("notice", { text: blocker });
      return;
    }
    const level = internal.progress.enchants[slot] || 0;
    const item = ITEMS[internal.equipment[slot] ?? ""];
    const cost = enchantCost(level, item);
    // charges are spent on this attempt whether it lands or not
    const spend = Math.min(usefulCharges(level, internal.progress.enchantCharges), Math.max(0, Math.floor(Number(rawCharges) || 0)));
    const chance = enchantChance(level, spend);
    player.shards -= cost.shards;
    this.takeItems(internal, ENCHANT_MATERIAL, cost.cores);
    this.takeItems(internal, ENCHANT_DUST, cost.dust);
    internal.progress.enchantCharges -= spend;
    const success = Math.random() * 100 < chance;
    const label = item?.name ?? `${slot[0].toUpperCase()}${slot.slice(1)}`;
    if (success) {
      internal.progress.enchants[slot] = level + 1;
      this.recalcEquipment(player, internal);
      client.send("notice", { text: `${label} enchanted to +${level + 1}` });
    } else {
      // a failed attempt never damages or destroys anything; it banks a charge toward a later try
      internal.progress.enchantCharges = Math.min(ENCHANT_CHARGE_CAP, internal.progress.enchantCharges + 1);
      client.send("notice", { text: `The enchant didn't take. ${label} stays at +${level}. Charge banked (${internal.progress.enchantCharges}).` });
    }
    client.send("enchant_result", { slot, success, level: success ? level + 1 : level, chance });
    client.send("progress", internal.progress);
    client.send("inventory", { inventory: internal.inventory, equipment: internal.equipment, shards: player.shards });
    // the roll is final: write it now rather than on the autosave
    void this.persistPlayer(client.sessionId);
  }

  /** Break an unequipped piece of gear in the bag down into dust. The item is gone for good. */
  private handleDismantle(client: Client, player: PlayerState, internal: InternalPlayer, index: number, itemId: string) {
    if (player.dead) return;
    const slot = internal.inventory[index];
    // the client names the item it means, so a bag that shifted under a click can't cost the wrong one
    if (!slot || slot.itemId !== itemId) return;
    const def = ITEMS[slot.itemId];
    const dust = dismantleYield(def, slot.enchant ?? 0);
    if (!dust) return client.send("notice", { text: "That can't be dismantled" });
    const hasDust = internal.inventory.some((s) => s.itemId === ENCHANT_DUST);
    slot.qty -= 1;
    if (slot.qty <= 0) internal.inventory.splice(index, 1);
    else if (!hasDust && internal.inventory.length >= 40) {
      slot.qty += 1;
      return client.send("notice", { text: "Make room in your bag for the dust first" });
    }
    this.addItem(internal, ENCHANT_DUST, dust);
    client.send("loot", { itemId: ENCHANT_DUST, qty: dust });
    client.send("inventory", { inventory: internal.inventory, equipment: internal.equipment, shards: player.shards });
    void this.persistPlayer(client.sessionId);
  }

  private handleMount(client: Client, player: PlayerState, internal: InternalPlayer, mountId: string | null) {
    if (!mountId) {
      player.mount = "";
      return;
    }
    const def = MOUNTS[mountId];
    // a cash shop mount belongs to the account; any other has to be learned by the character
    const cash = Object.values(COSMETICS).find((c) => c.mountId === mountId);
    const has = cash ? internal.cosmetics.includes(cash.id) : internal.progress.mounts.includes(mountId);
    if (player.dead || !def || !has || def.raceOnly) return;
    // a bought mount can be ridden from level 1, and so can the roadster: a hundred wins is licence enough
    if (!cash && mountId !== RACE_MOUNT && player.level < MOUNT_LEVEL) {
      client.send("notice", { text: `Riding requires level ${MOUNT_LEVEL}` });
      return;
    }
    player.mount = mountId;
  }

  private handleLfgPost(client: Client, player: PlayerState, internal: InternalPlayer, activity: string, note: string) {
    lfgBoard.set(internal.characterId, {
      characterId: internal.characterId,
      name: player.name,
      classId: player.classId as ClassId,
      level: player.level,
      mapId: this.mapId,
      activity: (LFG_ACTIVITIES as readonly string[]).includes(activity) ? activity : "Anything",
      note: String(note ?? "").replace(/\s+/g, " ").trim().slice(0, 80),
      at: Date.now(),
    });
    client.send("lfg", { listings: lfgListings() });
  }

  /** The shop run by this NPC, if the player is standing at it. */
  private shopAt(client: Client, player: PlayerState, npcId: string) {
    const shop = SHOPS[npcId];
    if (!shop) return null;
    if (!this.nearNpc(player, npcId)) {
      client.send("notice", { text: "You're too far from the shop" });
      return null;
    }
    return shop;
  }

  private handleShopBuy(client: Client, player: PlayerState, internal: InternalPlayer, npcId: string, itemId: string, rawQty: number) {
    const shop = this.shopAt(client, player, npcId);
    const def = ITEMS[itemId];
    if (!shop || !def || !shop.stock.includes(itemId)) return;
    const qty = Math.floor(Number(rawQty));
    if (!(qty >= 1) || qty > (def.stackable ? def.maxStack : 1)) return;
    const cost = buyPrice(def) * qty;
    if (player.shards < cost) {
      client.send("notice", { text: "Not enough shards" });
      return;
    }
    if (bagRoomFor(internal.inventory, itemId) < qty || !this.addItem(internal, itemId, qty)) {
      client.send("notice", { text: "Your bag is full" });
      return;
    }
    player.shards -= cost;
    client.send("loot", { itemId, qty });
    client.send("inventory", { inventory: internal.inventory, equipment: internal.equipment, shards: player.shards });
    void this.persistPlayer(client.sessionId);
  }

  private handleShopSell(client: Client, player: PlayerState, internal: InternalPlayer, npcId: string, slot: number, rawQty: number) {
    if (!this.shopAt(client, player, npcId)) return;
    const stack = Number.isInteger(slot) ? internal.inventory[slot] : undefined;
    const def = stack && ITEMS[stack.itemId];
    if (!stack || !def) return;
    const qty = Math.floor(Number(rawQty));
    if (!(qty >= 1) || qty > stack.qty) return;
    stack.qty -= qty;
    if (stack.qty <= 0) internal.inventory.splice(slot, 1);
    player.shards += sellPrice(def) * qty;
    client.send("inventory", { inventory: internal.inventory, equipment: internal.equipment, shards: player.shards });
    void this.persistPlayer(client.sessionId);
  }

  /* ------------------------------------------------------------ life skills */

  private nodeRespawn = new Map<string, number>();

  private sendBag(client: Client, player: PlayerState, internal: InternalPlayer) {
    client.send("inventory", { inventory: internal.inventory, equipment: internal.equipment, shards: player.shards });
  }

  /** Today's gather count, rolling the counter over when the UTC day has changed. */
  private gatheredToday(internal: InternalPlayer): number {
    const today = utcDay(Date.now());
    if (internal.progress.gather.day !== today) internal.progress.gather = { day: today, count: 0 };
    return internal.progress.gather.count;
  }

  private grantProfessionXp(client: Client, internal: InternalPlayer, profession: keyof typeof PROFESSIONS, xp: number) {
    const before = internal.progress.professions[profession] ?? 0;
    internal.progress.professions[profession] = before + xp;
    const level = professionLevel(before + xp);
    if (level > professionLevel(before)) client.send("notice", { text: `${PROFESSIONS[profession].name} reached level ${level}!` });
  }

  /** Drop whatever the player was mining or forging. Safe to call when they were doing neither. */
  private stopWork(client: Client | undefined, internal: InternalPlayer, reason?: string) {
    if (internal.performing && client) this.stopPerformance(client.sessionId, internal, false);
    if (!internal.gathering && !internal.crafting && !internal.fishing) return;
    internal.gathering = undefined;
    internal.crafting = undefined;
    if (internal.fishing && client) this.stowRod(client.sessionId);
    internal.fishing = undefined;
    client?.send("work", { kind: null, reason });
  }

  private handleGather(client: Client, player: PlayerState, internal: InternalPlayer, nodeId: string) {
    if (player.dead || internal.gathering || internal.fishing) return;
    const node = this.state.nodes.get(nodeId);
    if (node && isFishingSpot(node.type)) return this.handleCast(client, player, internal, nodeId);
    const type = node && NODE_TYPES[node.type];
    if (!node || !type || !node.ready) return;
    if (dist(player.x, player.y, player.z, node.x, node.y, node.z) > GATHER_RANGE) return;
    const blocker = gatherBlocker(type, internal.progress.professions[type.profession] ?? 0, this.gatheredToday(internal));
    if (blocker) {
      client.send("notice", { text: blocker });
      return;
    }
    internal.crafting = undefined;
    player.mount = "";
    internal.gathering = { nodeId, doneAt: Date.now() + type.gatherMs, x: player.x, z: player.z };
    client.send("work", { kind: "gather", nodeId, ms: type.gatherMs });
  }

  private handleCraft(client: Client, player: PlayerState, internal: InternalPlayer, npcId: string, recipeId: string, rawQty: number) {
    if (player.dead) return;
    const recipe = RECIPES[recipeId];
    const npc = this.state.npcs.find((n) => n.id === npcId);
    if (!recipe || !npc || npc.role !== recipe.station) return;
    if (!this.nearNpc(player, npcId)) {
      client.send("notice", { text: "You're too far from the forge" });
      return;
    }
    const qty = Math.floor(Number(rawQty));
    const blocker = craftBlocker(recipe, qty, internal.inventory, internal.progress.professions[recipe.profession] ?? 0);
    if (blocker) {
      client.send("notice", { text: blocker });
      return;
    }
    internal.gathering = undefined;
    internal.crafting = { recipeId, npcId, left: qty, nextAt: Date.now() + CRAFT_MS };
    client.send("work", { kind: "craft", recipeId, left: qty, ms: CRAFT_MS });
  }

  private tickWork(sessionId: string, player: PlayerState, internal: InternalPlayer, now: number) {
    const client = this.clients.find((c) => c.sessionId === sessionId);
    if (!client) return;

    const g = internal.gathering;
    if (g) {
      const node = this.state.nodes.get(g.nodeId);
      const type = node && NODE_TYPES[node.type];
      // walking off, or someone else finishing the vein first, ends the attempt
      if (!node || !type || !node.ready || Math.hypot(player.x - g.x, player.z - g.z) > 0.6) return this.stopWork(client, internal);
      if (now < g.doneAt) return;
      internal.gathering = undefined;
      client.send("work", { kind: null });

      const tool = toolBonus(internal.inventory, type.profession);
      const got: { itemId: string; qty: number }[] = [];
      type.yields.forEach((y, i) => {
        if (Math.random() >= y.chance) return;
        let qty = y.min + Math.floor(Math.random() * (y.max - y.min + 1));
        if (i === 0 && Math.random() < tool.bonus) qty += 1;
        got.push({ itemId: y.itemId, qty });
      });
      // the ore itself has to fit; a full bag leaves the vein standing
      if (!got.length || !this.addItem(internal, got[0].itemId, got[0].qty)) {
        client.send("notice", { text: "Your bag is full" });
        return;
      }
      client.send("loot", got[0]);
      for (const extra of got.slice(1)) if (this.addItem(internal, extra.itemId, extra.qty)) client.send("loot", extra);

      node.ready = false;
      this.nodeRespawn.set(g.nodeId, now + type.respawnMs);
      internal.progress.gather.count = this.gatheredToday(internal) + 1;
      this.bountyEvent(client.sessionId, "gather");
      this.bumpStats(client.sessionId, ["gather"]);
      this.grantProfessionXp(client, internal, type.profession, type.xp);
      this.sendBag(client, player, internal);
      client.send("progress", internal.progress);
      return;
    }

    const c = internal.crafting;
    if (c) {
      const recipe = RECIPES[c.recipeId];
      if (!recipe || !this.nearNpc(player, c.npcId)) return this.stopWork(client, internal);
      if (now < c.nextAt) return;
      if (craftBlocker(recipe, 1, internal.inventory, internal.progress.professions[recipe.profession] ?? 0)) return this.stopWork(client, internal);

      const taken = recipe.inputs.map((i) => ({ ...i }));
      for (const input of taken) this.takeItems(internal, input.itemId, input.qty);
      if (!this.addItem(internal, recipe.output.itemId, recipe.output.qty)) {
        // nowhere to put the result: hand the materials back and stop
        for (const input of taken) this.addItem(internal, input.itemId, input.qty);
        client.send("notice", { text: "Your bag is full" });
        this.sendBag(client, player, internal);
        return this.stopWork(client, internal);
      }
      client.send("loot", recipe.output);
      this.grantProfessionXp(client, internal, recipe.profession, recipe.xp);
      this.sendBag(client, player, internal);
      client.send("progress", internal.progress);

      c.left -= 1;
      if (c.left <= 0) {
        internal.crafting = undefined;
        client.send("work", { kind: null });
        void this.persistPlayer(sessionId);
      } else {
        c.nextAt = now + CRAFT_MS;
        client.send("work", { kind: "craft", recipeId: c.recipeId, left: c.left, ms: CRAFT_MS });
      }
    }
  }

  /* ---------------------------------------------------------------- fishing */

  private caughtToday(internal: InternalPlayer): number {
    const today = utcDay(Date.now());
    if (internal.progress.fish.day !== today) internal.progress.fish = { day: today, count: 0 };
    return internal.progress.fish.count;
  }

  private handleCast(client: Client, player: PlayerState, internal: InternalPlayer, nodeId: string) {
    const node = this.state.nodes.get(nodeId);
    if (!node || dist(player.x, player.y, player.z, node.x, node.y, node.z) > GATHER_RANGE + 1) return;
    // you fish from the bank, not from the middle of the pond
    if (getVoxel(this.map, Math.floor(player.x), Math.floor(player.y), Math.floor(player.z)) === WATER) {
      client.send("notice", { text: "Stand on the bank to cast" });
      return;
    }
    const level = professionLevel(internal.progress.professions.fishing ?? 0);
    const rod = bestRod(internal.inventory, level);
    const blocker = fishBlocker(this.caughtToday(internal)) ?? spotBlocker(node.type, level, rod);
    if (blocker) {
      client.send("notice", { text: blocker });
      return;
    }
    this.stopWork(client, internal);
    player.mount = "";
    const wait = FISH_WAIT_MS[0] + Math.random() * (FISH_WAIT_MS[1] - FISH_WAIT_MS[0]);
    internal.fishing = { nodeId, biteAt: Date.now() + wait, x: player.x, z: player.z, water: FISH_SPOTS[node.type].water, rod };
    // everyone nearby sees the rod come out
    player.anim = ANIM_FISHING;
    client.send("work", { kind: "fish", nodeId, rod: rod.tier });
  }

  /** What everyone else sees a player wearing: the weapon in the hand and the three armour pieces. */
  private showGear(player: PlayerState, equipment: Equipment, worn: Worn, owned: readonly string[]) {
    // a worn outfit is drawn in place of the armour; the armour still counts for stats
    const outfit = worn.outfit && owned.includes(worn.outfit) ? COSMETICS[worn.outfit]?.outfit : undefined;
    player.weapon = equipment.weapon || "";
    player.head = outfit?.head ?? (equipment.head || "");
    player.chest = outfit?.chest ?? (equipment.chest || "");
    player.legs = outfit?.legs ?? (equipment.legs || "");
    player.aura = worn.aura && owned.includes(worn.aura) ? worn.aura : "";
  }

  /* ---------------------------------------------------------- achievements */

  /** Count something toward achievements, and unlock any that it completes. */
  private bumpStats(sessionId: string, keys: StatKey[], n = 1) {
    const internal = this.internals.get(sessionId);
    if (!internal) return;
    for (const k of keys) internal.progress.stats[k] = (internal.progress.stats[k] ?? 0) + n;
    if (this.checkAchievements(sessionId)) return;
    // nothing unlocked: the new counts go out now and then, not on every kill
    const now = Date.now();
    if (now - (internal.statsSentAt ?? 0) > 5000) {
      internal.statsSentAt = now;
      this.clients.find((c) => c.sessionId === sessionId)?.send("progress", internal.progress);
    }
  }

  /** Unlock every achievement now reached. Pays its shards and announces it. True if any unlocked. */
  private checkAchievements(sessionId: string): boolean {
    const internal = this.internals.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!internal || !player) return false;
    const pr = internal.progress;
    const quests = Object.values(internal.quests).filter((q) => q.status === "done").length;
    const fresh = ACHIEVEMENT_LIST.filter((d) => !pr.achievements.includes(d.id) && achievementValue(d, pr.stats, { level: player.level, quests }) >= d.goal);
    if (!fresh.length) return false;
    const client = this.clients.find((c) => c.sessionId === sessionId);
    for (const d of fresh) {
      pr.achievements.push(d.id);
      player.shards += d.shards;
      client?.send("achievement", { id: d.id });
    }
    internal.statsSentAt = Date.now();
    client?.send("progress", pr);
    if (client) this.sendBag(client, player, internal);
    void this.persistPlayer(sessionId);
    return true;
  }

  private handleTitleSet(client: Client, player: PlayerState, internal: InternalPlayer, id: string | null) {
    if (id !== null && (typeof id !== "string" || !ACHIEVEMENTS[id] || !internal.progress.achievements.includes(id))) return;
    internal.progress.title = id;
    player.honor = id ? ACHIEVEMENTS[id].title : "";
    client.send("progress", internal.progress);
    void this.persistPlayer(client.sessionId);
  }

  /* ---------------------------------------------------------------- invites */

  /** Hear about this account's invites while it's here: a friend's payout lands at once. */
  private listenForInvites(client: Client, player: PlayerState, internal: InternalPlayer) {
    internal.inviteOff = onInviteNews(internal.userId, (text) => {
      if (!this.internals.has(client.sessionId)) return;
      client.send("invite_reward", { text });
      void this.syncCash(client, player, internal);
    });
  }

  /** Pay this account's own invite, if a character just grew enough, and tell both sides. */
  private async checkInvite(sessionId: string) {
    try {
      // the payout reads the level from the database, so the new level has to be saved first
      await this.persistPlayer(sessionId);
      const internal = this.internals.get(sessionId);
      if (!internal) return;
      const paid = await payInvite(internal.userId);
      if (!paid) return;
      tellAccount(internal.userId, `Your friend's invite paid off: ${paid.inviteeText}.`);
      tellAccount(paid.inviterId, `A friend you invited reached level ${INVITE_LEVEL}! You got ${paid.inviterText}.`);
    } catch (err) {
      console.error("invite payout failed", err);
    }
  }

  /* ------------------------------------------------------- login calendar */

  private async handleCalendarClaim(client: Client, player: PlayerState, internal: InternalPlayer) {
    if (internal.buying) return;
    internal.buying = true;
    try {
      const got = await claimCalendar(internal.userId);
      if (!this.internals.has(client.sessionId)) return;
      if (typeof got === "string") {
        client.send("notice", { text: got });
        return;
      }
      const { reward, cosmetic } = got;
      const parts: string[] = [];
      const shards = (reward.shards ?? 0) + (reward.cosmetic && !cosmetic ? reward.fallbackShards ?? 0 : 0);
      if (shards) {
        player.shards += shards;
        parts.push(`${shards} shards`);
      }
      for (const it of reward.items ?? []) {
        // rewards never vanish: what doesn't fit lands at the player's feet
        if (this.addItem(internal, it.itemId, it.qty)) client.send("loot", { itemId: it.itemId, qty: it.qty });
        else this.spawnDrop(it.itemId, it.qty, player.x, player.y, player.z);
        parts.push(`${it.qty} × ${ITEMS[it.itemId]?.name ?? it.itemId}`);
      }
      if (reward.gems) parts.push(`${reward.gems} Prism Gems`);
      if (cosmetic) parts.push(COSMETICS[cosmetic]?.name ?? cosmetic);
      client.send("calendar_claimed", { day: got.day, text: parts.join(", "), cosmetic });
      this.bumpStats(client.sessionId, ["calendar"]);
      this.sendBag(client, player, internal);
      void this.persistPlayer(client.sessionId);
      await this.syncCash(client, player, internal);
    } catch (err) {
      console.error("calendar claim failed", err);
      client.send("notice", { text: "The reward could not be claimed. Try again." });
    } finally {
      internal.buying = false;
    }
  }

  /** Re-read the account's gems and cosmetics, and tell the client where it stands. */
  private async syncCash(client: Client, player: PlayerState, internal: InternalPlayer) {
    const shop = await accountShop(internal.userId);
    if (!this.internals.has(client.sessionId)) return;
    internal.cosmetics = shop.owned;
    internal.gems = shop.gems;
    this.showGear(player, internal.equipment, internal.progress.worn, internal.cosmetics);
    client.send("cashshop", shopState(shop, internal.progress.worn));
  }

  private async handleCashBuy(client: Client, player: PlayerState, internal: InternalPlayer, id: string) {
    if (internal.buying) return;
    internal.buying = true;
    try {
      const error = await buyListing(internal.userId, String(id));
      if (!this.internals.has(client.sessionId)) return;
      const name = COSMETICS[id]?.name ?? BUNDLES[id]?.name ?? "It";
      client.send("notice", { text: error ?? `${name} is yours. Put it on from the shop's "Yours" tab.` });
      await this.syncCash(client, player, internal);
    } catch (err) {
      console.error("cash shop purchase failed", err);
      client.send("notice", { text: "The purchase did not go through. No gems were taken." });
    } finally {
      internal.buying = false;
    }
  }

  private handleCashWear(client: Client, player: PlayerState, internal: InternalPlayer, kind: string, id: string | null) {
    if (kind !== "outfit" && kind !== "mount" && kind !== "aura") return;
    if (id !== null && (COSMETICS[id]?.kind !== kind || !internal.cosmetics.includes(id))) return;
    internal.progress.worn[kind] = id;
    // picking a cash shop mount makes it the one V calls again
    if (kind === "mount" && id) internal.progress.favMount = null;
    if (kind === "mount" && player.mount && MOUNTS[player.mount]?.itemId === "") player.mount = "";
    this.showGear(player, internal.equipment, internal.progress.worn, internal.cosmetics);
    void this.syncCash(client, player, internal);
  }

  private stowRod(sessionId: string) {
    const player = this.state.players.get(sessionId);
    if (player && player.anim === ANIM_FISHING) player.anim = 0;
  }

  private tickFishing(sessionId: string, player: PlayerState, internal: InternalPlayer, now: number) {
    const f = internal.fishing!;
    const client = this.clients.find((c) => c.sessionId === sessionId);
    if (!client) return;
    if (Math.hypot(player.x - f.x, player.z - f.z) > 0.6) return this.stopWork(client, internal);
    if (f.hooked) {
      // the client says how the fight ended; one that never says is a lost fish
      if (now - f.hooked.startedAt > f.hooked.params.maxMs + 5000) this.stopWork(client, internal, "The line snapped");
      return;
    }
    if (!f.biteUntil && now >= f.biteAt) {
      f.biteUntil = now + FISH_BITE_MS;
      client.send("work", { kind: "fish", nodeId: f.nodeId, bite: true, ms: FISH_BITE_MS });
    } else if (f.biteUntil && now > f.biteUntil) {
      this.stopWork(client, internal, "It got away");
    }
  }

  /**
   * The player pulled the line. Only a pull during the bite hooks anything. The server decides
   * there and then what is on the line; a fish starts the reeling game, anything else comes
   * straight up.
   */
  private handleReel(client: Client, player: PlayerState, internal: InternalPlayer) {
    const f = internal.fishing;
    if (!f || f.hooked) return;
    if (!f.biteUntil) return this.stopWork(client, internal, "Too early: nothing was on the line");
    const level = professionLevel(internal.progress.professions.fishing ?? 0);
    const c = rollCatch(f.water, level, f.rod, Math.random());
    if (c.kind !== "fish") {
      internal.fishing = undefined;
      this.stowRod(client.sessionId);
      client.send("work", { kind: null });
      void this.landCatch(client, player, internal, c, 0);
      return;
    }
    const params = fightParams(c.species.difficulty, f.rod, level);
    f.hooked = { c, weight: rollWeight(c.species, f.rod, Math.random()), startedAt: Date.now(), params };
    // the client learns how hard it fights and how rare it is, not what it is
    client.send("fish_fight", { ...params, difficulty: c.species.difficulty, rarity: c.species.rarity });
  }

  /** The reeling game ended. A win that came too fast to be real is a lost fish. */
  private async handleReelEnd(client: Client, player: PlayerState, internal: InternalPlayer, ok: boolean) {
    const f = internal.fishing;
    if (!f?.hooked) return;
    const { c, weight, startedAt, params } = f.hooked;
    const took = Date.now() - startedAt;
    internal.fishing = undefined;
    this.stowRod(client.sessionId);
    if (!ok || took < params.minMs || took > params.maxMs + 3000) {
      client.send("work", { kind: null, reason: ok ? "It slipped the hook" : "It got away" });
      return;
    }
    client.send("work", { kind: null });
    await this.landCatch(client, player, internal, c, weight);
  }

  /** Whatever came up out of the water goes in the bag, the log and the records. */
  private async landCatch(client: Client, player: PlayerState, internal: InternalPlayer, c: Catch, weight: number) {
    let xp = 4;
    const stats: StatKey[] = ["fish"];
    if (c.kind === "fish") {
      const sp = c.species;
      if (!this.addItem(internal, sp.id, 1)) {
        client.send("notice", { text: "Your bag is full" });
        return;
      }
      const log = internal.progress.fishLog;
      const had = log[sp.id];
      const entry = had ?? { n: 0, best: 0, trophies: 0 };
      const trophy = isTrophy(sp, weight);
      const best = weight > entry.best;
      entry.n++;
      if (best) entry.best = weight;
      if (trophy) entry.trophies++;
      log[sp.id] = entry;
      if (!had) stats.push("fish_species");
      if (trophy) stats.push("fish_trophy");
      xp = sp.xp + (trophy ? Math.ceil(sp.xp / 2) : 0);
      const derbyPlace = derbyWeighIn(internal.characterId, player.name, this.mapId, sp.id, weight);
      const record = await offerRecord(sp.id, weight, internal.characterId, player.name).catch((err) => {
        console.error("fish record failed", err);
        return false;
      });
      // the player may have left while the record was checked
      if (!this.internals.has(client.sessionId)) return;
      client.send("fish_catch", { species: sp.id, weight, trophy, first: !had, best: best && !!had, record, derbyPlace, xp });
      const what = `${formatWeight(weight)} ${sp.name}`;
      if (sp.rarity === "legendary" || sp.rarity === "epic") {
        // a legendary is news everywhere; an epic, to everyone on this beach
        const line = { channel: "global", from: "Coral Coast", text: `${player.name} landed a ${what}!`, at: Date.now() };
        if (sp.rarity === "legendary") for (const [, p] of everyoneOnline()) p.client.send("chat", line);
        else for (const cl of this.clients) cl.send("chat", line);
      } else if (record && trophy) {
        // a record on a tiddler isn't news; a trophy-sized one is
        this.pushChat("system", "System", `New record! ${player.name} landed a ${what}.`, player);
      }
    } else if (c.kind === "item") {
      if (!this.addItem(internal, c.itemId, 1)) {
        client.send("notice", { text: "Your bag is full" });
        return;
      }
      client.send("loot", { itemId: c.itemId, qty: 1 });
    } else {
      const amount = c.min + Math.floor(Math.random() * (c.max - c.min + 1));
      player.shards += amount;
      client.send("notice", { text: `You hooked ${c.label} ${amount} shards` });
    }
    tally("fishCaught");
    internal.progress.fish.count = this.caughtToday(internal) + 1;
    this.bountyEvent(client.sessionId, "fish");
    this.bumpStats(client.sessionId, stats);
    this.grantProfessionXp(client, internal, "fishing", xp);
    this.grantXp(client.sessionId, player, internal, FISH_CHARACTER_XP);
    this.sendBag(client, player, internal);
    client.send("progress", internal.progress);
  }

  /** Pay any Coral Derby prizes waiting for this character. */
  private async payDerbyPrizes(sessionId: string, characterId: string) {
    const rows = await claimPrizes(characterId).catch((err) => {
      console.error("derby prizes failed", err);
      return [];
    });
    if (!rows.length) return;
    const internal = this.internals.get(sessionId);
    const player = this.state.players.get(sessionId);
    const client = this.clients.find((c) => c.sessionId === sessionId);
    if (!internal || !player || !client || internal.characterId !== characterId) {
      // gone between the query and now: put them back for next time
      await prisma.derbyPrize.createMany({ data: rows.map(({ place, shards, medals, goal }) => ({ characterId, place, shards, medals, goal })) });
      return;
    }
    for (const r of rows) {
      player.shards += r.shards;
      // medals are a stack, so a full bag only fails when there is no stack and no room
      if (!this.addItem(internal, "derby_medal", r.medals)) {
        // no room: the medals wait for the next time the player arrives somewhere
        await prisma.derbyPrize.create({ data: { characterId, place: 99, shards: 0, medals: r.medals, goal: r.goal } });
        client.send("notice", { text: "Your bag is full: make room, and your Derby Medals will be handed over next time you travel." });
      }
      if (r.place === 99) continue;
      const place = r.place === 1 ? "1st" : r.place === 2 ? "2nd" : r.place === 3 ? "3rd" : `${r.place}th`;
      client.send("notice", { text: `Coral Derby (${r.goal}): you came ${place}! +${r.shards} shards, +${r.medals} Derby Medal${r.medals === 1 ? "" : "s"}` });
      if (r.place === 1) this.bumpStats(sessionId, ["derby_win"]);
    }
    this.sendBag(client, player, internal);
    void this.persistPlayer(sessionId);
  }

  /** Old Tully trades rods for Derby Medals. */
  private handleDerbyBuy(client: Client, player: PlayerState, internal: InternalPlayer, itemId: string) {
    const offer = DERBY_SHOP.find((o) => o.itemId === itemId);
    if (!offer) return;
    let near = false;
    this.state.npcs.forEach((n) => {
      if (n.role === "derby" && dist(player.x, player.y, player.z, n.x, n.y, n.z) <= 5) near = true;
    });
    if (!near) return;
    const medals = internal.inventory.filter((sl) => sl.itemId === "derby_medal").reduce((n, sl) => n + sl.qty, 0);
    if (medals < offer.medals) {
      client.send("notice", { text: `That takes ${offer.medals} Derby Medals` });
      return;
    }
    if (!this.addItem(internal, itemId, 1)) {
      client.send("notice", { text: "Your bag is full" });
      return;
    }
    this.takeItems(internal, "derby_medal", offer.medals);
    client.send("loot", { itemId, qty: 1 });
    this.sendBag(client, player, internal);
    void this.persistPlayer(client.sessionId);
  }

  /* ------------------------------------------------------------------ music */

  private performances = new Map<string, { startedAt: number; msg: { by: string; name: string; text: string; instrument: string } }>();

  private handleScoreSave(client: Client, internal: InternalPlayer, slot: number, rawName: string, rawText: string) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= SCORE_SLOTS) return;
    const text = String(rawText ?? "").trim();
    const parsed = parseScore(text);
    if (parsed.error) {
      client.send("notice", { text: parsed.error });
      return;
    }
    // names are shown to other players, so keep them to plain characters
    const name = String(rawName ?? "").replace(/[^A-Za-z0-9 '\-]/g, "").replace(/\s+/g, " ").trim().slice(0, SCORE_NAME_MAX) || "Untitled";
    internal.progress.scores[slot] = { name, text };
    client.send("progress", internal.progress);
    client.send("notice", { text: `Saved "${name}"` });
  }

  private handlePerform(client: Client, player: PlayerState, internal: InternalPlayer, slot: number) {
    if (player.dead) return;
    const score = Number.isInteger(slot) ? internal.progress.scores[slot] : null;
    if (!score) return;
    const now = Date.now();
    if (now - (internal.lastPerformAt ?? 0) < PERFORM_COOLDOWN_MS) {
      client.send("notice", { text: "Catch your breath before the next piece" });
      return;
    }
    // re-check on the way out: a saved score is still only trusted after parsing
    const parsed = parseScore(score.text);
    if (parsed.error) {
      client.send("notice", { text: parsed.error });
      return;
    }
    this.stopWork(client, internal);
    internal.lastPerformAt = now;
    player.mount = "";
    player.anim = 5;
    internal.performing = { endsAt: now + parsed.durationMs + 400, xp: scoreXp(parsed), key: score.text, x: player.x, z: player.z };
    const msg = { by: player.name, name: score.name, text: score.text, instrument: CLASS_INSTRUMENT[player.classId] ?? "lute" };
    this.performances.set(client.sessionId, { startedAt: now, msg });
    this.broadcast("perform", { ...msg, sessionId: client.sessionId, elapsed: 0 });
  }

  /** End a performance. Only a piece played to the end pays, once per piece per day, up to the daily cap. */
  private stopPerformance(sessionId: string, internal: InternalPlayer, finished: boolean) {
    const perf = internal.performing;
    if (!perf) return;
    internal.performing = undefined;
    this.performances.delete(sessionId);
    const player = this.state.players.get(sessionId);
    if (player && player.anim === 5) player.anim = 0;
    this.broadcast("perform_stop", { sessionId });
    const client = this.clients.find((c) => c.sessionId === sessionId);
    if (!finished || !client) return;

    const today = utcDay(Date.now());
    const music = internal.progress.music;
    if (music.day !== today) internal.progress.music = { day: today, xp: 0, played: [] };
    const m = internal.progress.music;
    if (m.played.includes(perf.key)) {
      client.send("notice", { text: "Lovely. This piece has already paid out today." });
      return;
    }
    const xp = Math.min(perf.xp, MUSIC_DAILY_XP - m.xp);
    if (xp <= 0) {
      client.send("notice", { text: "You've earned all the music XP you can today" });
      return;
    }
    m.xp += xp;
    m.played.push(perf.key);
    this.grantProfessionXp(client, internal, "music", xp);
    client.send("progress", internal.progress);
    client.send("notice", { text: `Performance complete: +${xp} Music XP` });
  }

  /** Remove `qty` of an item across stacks. Callers check the bag holds enough first. */
  private takeItems(internal: InternalPlayer, itemId: string, qty: number) {
    for (let i = internal.inventory.length - 1; i >= 0 && qty > 0; i--) {
      const slot = internal.inventory[i];
      if (slot.itemId !== itemId) continue;
      const n = Math.min(slot.qty, qty);
      slot.qty -= n;
      qty -= n;
      if (slot.qty <= 0) internal.inventory.splice(i, 1);
    }
  }

  private spawnDrop(itemId: string, qty: number, x: number, y: number, z: number) {
    const id = `drop_${++this.dropSeq}`;
    const d = new DropState();
    d.id = id;
    d.itemId = itemId;
    d.qty = qty;
    d.x = x + (Math.random() - 0.5);
    d.y = y;
    d.z = z + (Math.random() - 0.5);
    this.state.drops.set(id, d);
    setTimeout(() => {
      this.state.drops.delete(id);
      this.dropLocks.delete(id);
    }, 60000);
    return id;
  }

  private equipHpBonus(internal: InternalPlayer): number {
    return gearTotalsEnchanted(internal.equipment, internal.progress.enchants).hp;
  }

  private handleChat(
    sessionId: string,
    player: PlayerState,
    internal: InternalPlayer,
    msg: Extract<ClientMessage, { type: "chat" }>
  ) {
    const text = String(msg.text || "").slice(0, 200).trim();
    if (!text) return;
    if (msg.channel === "proximity") {
      this.state.players.forEach((p, sid) => {
        if (dist(player.x, player.y, player.z, p.x, p.y, p.z) <= PROXIMITY_CHAT_RANGE) {
          this.clients.find((c) => c.sessionId === sid)?.send("chat", {
            channel: "proximity",
            from: player.name,
            text,
            at: Date.now(),
          });
        }
      });
      return;
    }
    if (msg.channel === "guild") {
      if (!guildChat(internal.characterId, player.name, text))
        this.clients.find((c) => c.sessionId === sessionId)?.send("notice", { text: "You are not in a guild" });
      return;
    }
    if (msg.channel === "party") {
      if (!partyChat(internal.characterId, player.name, text))
        this.clients.find((c) => c.sessionId === sessionId)?.send("notice", { text: "You are not in a party" });
      return;
    }
    this.pushChat("global", player.name, text);
  }

  /** Chat is a message, never room state. Give `near` to tell only the players around that spot. */
  private pushChat(channel: string, from: string, text: string, near?: { x: number; z: number }) {
    const line = { channel, from, text, at: Date.now() };
    if (near) this.broadcastNear(near.x, near.z, "chat", line);
    else this.broadcast("chat", line);
  }

  private handleInteract(client: Client, player: PlayerState, targetId: string) {
    const npc = this.state.npcs.find((n) => n.id === targetId);
    if (!npc) return;
    if (dist(player.x, player.y, player.z, npc.x, npc.y, npc.z) > 4) return;
    const def = this.map.npcs.find((n) => n.id === targetId);
    const internal = this.internals.get(client.sessionId);
    if (npc.id === ASSISTANT_NPC_ID) {
      // the owner gets the order window; a visitor gets a polite brush-off
      if (internal && internal.characterId === this.housingOwnerId) client.send("assistant", { hasStation: this.hasStation() });
      else client.send("npc_dialogue", { id: npc.id, name: npc.name, role: npc.role, lines: ["Sorry, I only take orders from the owner of the house."] });
      return;
    }
    if (npc.role === "bounty") {
      if (internal) {
        const player = this.state.players.get(client.sessionId);
        if (player && this.rollBounties(internal, player)) client.send("progress", internal.progress);
      }
      client.send("bounty_board", {});
      return;
    }
    if (npc.role === "derby") {
      client.send("fish_log", { tab: "derby" });
      return;
    }
    if (npc.role === RACE_NPC_ROLE) {
      const trackId = TRACK_OF_HOME[this.mapId as RaceHome];
      if (!trackId || !internal) return;
      client.send("race_open", { trackId });
      void this.sendRaceInfo(client, internal, trackId);
      return;
    }
    if (npc.role === "herald") {
      if (!hasHerald(seasonPhase(worldNow()))) return;
      client.send("transfer", { mapId: "midnight_plaza" });
      return;
    }
    const nq = internal ? npcQuest(npc.id, internal.quests, player.level, internal.inventory, worldNow()) : { status: null, quest: null };
    const q = nq.quest;
    const lines =
      q && nq.status === "turnin" ? q.complete : q && nq.status === "offer" ? q.offer : q && nq.status === "waiting" ? [q.waiting] : def?.dialogue || ["..."];
    client.send("npc_dialogue", {
      id: npc.id,
      name: npc.name,
      role: npc.role,
      lines,
      quest: q && nq.status !== "waiting" ? { id: q.id, action: nq.status === "turnin" ? "turn_in" : "accept" } : undefined,
      shop: SHOPS[npc.id] ? npc.id : undefined,
      cores: npc.role === "cores" ? npc.id : undefined,
      station: Object.values(RECIPES).some((r) => r.station === npc.role) ? npc.role : undefined,
    });
  }

  private handlePickup(
    client: Client,
    player: PlayerState,
    internal: InternalPlayer,
    dropId: string
  ) {
    const drop = this.state.drops.get(dropId);
    if (!drop) return;
    if (dist(player.x, player.y, player.z, drop.x, drop.y, drop.z) > 3) return;
    const lock = this.dropLocks.get(dropId);
    if (lock && Date.now() < lock.until && player.partyId !== lock.partyId) {
      const now = Date.now();
      if (now - (internal.bagFullAt ?? 0) > 4000) {
        internal.bagFullAt = now;
        client.send("notice", { text: "That belongs to another party for a few more seconds." });
      }
      return;
    }
    // leave it on the ground rather than destroying it when there's no room
    if (!this.addItem(internal, drop.itemId, drop.qty)) {
      const now = Date.now();
      if (now - (internal.bagFullAt ?? 0) > 4000) {
        internal.bagFullAt = now;
        client.send("notice", { text: "Your bag is full" });
      }
      return;
    }
    this.state.drops.delete(dropId);
    this.dropLocks.delete(dropId);
    client.send("loot", { itemId: drop.itemId, qty: drop.qty });
    client.send("inventory", {
      inventory: internal.inventory,
      equipment: internal.equipment,
      shards: player.shards,
    });
  }

  /** Returns false when the bag had no room. */
  private addItem(internal: InternalPlayer, itemId: string, qty: number, enchant = 0): boolean {
    const def = ITEMS[itemId];
    if (!def) return false;
    if (def.stackable) {
      // top up stacks that have room first; only what's left over needs a new slot
      let left = qty;
      for (const s of internal.inventory) {
        if (left <= 0) break;
        if (s.itemId !== itemId || s.qty >= def.maxStack) continue;
        const put = Math.min(left, def.maxStack - s.qty);
        s.qty += put;
        left -= put;
      }
      while (left > 0) {
        if (internal.inventory.length >= 40) return false;
        const put = Math.min(left, def.maxStack);
        internal.inventory.push({ itemId, qty: put });
        left -= put;
      }
      return true;
    }
    if (internal.inventory.length >= 40) return false;
    internal.inventory.push(enchant > 0 ? { itemId, qty, enchant } : { itemId, qty });
    return true;
  }

  private handleUseItem(
    client: Client,
    player: PlayerState,
    internal: InternalPlayer,
    slot: number
  ) {
    const item = internal.inventory[slot];
    if (!item) return;
    const def = ITEMS[item.itemId];
    if (def?.type === "mount" && def.mountId) {
      if (internal.progress.mounts.includes(def.mountId)) {
        client.send("notice", { text: "You already know this mount" });
        return;
      }
      internal.progress.mounts.push(def.mountId);
      internal.inventory.splice(slot, 1);
      client.send("notice", { text: `Learned ${MOUNTS[def.mountId]?.name ?? "a mount"}! Press V to ride` });
      client.send("progress", internal.progress);
      client.send("inventory", { inventory: internal.inventory, equipment: internal.equipment, shards: player.shards });
      void this.persistPlayer(client.sessionId);
      return;
    }
    const buff = def?.buffId ? BUFFS[def.buffId] : undefined;
    if (def?.type === "consumable" && buff) {
      internal.progress.buffs[buff.id] = Date.now() + buff.durationMs;
      item.qty -= 1;
      if (item.qty <= 0) internal.inventory.splice(slot, 1);
      client.send("notice", { text: `${buff.name}: ${buff.description} for ${Math.round(buff.durationMs / 60000)} minutes` });
      client.send("progress", internal.progress);
      client.send("inventory", { inventory: internal.inventory, equipment: internal.equipment, shards: player.shards });
      return;
    }
    if (!def || def.type !== "consumable" || !def.heal) return;
    player.hp = Math.min(player.maxHp, player.hp + def.heal);
    item.qty -= 1;
    if (item.qty <= 0) internal.inventory.splice(slot, 1);
    client.send("inventory", {
      inventory: internal.inventory,
      equipment: internal.equipment,
      shards: player.shards,
    });
  }

  private handleEquip(
    client: Client,
    player: PlayerState,
    internal: InternalPlayer,
    slot: number
  ) {
    const item = internal.inventory[slot];
    if (!item) return;
    const def = ITEMS[item.itemId];
    if (!def?.slot) return;
    const blocker = equipBlocker(def, player.classId, player.level);
    if (blocker) {
      client.send("notice", { text: `${def.name}: ${blocker}` });
      return;
    }
    const prev = internal.equipment[def.slot];
    const prevEnchant = internal.progress.enchants[def.slot] || 0;
    internal.equipment[def.slot] = item.itemId;
    if (item.enchant) internal.progress.enchants[def.slot] = item.enchant;
    // an empty slot enchanted under the old slot rules hands its level to the first item put in it
    else if (prev || !prevEnchant) delete internal.progress.enchants[def.slot];
    internal.inventory.splice(slot, 1);
    if (prev) this.addItem(internal, prev, 1, prevEnchant);
    this.recalcEquipment(player, internal);
    this.showGear(player, internal.equipment, internal.progress.worn, internal.cosmetics);
    client.send("inventory", {
      inventory: internal.inventory,
      equipment: internal.equipment,
      shards: player.shards,
    });
    client.send("progress", internal.progress);
  }

  private handleUnequip(
    client: Client,
    player: PlayerState,
    internal: InternalPlayer,
    equipSlot: keyof Equipment
  ) {
    const itemId = internal.equipment[equipSlot];
    if (!itemId) return;
    if (internal.inventory.length >= 40) {
      client.send("notice", { text: "Your bag is full" });
      return;
    }
    this.addItem(internal, itemId, 1, internal.progress.enchants[equipSlot] || 0);
    delete internal.equipment[equipSlot];
    delete internal.progress.enchants[equipSlot];
    this.recalcEquipment(player, internal);
    this.showGear(player, internal.equipment, internal.progress.worn, internal.cosmetics);
    client.send("inventory", {
      inventory: internal.inventory,
      equipment: internal.equipment,
      shards: player.shards,
    });
    client.send("progress", internal.progress);
  }

  private recalcEquipment(player: PlayerState, internal: InternalPlayer) {
    const { atk, def, hp } = gearTotalsEnchanted(internal.equipment, internal.progress.enchants);
    internal.atkBonus = atk;
    internal.defBonus = def;
    const stats = statsFor(player.classId as ClassId, player.level);
    const ratio = player.hp / player.maxHp;
    player.maxHp = stats.maxHp + hp;
    player.hp = Math.max(1, Math.round(player.maxHp * ratio));
  }

  private handlePlaceBlock(
    client: Client,
    player: PlayerState,
    internal: InternalPlayer,
    msg: Extract<ClientMessage, { type: "place_block" }>
  ) {
    const { x, y, z, blockId } = msg;
    if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) return;
    if (!this.canBuildAt(client, internal, x, y, z)) return;
    if (!BLOCKS[blockId] || blockId === 0) return;
    if (x < 1 || y < 1 || z < 1 || x >= this.map.size.x - 1 || y >= this.map.size.y - 1 || z >= this.map.size.z - 1)
      return;
    if (dist(player.x, player.y, player.z, x + 0.5, y, z + 0.5) > BUILD_REACH) return;
    let inSomeone = false;
    this.state.players.forEach((p) => {
      const fy = Math.floor(p.y + 0.01);
      if (Math.floor(p.x) === x && Math.floor(p.z) === z && y >= fy && y <= fy + 1) inSomeone = true;
    });
    if (inSomeone) return this.buildNotice(client, internal, "Someone is standing there");

    // Consume from inventory
    const slotIdx = internal.inventory.findIndex((s) => {
      const d = ITEMS[s.itemId];
      return d?.placeBlockId === blockId;
    });
    if (slotIdx < 0) return;
    const slot = internal.inventory[slotIdx];
    slot.qty -= 1;
    if (slot.qty <= 0) internal.inventory.splice(slotIdx, 1);

    const i = y * this.map.size.x * this.map.size.z + z * this.map.size.x + x;
    this.map.voxels[i] = blockId;
    this.broadcast("voxel", { x, y, z, id: blockId });
    if (blockId === STATION_BLOCK_ID) this.placeAssistantNpc();
    client.send("inventory", {
      inventory: internal.inventory,
      equipment: internal.equipment,
      shards: player.shards,
    });
    void this.saveHousing(internal.characterId);
  }

  private handleRemoveBlock(
    client: Client,
    player: PlayerState,
    internal: InternalPlayer,
    msg: Extract<ClientMessage, { type: "remove_block" }>
  ) {
    const { x, y, z } = msg;
    if (y <= 0 || !Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) return;
    if (x < 0 || z < 0 || x >= this.map.size.x || y >= this.map.size.y || z >= this.map.size.z) return;
    if (!this.canBuildAt(client, internal, x, y, z)) return;
    if (dist(player.x, player.y, player.z, x + 0.5, y, z + 0.5) > BUILD_REACH) return;
    const i = y * this.map.size.x * this.map.size.z + z * this.map.size.x + x;
    const prev = this.map.voxels[i];
    if (prev === 0) return;
    this.map.voxels[i] = 0;

    // Return block pack if possible
    const pack = Object.values(ITEMS).find((it) => it.placeBlockId === prev);
    if (pack) this.addItem(internal, pack.id, 1);

    this.broadcast("voxel", { x, y, z, id: 0 });
    if (prev === STATION_BLOCK_ID) this.placeAssistantNpc();
    client.send("inventory", {
      inventory: internal.inventory,
      equipment: internal.equipment,
      shards: player.shards,
    });
    void this.saveHousing(internal.characterId);
  }

  /** Homesteads belong to one character. A guild hall is built by its leader and officers, inside the plot. */
  private canBuildAt(client: Client, internal: InternalPlayer, x: number, y: number, z: number): boolean {
    if (this.mapId === "guild_house") {
      const seat = guildSeat(internal.characterId);
      if (!seat || seat.guildId !== this.housingOwnerId) return false;
      if (seat.role === "member") {
        this.buildNotice(client, internal, "Only the leader and officers can build here");
        return false;
      }
      if (!inGuildPlot(this.guildPlotLevel, x, y, z)) {
        this.buildNotice(client, internal, "Build inside the plot. It grows as the guild levels up.");
        return false;
      }
      return true;
    }
    // visitors cannot edit
    return !this.housingOwnerId || internal.characterId === this.housingOwnerId;
  }

  /** Refusals repeat while a key is held, so say why at most every few seconds. */
  private buildNotice(client: Client, internal: InternalPlayer, text: string) {
    const now = Date.now();
    if (now - (internal.lastBuildNotice ?? 0) < 4000) return;
    internal.lastBuildNotice = now;
    client.send("notice", { text });
  }

  private async saveHousing(characterId: string) {
    if (this.mapId !== "housing" && this.mapId !== "guild_house") return;
    const template = this.housingTemplate ?? getMap("housing");
    const edits: { x: number; y: number; z: number; id: number }[] = [];
    for (let y = 0; y < this.map.size.y; y++) {
      for (let z = 0; z < this.map.size.z; z++) {
        for (let x = 0; x < this.map.size.x; x++) {
          const id = getVoxel(this.map, x, y, z);
          const base = getVoxel(template, x, y, z);
          if (id !== base) edits.push({ x, y, z, id });
        }
      }
    }
    if (this.mapId === "guild_house") {
      // the guild may have been disbanded while someone was still inside
      await prisma.guild.updateMany({ where: { id: this.housingOwnerId ?? "" }, data: { housing: JSON.stringify(edits) } });
      return;
    }
    await prisma.character.update({
      where: { id: characterId },
      data: { housing: JSON.stringify(edits) },
    });
  }

  /** Wear one of your own saved designs, or none. Only the owner's client ever draws it. */
  private async handleDesignWear(client: Client, internal: InternalPlayer, id: string | null) {
    if (id != null) {
      const design = typeof id === "string" ? await prisma.design.findFirst({ where: { id, characterId: internal.characterId } }) : null;
      if (!design) return client.send("notice", { text: "That design isn't yours to wear" });
    }
    if (!this.internals.has(client.sessionId)) return;
    internal.progress.design = id;
    client.send("progress", internal.progress);
    void this.persistPlayer(client.sessionId);
  }

  /* -------------------------------------------------------------- assistant */

  private findStation(): { x: number; y: number; z: number } | null {
    if (this.mapId !== "housing") return null;
    const { x: sx, y: sy, z: sz } = this.map.size;
    for (let i = 0; i < this.map.voxels.length; i++) {
      if (this.map.voxels[i] !== STATION_BLOCK_ID) continue;
      return { x: i % sx, y: Math.floor(i / (sx * sz)), z: Math.floor((i % (sx * sz)) / sx) };
    }
    void sy;
    return null;
  }

  private hasStation(): boolean {
    return this.findStation() !== null;
  }

  /** Put the apprentice beside the forge station, or on the deck when there is no station yet. */
  private placeAssistantNpc() {
    const npc = this.state.npcs.find((n) => n.id === ASSISTANT_NPC_ID);
    if (!npc) return;
    let spot = { x: 18.5, y: 2, z: 9.5 };
    const st = this.findStation();
    if (st) {
      for (const [dx, dz] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) {
        const x = st.x + dx + 0.5;
        const z = st.z + dz + 0.5;
        if (isSolidAt(this.map, x, st.y - 0.5, z) && !isSolidAt(this.map, x, st.y + 0.5, z) && !isSolidAt(this.map, x, st.y + 1.5, z)) {
          spot = { x, y: st.y, z };
          break;
        }
      }
    }
    npc.x = spot.x;
    npc.y = spot.y;
    npc.z = spot.z;
  }

  /** The apprentice lives in the owner's homestead once hired. */
  private ensureAssistantNpc(internal: InternalPlayer) {
    if (this.mapId !== "housing" || internal.characterId !== this.housingOwnerId || !internal.progress.assistant) return;
    if (this.state.npcs.find((n) => n.id === ASSISTANT_NPC_ID)) return;
    const n = new NpcState();
    n.id = ASSISTANT_NPC_ID;
    n.name = ASSISTANT_NAME;
    n.role = "assistant";
    this.state.npcs.push(n);
    this.placeAssistantNpc();
  }

  private handleAssistant(
    client: Client,
    player: PlayerState,
    internal: InternalPlayer,
    msg: Extract<ClientMessage, { type: `assistant_${string}` }>
  ) {
    if (player.dead) return;
    const now = Date.now();
    const a = internal.progress.assistant;
    const say = (text: string) => client.send("notice", { text });
    const sync = () => {
      client.send("progress", internal.progress);
      client.send("inventory", { inventory: internal.inventory, equipment: internal.equipment, shards: player.shards });
      void this.persistPlayer(client.sessionId);
    };

    if (msg.type === "assistant_hire") {
      const npc = this.state.npcs.find((n) => n.id === msg.npcId);
      if (!npc || npc.role !== ASSISTANT_STATION || !this.nearNpc(player, npc.id)) return;
      if (a) return say(assistantActive(a, now) ? "You already have an apprentice" : "Renew the contract from your homestead");
      if (player.shards < ASSISTANT_HIRE_COST) return say("Not enough shards");
      // the first contract comes with a forge station to put in the house
      if (!this.addItem(internal, STATION_ITEM_ID, 1)) return say("Make room in your bag for the forge station first");
      player.shards -= ASSISTANT_HIRE_COST;
      internal.progress.assistant = { hiredUntil: contractEnd(null, now), closeness: 0, talkDay: -1, job: null };
      say(`${ASSISTANT_NAME} will meet you at your homestead. Place the forge station there.`);
      return sync();
    }

    if (!a) return say("You haven't hired an apprentice");

    if (msg.type === "assistant_renew") {
      if (a.hiredUntil - now > 2 * 30 * 86_400_000) return say("The contract is already paid well ahead");
      if (player.shards < ASSISTANT_UPKEEP) return say("Not enough shards");
      player.shards -= ASSISTANT_UPKEEP;
      a.hiredUntil = contractEnd(a, now);
      say("Contract extended by 30 days");
      return sync();
    }

    if (msg.type === "assistant_cancel") {
      const job = a.job;
      const recipe = job && RECIPES[job.recipeId];
      if (!job || !recipe) return;
      if (now >= job.finishAt) return this.deliverAssistantJob(client.sessionId, internal, now);
      // materials come back in full; check there is room for all of them before returning any
      const newStacks = recipe.inputs.filter((i) => !internal.inventory.some((s) => s.itemId === i.itemId)).length;
      if (internal.inventory.length + newStacks > 40) return say("Make room in your bag to take the materials back");
      for (const i of recipe.inputs) this.addItem(internal, i.itemId, i.qty * job.qty);
      a.job = null;
      say("Order cancelled. The materials are back in your bag.");
      return sync();
    }

    // talking and ordering happen face to face, at home
    if (this.mapId !== "housing" || internal.characterId !== this.housingOwnerId || !this.nearNpc(player, ASSISTANT_NPC_ID))
      return say("Talk to your apprentice at your homestead");

    if (msg.type === "assistant_talk") {
      if (!assistantActive(a, now)) return say("The contract has run out. Renew it first.");
      if (!canTalkToday(a, now)) return say("You've already caught up today");
      a.talkDay = utcDay(now);
      a.closeness += 1;
      say("You swap forge stories for a while. Closeness +1");
      return sync();
    }

    if (msg.type === "assistant_job") {
      const recipe = RECIPES[msg.recipeId];
      const qty = Math.floor(Number(msg.qty));
      const blocker = assistantJobBlocker(a, now, this.hasStation(), recipe, qty, internal.inventory, internal.progress.professions.smithing ?? 0);
      if (blocker) return say(blocker);
      for (const i of recipe.inputs) this.takeItems(internal, i.itemId, i.qty * qty);
      a.job = { recipeId: recipe.id, qty, startedAt: now, finishAt: now + qty * assistantItemMs(a.closeness) };
      return sync();
    }
  }

  /** Hand a finished order to its owner, wherever they are. Leaves it waiting if the bag has no room. */
  private deliverAssistantJob(sessionId: string, internal: InternalPlayer, now: number) {
    const client = this.clients.find((c) => c.sessionId === sessionId);
    const player = this.state.players.get(sessionId);
    const a = internal.progress.assistant;
    const job = a?.job;
    if (!client || !player || !a || !job || now < job.finishAt) return;
    const recipe = RECIPES[job.recipeId];
    if (!recipe) {
      a.job = null;
      return;
    }
    const def = ITEMS[recipe.output.itemId];
    const hasStack = def?.stackable && internal.inventory.some((s) => s.itemId === recipe.output.itemId);
    const slotsNeeded = def?.stackable ? (hasStack ? 0 : 1) : job.qty * recipe.output.qty;
    if (internal.inventory.length + slotsNeeded > 40) {
      if (now - (internal.bagFullAt ?? 0) > 30_000) {
        internal.bagFullAt = now;
        client.send("notice", { text: "Your apprentice has finished an order, but your bag is full" });
      }
      return;
    }
    let made = 0;
    const bonus = assistantBonusChance(a.closeness);
    for (let i = 0; i < job.qty; i++) made += recipe.output.qty * (Math.random() < bonus ? 2 : 1);
    if (def?.stackable) this.addItem(internal, recipe.output.itemId, made);
    else for (let i = 0; i < made; i++) this.addItem(internal, recipe.output.itemId, 1);
    a.job = null;
    this.grantProfessionXp(client, internal, "smithing", Math.round(recipe.xp * job.qty * ASSISTANT_XP_SHARE));
    client.send("loot", { itemId: recipe.output.itemId, qty: made });
    client.send("notice", { text: `Your apprentice finished ${made} × ${def?.name ?? recipe.output.itemId}` });
    client.send("progress", internal.progress);
    client.send("inventory", { inventory: internal.inventory, equipment: internal.equipment, shards: player.shards });
    void this.persistPlayer(sessionId);
  }

  /* ---------------------------------------------------------------- racing */

  /** This room is a race: find the field the queue sent, and set the track up for it. */
  private openRace(trackId: RaceMapId, raceId: string | undefined) {
    const entry = pendingRace(raceId, trackId);
    if (!entry) throw new Error("That race has already left");
    this.raceEntry = entry;
    this.setMetadata({ mapId: this.mapId, raceId });
    this.maxClients = entry.entrants.length;
    this.positions.seeAll = true;
    const layout = trackLayout(trackId);
    const road = new Set(raceRoadBlocks(trackId));
    const floor = layout.groundY - 1;
    const send = (sid: string, type: string, msg: unknown) => this.clients.find((c) => c.sessionId === sid)?.send(type, msg);
    this.race = new RaceDirector(
      {
        addBot: (id, bot, x, z, yaw) => {
          const p = new PlayerState();
          p.nid = this.freeNids.pop() ?? this.nextNid++;
          p.id = id;
          p.name = bot.name;
          p.classId = bot.classId;
          p.level = 1;
          [p.skin, p.hair, p.hairColor, p.outfit] = bot.look;
          p.x = x;
          p.y = layout.groundY + 0.01;
          p.z = z;
          p.yaw = yaw;
          p.mount = RACE_KART;
          p.honor = "NPC Racer";
          this.state.players.set(id, p);
        },
        moveBot: (id, x, z, yaw, moving) => {
          const p = this.state.players.get(id);
          if (!p) return;
          p.x = x;
          p.z = z;
          p.yaw = yaw;
          p.anim = moving ? 1 : 0;
        },
        send,
        place: (sid, x, z, yaw) => {
          const p = this.state.players.get(sid);
          if (!p) return;
          p.x = x;
          p.z = z;
          p.yaw = yaw;
          send(sid, "race_place", { x, y: layout.groundY, z, yaw });
        },
        onRoad: (x, z) => road.has(getVoxel(this.map, Math.floor(x), floor, Math.floor(z))),
        pay: (sid, result) => this.payRace(sid, result),
        sendHome: (sid) => this.sendRacerHome(sid),
        lock: () => void this.lock(),
      },
      layout,
      entry.entrants.length,
      Date.now(),
    );
  }

  /** Driving on a track: the race decides how far the kart may have come, the map what is in its way. */
  private handleRaceMove(player: PlayerState, internal: InternalPlayer, msg: Extract<ClientMessage, { type: "move" }>) {
    const race = this.race;
    if (!race || msg.seq < internal.seq || !Number.isFinite(msg.x) || !Number.isFinite(msg.z)) return;
    internal.seq = msg.seq;
    const before = { x: player.x, z: player.z };
    const to = race.move(player.id, msg.x, msg.z, msg.yaw, Date.now());
    let nx = Math.max(0.5, Math.min(this.map.size.x - 0.5, to.x));
    let nz = Math.max(0.5, Math.min(this.map.size.z - 0.5, to.z));
    // a kart cannot be inside a block, nor over water or a drop
    const y = race.layout.groundY;
    if (isSolidAt(this.map, nx, y + 0.5, nz) || !isSolidAt(this.map, nx, y - 0.5, nz)) {
      nx = before.x;
      nz = before.z;
    }
    if (nx !== to.x || nz !== to.z) race.correct(player.id, nx, nz);
    player.x = nx;
    player.z = nz;
    player.y = y + 0.05;
    player.yaw = msg.yaw;
    internal.lastMoveAt = Date.now();
    player.anim = Math.hypot(nx - before.x, nz - before.z) > 0.02 ? 1 : 0;
  }

  private handleRaceJoin(client: Client, player: PlayerState, internal: InternalPlayer, trackId: string) {
    if (TRACK_OF_HOME[this.mapId as RaceHome] !== trackId || !isRaceMap(trackId)) return;
    const marshal = this.state.npcs.find((n) => n.role === RACE_NPC_ROLE);
    if (!marshal || dist(player.x, player.y, player.z, marshal.x, marshal.y, marshal.z) > 8) {
      client.send("notice", { text: "Sign up with the Rally Marshal." });
      return;
    }
    if (player.dead) return;
    const sid = client.sessionId;
    const refusal = raceJoin(trackId, {
      characterId: internal.characterId,
      name: player.name,
      upgrades: internal.progress.racing.upgrades,
      channel: this.channel,
      ready: false,
      // the save goes first, so the race room reads the kart as it is now
      send: (type, msg) => {
        const c = this.clients.find((x) => x.sessionId === sid);
        if (!c) return;
        if (type === "transfer") void this.persistPlayer(sid).then(() => c.send(type, msg));
        else c.send(type, msg);
      },
    });
    if (refusal) client.send("notice", { text: refusal });
  }

  private async sendRaceInfo(client: Client, internal: InternalPlayer, trackId?: string) {
    const board = await raceBoard(internal.characterId).catch((err) => {
      console.error("race board failed", err);
      return null;
    });
    client.send("race_info", { board, queue: trackId && isRaceMap(trackId) ? raceQueueInfo(trackId, internal.characterId) : null });
  }

  private handleRaceUpgrade(client: Client, player: PlayerState, internal: InternalPlayer, stat: string) {
    const racing = internal.progress.racing;
    const blocker = kartUpgradeBlocker(racing.upgrades, stat, player.shards);
    if (blocker) {
      client.send("notice", { text: blocker });
      return;
    }
    const cost = kartUpgradeCost(racing.upgrades, stat as KartStatId);
    if (cost === null) return;
    player.shards -= cost;
    racing.upgrades[stat as KartStatId] += 1;
    client.send("progress", internal.progress);
    this.sendBag(client, player, internal);
    void this.persistPlayer(client.sessionId);
  }

  private handleRaceRedeem(client: Client, internal: InternalPlayer) {
    const blocker = roadsterBlocker(internal.progress.racing, internal.progress.mounts);
    if (blocker) {
      client.send("notice", { text: blocker });
      return;
    }
    internal.progress.mounts.push(RACE_MOUNT);
    internal.progress.favMount = RACE_MOUNT;
    client.send("progress", internal.progress);
    client.send("notice", { text: `The ${MOUNTS[RACE_MOUNT].name} is yours! Press V to drive it.` });
    void this.persistPlayer(client.sessionId);
  }

  private handleMountPick(client: Client, player: PlayerState, internal: InternalPlayer, mountId: string | null) {
    if (mountId !== null && (typeof mountId !== "string" || !internal.progress.mounts.includes(mountId))) return;
    internal.progress.favMount = mountId;
    if (player.mount) player.mount = "";
    client.send("progress", internal.progress);
    void this.persistPlayer(client.sessionId);
  }

  /** The flag has fallen: pay one racer, count the race, and put their career on the leaderboard in the same write. */
  private async payRace(sid: string, result: { place: number; finishMs: number | null; lapsDone: number; humans: number }) {
    const internal = this.internals.get(sid);
    const player = this.state.players.get(sid);
    const client = this.clients.find((c) => c.sessionId === sid);
    const race = this.race;
    if (!internal || !player || !race) return null;
    const racing = internal.progress.racing;
    const day = utcDay(Date.now());
    if (racing.day !== day) {
      racing.day = day;
      racing.today = 0;
    }
    const finished = result.finishMs !== null;
    const reward = raceReward({ place: result.place, finished, lapsDone: result.lapsDone, humans: result.humans, racesToday: racing.today });
    const trackId = race.layout.id;
    let best = false;
    if (finished) {
      racing.races += 1;
      racing.today += 1;
      if (!racing.best[trackId] || result.finishMs! < racing.best[trackId]) {
        racing.best[trackId] = result.finishMs!;
        best = true;
      }
    }
    racing.points += reward.points;
    if (reward.win) racing.wins += 1;
    player.shards += reward.shards;
    let saved = true;
    try {
      await this.persistWith(sid, [standingWrite(internal.characterId, player.name, racing)]);
    } catch (err) {
      // the character keeps what it won and the background saver writes it; the board catches up next race
      console.error("race save failed", internal.characterId, err);
      saved = false;
    }
    const record = finished && saved ? await offerTrackRecord(trackId, result.finishMs!, internal.characterId, player.name).catch(() => false) : false;
    if (finished) this.bumpStats(sid, reward.win ? ["race", "race_win"] : ["race"]);
    if (client && this.internals.has(sid)) {
      client.send("progress", internal.progress);
      this.sendBag(client, player, internal);
    }
    return { points: reward.points, shards: reward.shards, wins: racing.wins, totalPoints: racing.points, best, record };
  }

  /** Back to the hub the racer queued in, on the channel they left. */
  private sendRacerHome(sid: string) {
    const client = this.clients.find((c) => c.sessionId === sid);
    const internal = this.internals.get(sid);
    const race = this.race;
    if (!client || !internal || !race) return;
    const home = race.layout.home;
    const entry = this.raceEntry?.entrants.find((e) => e.characterId === internal.characterId);
    void this.persistPlayer(sid).then(() => client.send("transfer", { mapId: home, channel: clampChannel(home, entry?.channel ?? 1) }));
  }

  private handlePortal(client: Client, player: PlayerState, portalId: string) {
    const portal = this.map.portals.find((p) => p.id === portalId);
    if (!portal) return;
    if (dist(player.x, player.y, player.z, portal.position.x, portal.position.y, portal.position.z) > portal.radius + 1.5)
      return;
    // the Guild Hall's door leads to your own guild's hall: the guild code knows which, and who may enter
    if (portal.to === "guild_house") return this.handleMessage(client, { type: "guild_house" });
    const internal = this.internals.get(client.sessionId);
    if (internal) {
      const score = gearScore(internal.equipment, internal.progress.enchants);
      const gate = RAID_TEST_SIZE > 0 && isRaidMap(portal.to) ? null : gearGateStatus(portal.to, score);
      if (gate?.hard) {
        client.send("notice", { text: `${MAP_LABELS[portal.to]} needs gear score ${gate.score}. Yours is ${score}.` });
        return;
      }
      // a soft door warns once; walking in again within a short while is the player's answer
      if (gate && !(internal.gateWarned?.portalId === portalId && Date.now() - internal.gateWarned.at < 15_000)) {
        internal.gateWarned = { portalId, at: Date.now() };
        client.send("notice", { text: `${MAP_LABELS[portal.to]} recommends gear score ${gate.score}. Yours is ${score}. Enter again to go in anyway.` });
        return;
      }
    }
    const go = () =>
      client.send("transfer", {
        mapId: portal.to,
        // walking between the channelled maps keeps you on your channel
        channel: this.channel === undefined ? undefined : clampChannel(portal.to, this.channel),
        spawn: portal.spawnOnArrival,
        housingOwnerId: portal.to === "housing" ? this.internals.get(client.sessionId)?.characterId : undefined,
      });
    if (internal && isRaidMap(portal.to)) {
      void raidLockedOut(internal.characterId).then((locked) => {
        if (locked) client.send("notice", { text: "You have already cleared the Glass Cathedral this week. It opens again on Monday." });
        else go();
      });
      return;
    }
    go();
  }

  private homeInfo(characterId: string): HomeInfo {
    return { ownerId: this.housingOwnerId ?? "", ownerName: this.home?.ownerName ?? "", door: this.home?.door ?? "friends", mine: characterId === this.housingOwnerId };
  }

  /** Send someone in this home back to town, saved first. */
  private sendHome(client: Client, text: string) {
    client.send("notice", { text });
    void this.persistPlayer(client.sessionId).then(() => client.send("transfer", { mapId: TOWN_MAP, atSpawn: true }));
  }

  /** Go to someone's home: an invite, a party member's, or an open one by name. */
  private async handleHomeVisit(client: Client, player: PlayerState, internal: InternalPlayer, msg: { ownerId?: string; name?: string }) {
    const say = (text: string) => client.send("notice", { text });
    const now = Date.now();
    if (player.dead) return say("You can't travel while you are down.");
    if (now - (internal.hurtAt ?? 0) < PARTY_GOTO_COMBAT_MS) return say("You can't travel in the middle of a fight.");
    const wait = HOME_VISIT_COOLDOWN_MS - (now - (internal.homeVisitAt ?? 0));
    if (wait > 0) return say(`You can visit again in ${Math.ceil(wait / 1000)}s.`);
    // looking a name up is cheap, but not free: one question a second
    if (now - (internal.homeAskAt ?? 0) < 1000) return;
    internal.homeAskAt = now;
    const owner = msg.ownerId ? await homeOwner(String(msg.ownerId)) : await homeOwnerByName(String(msg.name ?? ""));
    if (!owner) return say("There's no one by that name.");
    if (this.mapId === "housing" && this.housingOwnerId === owner.id) return say(owner.id === internal.characterId ? "You're already home." : `You're already at ${owner.name}'s home.`);
    const refusal = await visitRefusal(owner.id, internal.characterId);
    if (refusal) return say(refusal);
    if (!this.internals.has(client.sessionId)) return;
    internal.homeVisitAt = Date.now();
    await this.persistPlayer(client.sessionId);
    client.send("transfer", { mapId: "housing", housingOwnerId: owner.id, atSpawn: true });
  }

  /** The owner changed who may come in: tell everyone here, and walk out anyone no longer welcome. */
  private async handleHomeDoor(internal: InternalPlayer, door: unknown) {
    if (this.mapId !== "housing" || !this.home || internal.characterId !== this.housingOwnerId) return;
    if (!isHomeDoor(door)) return;
    await setDoor(internal.characterId, door);
    this.home.door = door;
    for (const c of this.clients) {
      const them = this.internals.get(c.sessionId);
      if (them) c.send("home_info", this.homeInfo(them.characterId));
    }
    for (const c of [...this.clients]) {
      const them = this.internals.get(c.sessionId);
      if (!them || them.characterId === this.housingOwnerId) continue;
      if (await visitRefusal(this.housingOwnerId!, them.characterId)) this.sendHome(c, `${this.home.ownerName} closed their home to visitors.`);
    }
  }

  /** The owner asked a visitor to leave. Their invite goes with them. */
  private handleHomeKick(client: Client, internal: InternalPlayer, name: string) {
    if (this.mapId !== "housing" || !this.home || internal.characterId !== this.housingOwnerId) return;
    const want = name.trim().toLowerCase();
    for (const c of this.clients) {
      const them = this.internals.get(c.sessionId);
      const p = this.state.players.get(c.sessionId);
      if (!them || !p || them.characterId === this.housingOwnerId || p.name.toLowerCase() !== want) continue;
      revokePass(this.housingOwnerId, them.characterId);
      this.sendHome(c, `${this.home.ownerName} asked you to leave their home.`);
      client.send("notice", { text: `${p.name} was sent back to town.` });
      return;
    }
    client.send("notice", { text: `${name} isn't here.` });
  }

  /** Travel to a party member's map (and channel). Not into a home or the raid, not mid-fight, and not past a hard gear gate. */
  private handlePartyGoto(client: Client, player: PlayerState, internal: InternalPlayer, memberId: string) {
    const say = (text: string) => client.send("notice", { text });
    const there = partyMemberPresence(internal.characterId, memberId);
    if (!there) return say("They aren't online, or aren't in your party.");
    if (player.dead) return say("You can't travel while you are down.");
    const now = Date.now();
    if (now - (internal.hurtAt ?? 0) < PARTY_GOTO_COMBAT_MS) return say("You can't travel in the middle of a fight.");
    const wait = PARTY_GOTO_COOLDOWN_MS - (now - (internal.gotoAt ?? 0));
    if (wait > 0) return say(`You can travel to your party again in ${Math.ceil(wait / 1000)}s.`);
    if (!there.reachable) return say(`${there.player.name} is somewhere you can't follow right now.`);
    if (there.mapId === this.mapId && there.channel === this.channel) return say(`${there.player.name} is already here.`);
    const target = there.mapId as MapId;
    const gate = gearGateStatus(target, gearScore(internal.equipment, internal.progress.enchants));
    if (gate?.hard) return say(`${MAP_LABELS[target]} needs gear score ${gate.score}.`);
    internal.gotoAt = now;
    void this.persistPlayer(client.sessionId).then(() =>
      client.send("transfer", { mapId: target, channel: clampChannel(target, there.channel ?? this.channel ?? 1), atSpawn: true })
    );
  }

  /** A channel switch is a transfer to another copy of this map. The save goes first so the new room finds you where you stand. */
  private async handleChannel(client: Client, player: PlayerState, raw: number) {
    const channel = clampChannel(this.mapId, raw);
    if (this.channel === undefined || channel === undefined) return;
    if (channel === this.channel) return;
    if (player.dead) {
      client.send("notice", { text: "You can't change channel while you are down." });
      return;
    }
    await this.persistPlayer(client.sessionId);
    client.send("transfer", { mapId: this.mapId, channel });
  }

  /* ------------------------------------------------------------ core shards */

  private handleCoreBuy(client: Client, player: PlayerState, internal: InternalPlayer, npcId: string, coreId: string) {
    const npc = this.map.npcs.find((n) => n.id === npcId);
    if (!npc || npc.role !== "cores" || !this.nearNpc(player, npcId)) return;
    const blocker = coreBuyBlocker(internal.progress.cores, internal.progress.sigils, String(coreId));
    if (blocker) {
      client.send("notice", { text: blocker });
      return;
    }
    internal.progress.sigils -= CORES[coreId].cost;
    internal.progress.cores.owned.push(coreId);
    // a new core goes straight into a free slot if there is one
    const free = internal.progress.cores.slots.indexOf(null);
    if (free >= 0) internal.progress.cores.slots[free] = coreId;
    client.send("progress", internal.progress);
    client.send("notice", { text: `${CORES[coreId].name} is yours` });
    void this.persistPlayer(client.sessionId);
  }

  /** Cores can be moved anywhere, but not in the middle of a raid fight. */
  private handleCoreEquip(client: Client, internal: InternalPlayer, rawSlot: number, coreId: string | null) {
    const slot = Math.floor(Number(rawSlot));
    const cores = internal.progress.cores;
    if (!(slot >= 0 && slot < cores.slots.length)) return;
    if (this.raid && !this.raid.canRespawn()) {
      client.send("notice", { text: "Not while the Seraph is up" });
      return;
    }
    if (coreId != null) {
      if (!cores.owned.includes(coreId)) return;
      const at = cores.slots.indexOf(coreId);
      if (at >= 0) cores.slots[at] = cores.slots[slot]; // already worn: swap the two slots
    }
    cores.slots[slot] = coreId ?? null;
    client.send("progress", internal.progress);
    void this.persistPlayer(client.sessionId);
  }

  private respawnPlayer(player: PlayerState, internal: InternalPlayer) {
    player.dead = false;
    player.hp = player.maxHp;
    player.sp = MAX_SP;
    player.ep = MAX_EP;
    player.x = this.map.spawn.x;
    player.z = this.map.spawn.z;
    // stand on whatever ground is actually there, never inside it
    let sy = Math.floor(this.map.spawn.y);
    while (sy < this.map.size.y - 2 && isSolidAt(this.map, player.x, sy, player.z)) sy++;
    while (sy > 0 && !isSolidAt(this.map, player.x, sy - 0.5, player.z)) sy--;
    player.y = sy + 0.01;
    player.anim = 0;
    void internal;
  }

  /** Pay out banked regen in whole points. */
  private flushRegen(player: PlayerState, internal: InternalPlayer) {
    const bank = internal.regen;
    const pay = (key: "hp" | "sp" | "ep", max: number) => {
      const whole = Math.floor(bank[key]);
      if (whole < 1) return;
      bank[key] -= whole;
      player[key] = Math.min(max, player[key] + whole);
    };
    pay("hp", player.maxHp);
    pay("sp", MAX_SP);
    pay("ep", MAX_EP);
  }

  /** Send to the clients whose players are near (x, z). Fight effects are no use to anyone further off. */
  private broadcastNear(x: number, z: number, type: string, msg: unknown) {
    for (const client of this.clients) {
      const p = this.state.players.get(client.sessionId);
      if (p && inEarshot(p, x, z)) client.send(type, msg);
    }
  }

  private tick() {
    this.state.tick++;
    const now = Date.now();
    const dt = TICK_MS / 1000;

    // Player regen
    this.state.players.forEach((player, sid) => {
      const internal = this.internals.get(sid);
      if (!internal || player.dead) return;
      // Regen is banked here and paid out in whole points a few times a second (flushRegen),
      // so a room of idle players does not change every tick.
      const cores = coreTotals(internal.progress.cores);
      const bank = internal.regen;
      bank.sp = player.sp < MAX_SP ? bank.sp + SP_REGEN_PER_SEC * cores.spRegenMul * dt : 0;
      bank.ep = player.ep < MAX_EP && now - internal.lastEpUse >= EP_REGEN_DELAY_MS ? bank.ep + EP_REGEN_PER_SEC * dt : player.ep < MAX_EP ? bank.ep : 0;
      bank.hp = player.hp < player.maxHp ? bank.hp + HP_REGEN_PER_SEC * (this.map.safeZone ? 2 : 1) * cores.hpRegenMul * dt : 0;
      if ((this.state.tick + player.nid) % REGEN_FLUSH_TICKS === 0) this.flushRegen(player, internal);
      if (player.anim === 2 && this.state.tick % 10 === 0) player.anim = 0;
      // moves only arrive while something changes, so a walker who stops is stood still here
      if (player.anim === 1 && now - internal.lastMoveAt > 200) player.anim = internal.performing ? 5 : internal.fishing ? ANIM_FISHING : 0;
      if (internal.gathering || internal.crafting) this.tickWork(sid, player, internal, now);
      if (internal.fishing) this.tickFishing(sid, player, internal, now);
      if (internal.progress.assistant?.job && now >= internal.progress.assistant.job.finishAt && this.state.tick % 20 === 0)
        this.deliverAssistantJob(sid, internal, now);
      if (internal.performing) {
        if (Math.hypot(player.x - internal.performing.x, player.z - internal.performing.z) > 0.6) this.stopPerformance(sid, internal, false);
        else if (now >= internal.performing.endsAt) this.stopPerformance(sid, internal, true);
      }
    });

    // Spent veins come back
    for (const [id, at] of this.nodeRespawn) {
      if (now < at) continue;
      this.nodeRespawn.delete(id);
      const node = this.state.nodes.get(id);
      if (node) node.ready = true;
    }

    this.raid?.tick(now);
    this.race?.tick(now, dt);
    this.positions.tick(this.state.tick, this.state.players, this.state.mobs, this.state.drops, this.clients);

    // Mob AI. Living players go into a coarse grid once, so a mob looks only at the cells around it.
    const grid = new Map<number, { sid: string; x: number; y: number; z: number }[]>();
    this.state.players.forEach((p, sid) => {
      if (p.dead) return;
      const key = Math.floor(p.x / GRID_CELL) * 4096 + Math.floor(p.z / GRID_CELL);
      const cell = grid.get(key);
      if (cell) cell.push({ sid, x: p.x, y: p.y, z: p.z });
      else grid.set(key, [{ sid, x: p.x, y: p.y, z: p.z }]);
    });
    const eachNear = (x: number, z: number, r: number, cb: (p: { sid: string; x: number; y: number; z: number }) => void) => {
      for (let cx = Math.floor((x - r) / GRID_CELL); cx <= Math.floor((x + r) / GRID_CELL); cx++)
        for (let cz = Math.floor((z - r) / GRID_CELL); cz <= Math.floor((z + r) / GRID_CELL); cz++) grid.get(cx * 4096 + cz)?.forEach(cb);
    };

    this.state.mobs.forEach((mob, mobId) => {
      const mi = this.mobInternals.get(mobId);
      if (!mi) return;

      if (!mob.alive) {
        if (mi.respawnMs < 900000 && now - mi.deadAt >= mi.respawnMs) {
          mob.alive = true;
          mob.hp = mob.maxHp;
          mob.x = mi.home.x;
          mob.y = mi.home.y;
          mob.z = mi.home.z;
          mob.telegraph = 0;
        }
        return;
      }

      // a dungeon boss keeps its own clock even while asleep: left alone, it heals and starts over
      if (mob.isBoss && !this.raid && this.bossPhases(mob, mobId, mi, eachNear, now)) return;

      // With nobody in sight the mob sleeps: no wandering, no chasing, nothing to send. Checked twice a second.
      if (mi.awake === undefined || (this.state.tick + mob.nid) % 10 === 0) {
        let someone = false;
        eachNear(mob.x, mob.z, INTEREST_LEAVE, (p) => {
          if (!someone && Math.hypot(p.x - mob.x, p.z - mob.z) <= INTEREST_LEAVE) someone = true;
        });
        mi.awake = someone;
      }
      if (!mi.awake) return;

      // Find nearest player within reach
      const aggro = mob.isBoss ? 18 : mi.summoned ? 40 : 10;
      let nearestSid: string | null = null;
      let nearestD = 999;
      let nearestX = 0;
      let nearestY = 0;
      let nearestZ = 0;
      eachNear(mob.x, mob.z, aggro, (p) => {
        const d = dist(mob.x, mob.y, mob.z, p.x, p.y, p.z);
        if (d < nearestD) {
          nearestD = d;
          nearestSid = p.sid;
          nearestX = p.x;
          nearestY = p.y;
          nearestZ = p.z;
        }
      });

      const staggered = (mi.staggerUntil ?? 0) > now;
      if (nearestSid && nearestD < aggro) {
        mi.targetId = nearestSid;
        this.checkContact(mob, mi, mobId, eachNear, now);
        // Move toward
        // the Seraph plants its feet while it winds up
        if (nearestD > 1.6 && !staggered && !(this.raid && mob.telegraph)) {
          const dx = nearestX - mob.x;
          const dz = nearestZ - mob.z;
          const len = Math.sqrt(dx * dx + dz * dz) || 1;
          const speed = mob.isBoss ? (mi.enraged ? 3.8 : 3.2) : 2.6;
          this.moveMob(mob, (dx / len) * speed * dt, (dz / len) * speed * dt, mi.radius);
        }

        // Boss telegraphs. The raid boss is scripted by the raid, not by this roll.
        if (mob.isBoss && !this.raid && now > mob.telegraphUntil) {
          if (mi.attackCd <= 0) {
            mob.telegraph = 1 + Math.floor(Math.random() * 3);
            mob.telegraphUntil = now + 1400;
            mi.telegraphSkill = mob.telegraph;
            mi.attackCd = mi.enraged ? 1.5 : 2.5;
            this.broadcast("telegraph", {
              mobId,
              kind: mob.telegraph,
              x: nearestX,
              y: nearestY,
              z: nearestZ,
              until: mob.telegraphUntil,
            });
          }
        }

        if (mob.isBoss && !this.raid && mi.telegraphSkill && now >= mob.telegraphUntil - 50 && mob.telegraph > 0) {
          // Resolve telegraph damage
          const kind = mi.telegraphSkill;
          this.state.players.forEach((p, sid) => {
            if (p.dead) return;
            let hit = false;
            if (kind === 1) hit = dist(mob.x, mob.y, mob.z, p.x, p.y, p.z) < 4;
            if (kind === 2) {
              const d = dist(mob.x, mob.y, mob.z, p.x, p.y, p.z);
              hit = d > 3 && d < 7;
            }
            if (kind === 3) hit = dist(mob.x, mob.y, mob.z, p.x, p.y, p.z) < 12 && Math.abs(p.z - mob.z) < 1.5;
            if (hit && this.lineOfSight(mob.x, mob.y, mob.z, p.x, p.y, p.z)) this.damagePlayer(sid, mi.atk * 1.8, mobId);
          });
          mob.telegraph = 0;
          mi.telegraphSkill = 0;
        }

        // Basic attack, never through a wall
        const canReach = nearestD < 2.2 && this.lineOfSight(mob.x, mob.y, mob.z, nearestX, nearestY, nearestZ);
        if (!canReach || staggered) {
          // out of reach or blocked: keep the swing ready
        } else if (!mob.isBoss && nearestD < 1.8 && mi.attackCd <= 0) {
          this.damagePlayer(nearestSid, mi.atk, mobId);
          mi.attackCd = 1.4;
        } else if (mob.isBoss && this.raid) {
          // the Seraph never swings: with no healers, every point of its damage has to be one a player could have dodged
        } else if (mob.isBoss && nearestD < 2.2 && mi.attackCd <= 0 && !mob.telegraph) {
          this.damagePlayer(nearestSid, mi.atk, mobId);
          mi.attackCd = mi.enraged ? 1.2 : 1.6;
        }
      } else {
        // Wander
        mi.aiTimer -= dt;
        if (mi.aiTimer <= 0) {
          mi.aiTimer = 2 + Math.random() * 3;
          const ang = Math.random() * Math.PI * 2;
          const tx = mi.home.x + Math.cos(ang) * mi.wander * Math.random();
          const tz = mi.home.z + Math.sin(ang) * mi.wander * Math.random();
          this.moveMob(mob, (tx - mob.x) * 0.15, (tz - mob.z) * 0.15, mi.radius);
        }
      }

      mi.attackCd = Math.max(0, mi.attackCd - dt);
    });
  }

  /**
   * Bumping into a hostile mob hurts: a share of its attack, more from elites and bosses, then a
   * shove away from it and a moment in which no other bump can land. Towns never hurt, and the
   * raid boss never does (every point of its damage is one a player could have dodged).
   */
  private checkContact(
    mob: MobState,
    mi: InternalMob,
    mobId: string,
    eachNear: (x: number, z: number, r: number, cb: (p: { sid: string; x: number; y: number; z: number }) => void) => void,
    now: number,
  ) {
    if (this.map.safeZone || (mob.isBoss && this.raid)) return;
    const reach = mi.radius + PLAYER_BODY_RADIUS + CONTACT_REACH;
    eachNear(mob.x, mob.z, reach, (p) => {
      if (Math.abs(p.y - mob.y) > BODY_BLOCK_HEIGHT) return;
      const dx = p.x - mob.x;
      const dz = p.z - mob.z;
      const d = Math.hypot(dx, dz);
      if (d > reach) return;
      const player = this.state.players.get(p.sid);
      const internal = this.internals.get(p.sid);
      if (!player || !internal || player.dead || (internal.contactUntil ?? 0) > now) return;
      internal.contactUntil = now + CONTACT_INVULN_MS;
      internal.knockUntil = now + KNOCKBACK_MS + 400;
      const mul = CONTACT_DAMAGE_MUL * (mob.isElite ? CONTACT_ELITE_MUL : 1) * (mob.isBoss ? CONTACT_BOSS_MUL : 1);
      this.damagePlayer(p.sid, mi.atk * mul, mobId);
      // the swing is spent on the bump: no second hit straight after
      mi.attackCd = Math.max(mi.attackCd, 0.8);
      const len = d || 1;
      const kx = d ? dx / len : Math.sin(player.yaw + Math.PI);
      const kz = d ? dz / len : Math.cos(player.yaw + Math.PI);
      this.clients
        .find((c) => c.sessionId === p.sid)
        ?.send("knockback", { x: kx * KNOCKBACK_DISTANCE * (mob.isBoss || mob.isElite ? 1.3 : 1), z: kz * KNOCKBACK_DISTANCE * (mob.isBoss || mob.isElite ? 1.3 : 1), ms: KNOCKBACK_MS, mobId });
    });
  }

  private damagePlayer(sessionId: string, amount: number, sourceId: string) {
    const player = this.state.players.get(sessionId);
    const internal = this.internals.get(sessionId);
    if (!player || !internal || player.dead) return;
    const source = this.state.mobs.get(sourceId);
    let dmg = amount * (source ? levelThreatMul(source.level - player.level) : 1);
    if (Date.now() < internal.guardUntil) dmg *= 1 - (internal.guardBlock ?? 0.55);
    dmg *= 1 - buffTotals(internal.progress.buffs, Date.now()).guardPct;
    dmg *= 1 - coreTotals(internal.progress.cores).takenPct;
    this.stopWork(this.clients.find((c) => c.sessionId === sessionId), internal, "Interrupted: you took a hit");
    internal.hurtAt = Date.now();
    dmg = Math.max(1, Math.round(dmg * (100 / (100 + internal.defBonus * 5))));
    player.hp = Math.max(0, player.hp - dmg);
    player.anim = 3;
    player.mount = ""; // a hit knocks the rider off
    this.broadcastNear(player.x, player.z, "combat", {
      events: [{ sourceId, targetId: sessionId, damage: dmg, crit: false, skillId: "melee" }],
      casterId: sourceId,
      skillId: "melee",
    });
    this.raid?.noteTaken(sessionId, dmg, player.hp <= 0);
    if (player.hp <= 0) {
      player.dead = true;
      player.anim = 4;
      this.broadcast("player_death", { sessionId, name: player.name });
    }
  }

  /** Everything about a character worth a write, apart from where they are standing. */
  private saveKey(player: PlayerState, internal: InternalPlayer): string {
    return [
      player.level,
      Math.floor(player.xp),
      Math.floor(player.shards),
      JSON.stringify(internal.inventory),
      JSON.stringify(internal.equipment),
      JSON.stringify(internal.quests),
      JSON.stringify(internal.progress),
    ].join("|");
  }

  /**
   * Write a character back. Saves for one character run one after another, so an older copy can
   * never land on top of a newer one. A failed write is logged and tried again by the background saver.
   */
  private persistPlayer(sessionId: string): Promise<void> {
    return this.persistWith(sessionId, []).then(
      () => undefined,
      (err) => console.error("save failed", this.internals.get(sessionId)?.characterId, err),
    );
  }

  /**
   * Save the character in one transaction with other writes: a spend that pays into something
   * outside the room (guild funds, a raid lockout) either lands with the character or not at all.
   * Rejects if any of it fails; the caller puts back what it took. Returns the other writes' results.
   */
  private persistWith(sessionId: string, alongside: Prisma.PrismaPromise<unknown>[]): Promise<unknown[]> {
    const internal = this.internals.get(sessionId);
    if (!internal) return Promise.reject(new Error("Not in the room"));
    const run = internal.saveChain.then(() => this.writePlayer(sessionId, alongside));
    internal.saveChain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private async writePlayer(sessionId: string, alongside: Prisma.PrismaPromise<unknown>[]): Promise<unknown[]> {
    const player = this.state.players.get(sessionId);
    const internal = this.internals.get(sessionId);
    if (!player || !internal) throw new Error("Not in the room");
    const key = this.saveKey(player, internal);
    internal.saving = true;
    try {
      const results = await prisma.$transaction([
        ...alongside,
        prisma.character.update({
          where: { id: internal.characterId },
          data: {
            level: player.level,
            xp: Math.floor(player.xp),
            shards: Math.floor(player.shards),
            // a race track is nowhere to be found standing: the character belongs to the hub it queued in
            mapId: this.race ? this.race.layout.home : this.mapId,
            posX: player.x,
            posY: player.y,
            posZ: player.z,
            inventory: JSON.stringify(internal.inventory),
            equipment: JSON.stringify(internal.equipment),
            quests: JSON.stringify(internal.quests),
            progress: JSON.stringify(internal.progress),
          },
        }),
      ]);
      internal.savedKey = key;
      internal.positionSavedAt = Date.now();
      return results.slice(0, alongside.length);
    } finally {
      internal.saving = false;
    }
  }

  /**
   * The background saver, run once a second. Each character comes due every SAVE_EVERY_MS at its
   * own offset, is written only if something changed, and at most SAVE_BATCH go out per second.
   * Leaving the room and anything that spends or grants something important still save at once.
   */
  private saveDue() {
    const now = Date.now();
    let written = 0;
    for (const [sid, internal] of this.internals) {
      if (internal.nextSaveAt > now) continue;
      if (written >= SAVE_BATCH) break; // the rest stay due and go next second
      if (internal.saving) continue;
      internal.nextSaveAt = now + SAVE_EVERY_MS;
      const player = this.state.players.get(sid);
      if (!player) continue;
      const changed = this.saveKey(player, internal) !== internal.savedKey;
      if (!changed && now - internal.positionSavedAt < SAVE_POSITION_MS) continue;
      written++;
      void this.persistPlayer(sid).catch((err) => console.error("save failed", err));
    }
  }
}

// silence unused imports in strict builds
void PLAYER_HEIGHT;
void PLAYER_RADIUS;
