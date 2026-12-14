import { create } from "zustand";
import { NOTHING_WORN, normalizeProgress, type CashShopState, type SeasonTheme } from "@lumerus/shared";
import { coarsePointer, type InputMode } from "../game/input";
import type { RaceBoard, RaceMapId, RaceQueueInfo, RaceResults, RaceStatus, DerbyInfo, FightParams, FishRarity, FishRecordInfo, HomeInfo, QuestState, Appearance, CharacterProgress, ClassId, Equipment, GuildInfo, InventorySlot, LfgListing, MapId, PartyInfo, RaidRecap, RaidStatus } from "@lumerus/shared";

export interface ChatMessage {
  channel: string;
  from: string;
  text: string;
  at: number;
}

export interface PickedPlayer {
  name: string;
  level: number;
  classId: string;
  guild: string;
  /** Viewport pixels of the click. */
  x: number;
  y: number;
}

interface AppState {
  token: string | null;
  email: string | null;
  /** Playing on a guest account: no email or password yet, so it lives only in this browser. */
  guest: boolean;
  characters: {
    id: string;
    name: string;
    classId: ClassId;
    level: number;
    appearance: Appearance;
    mapId: string;
  }[];
  selectedCharacterId: string | null;
  screen: "auth" | "chars" | "create" | "game";
  inventory: InventorySlot[];
  equipment: Equipment;
  shards: number;
  chat: ChatMessage[];
  mapId: MapId;
  dialogue: { name: string; lines: string[]; quest?: { id: string; action: "accept" | "turn_in" }; shop?: string; cores?: string; station?: { npcId: string; kind: string } } | null;
  /** The raid room's state, or null outside the raid. */
  raid: RaidStatus | null;
  setRaid: (r: RaidStatus | null) => void;
  raidRecap: RaidRecap | null;
  setRaidRecap: (r: RaidRecap | null) => void;
  /** NPC id of the core keeper whose window is open. */
  coresNpc: string | null;
  setCoresNpc: (npcId: string | null) => void;
  /** NPC id of the shop being browsed. */
  shop: string | null;
  setShop: (npcId: string | null) => void;
  quests: QuestState;
  setQuests: (q: QuestState) => void;
  /** Skill ranks, slot enchants and learned mounts. */
  /** Cash shop: gems, owned cosmetics and what this character wears. */
  cash: CashShopState;
  setCash: (c: CashShopState) => void;
  /** The season the current map is dressed for, and when the ball drops (server clock = Date.now() + offset). */
  season: { theme: SeasonTheme; dropAt: number; offset: number };
  setSeason: (s: { theme: SeasonTheme; dropAt: number; offset: number }) => void;
  progress: CharacterProgress;
  setProgress: (p: CharacterProgress) => void;
  lfg: LfgListing[];
  setLfg: (l: LfgListing[]) => void;
  /** Name of the player whose party invite is waiting for an answer. */
  partyInvite: string | null;
  /** Another player the user clicked or tapped, and where on screen, for the player card. */
  picked: PickedPlayer | null;
  setPicked: (picked: PickedPlayer | null) => void;
  setPartyInvite: (from: string | null) => void;
  /** The player's guild, or null when guildless. */
  guild: GuildInfo | null;
  setGuild: (g: GuildInfo | null) => void;
  guildInvite: { guildName: string; from: string } | null;
  setGuildInvite: (i: { guildName: string; from: string } | null) => void;
  /** What the character is busy with: breaking a vein or working a forge batch. */
  work: { kind: "gather" | "craft" | "fish"; nodeId?: string; recipeId?: string; left?: number; bite?: boolean; ms: number; startedAt: number } | null;
  /** Pieces being performed within earshot, for the "now playing" line. */
  performances: { sessionId: string; by: string; name: string }[];
  setPerformances: (p: AppState["performances"]) => void;
  setWork: (w: AppState["work"]) => void;
  /** NPC whose crafting station is open, with the station kind. */
  station: { npcId: string; kind: string; name: string } | null;
  setStation: (s: AppState["station"]) => void;
  /** The apprentice's order window, open while this is set. */
  assistantWin: { hasStation: boolean } | null;
  setAssistantWin: (a: AppState["assistantWin"]) => void;
  /** Item chosen to place while building; null means the first placeable thing in the bag. */
  buildItem: string | null;
  setBuildItem: (id: string | null) => void;
  /** Building with the mouse: a preview block follows the pointer, clicks place and break. */
  buildMode: boolean;
  setBuildMode: (on: boolean) => void;
  /** On a touch screen, taps in build mode break instead of place. */
  buildErase: boolean;
  setBuildErase: (on: boolean) => void;
  /** The Homestead you are in, whose it is and who may come in; null anywhere else. */
  home: HomeInfo | null;
  setHome: (h: HomeInfo | null) => void;
  /** A fish on the line: the reeling game runs while this is set. */
  fishFight: (FightParams & { difficulty: number; rarity: FishRarity; startedAt: number }) | null;
  setFishFight: (f: AppState["fishFight"]) => void;
  /** The last fish landed, for the catch card. */
  fishCatch: FishCatch | null;
  setFishCatch: (c: FishCatch | null) => void;
  /** The Fish Log window and which tab it shows. */
  fishLogTab: "log" | "records" | "derby" | null;
  setFishLogTab: (t: AppState["fishLogTab"]) => void;
  /** Server-wide records and the Coral Derby, as last sent. */
  fishRecords: FishRecordInfo[];
  derby: DerbyInfo | null;
  setFishInfo: (records: FishRecordInfo[] | null, derby: DerbyInfo | null) => void;
  /** Server clock minus ours, from the last derby message. */
  derbySkew: number;
  /** The race you are in, as last told; null off the track. */
  race: RaceStatus | null;
  /** Server clock minus ours, from the last race or queue message. */
  raceSkew: number;
  setRace: (r: RaceStatus | null) => void;
  raceResults: RaceResults | null;
  setRaceResults: (r: RaceResults | null) => void;
  /** The Rally window: the track it is for when opened at a marshal, "any" from the menu. */
  rallyOpen: RaceMapId | "any" | null;
  setRallyOpen: (t: AppState["rallyOpen"]) => void;
  raceBoard: RaceBoard | null;
  raceQueue: RaceQueueInfo | null;
  setRaceInfo: (board: RaceBoard | null | undefined, queue: RaceQueueInfo | null | undefined) => void;
  /** Someone asked you over to their home. */
  homeInvite: { ownerId: string; from: string } | null;
  setHomeInvite: (i: { ownerId: string; from: string } | null) => void;
  party: PartyInfo | null;
  /** Someone from the party finder asking to be invited. */
  partyAsk: { from: string; level: number; classId: ClassId; at: number } | null;
  /** Set when Warden Pell opens the bounty board. */
  bountyOpen: boolean;
  setBountyOpen: (open: boolean) => void;
  setPartyAsk: (a: AppState["partyAsk"]) => void;
  dead: boolean;
  banner: { mapId: MapId; at: number } | null;
  toast: { text: string; at: number } | null;
  /** Skills just gained from a level up, shown as a short announcement. */
  unlocked: { skillIds: string[]; at: number } | null;
  showUnlocked: (skillIds: string[]) => void;
  loot: { id: number; name: string; qty: number; rarity: string; at: number }[];
  pushLoot: (l: { name: string; qty: number; rarity: string }) => void;
  showBanner: (mapId: MapId) => void;
  showToast: (text: string) => void;
  /** The achievement just unlocked, for the banner. */
  achievementPop: { id: string; at: number } | null;
  showAchievement: (id: string) => void;
  setAuth: (token: string, email: string | null, guest?: boolean) => void;
  /** A guest saved their account: new token and email, same screen. */
  savedAccount: (token: string, email: string) => void;
  setCharacters: (chars: AppState["characters"]) => void;
  setScreen: (s: AppState["screen"]) => void;
  selectCharacter: (id: string) => void;
  setInventory: (inv: InventorySlot[], eq: Equipment, shards: number) => void;
  pushChat: (m: ChatMessage) => void;
  setMapId: (id: MapId) => void;
  /** The channel of the map you are on; null in a private instance. */
  channel: number | null;
  setChannel: (channel: number | null) => void;
  setDialogue: (d: AppState["dialogue"]) => void;
  setParty: (p: PartyInfo | null) => void;
  setDead: (d: boolean) => void;
  logout: () => void;
  /** Why the game put you back on the character list, if it did. */
  lobbyNotice: string | null;
  /** Leave the world for the character list, with a line saying why. */
  backToLobby: (why: string) => void;
  /** What the player last steered with; the HUD shows the matching controls and hints. */
  inputMode: InputMode;
  setInputMode: (mode: InputMode) => void;
}

export const useStore = create<AppState>((set) => ({
  token: localStorage.getItem("lumerus_token"),
  email: localStorage.getItem("lumerus_email"),
  guest: localStorage.getItem("lumerus_guest") === "1",
  characters: [],
  selectedCharacterId: null,
  screen: localStorage.getItem("lumerus_token") ? "chars" : "auth",
  inventory: [],
  equipment: {},
  shards: 0,
  chat: [],
  mapId: "solhaven",
  dialogue: null,
  raid: null,
  setRaid: (raid) => set({ raid }),
  raidRecap: null,
  setRaidRecap: (raidRecap) => set({ raidRecap }),
  coresNpc: null,
  setCoresNpc: (coresNpc) => set({ coresNpc }),
  shop: null,
  setShop: (shop) => set({ shop }),
  quests: {},
  setQuests: (quests) => set({ quests }),
  cash: { gems: 0, owned: [], worn: { ...NOTHING_WORN }, payments: false, calendar: { claimed: 0, lastDay: -1, next: null, resetIn: 0 } },
  setCash: (cash) => set({ cash }),
  season: { theme: "", dropAt: 0, offset: 0 },
  setSeason: (season) => set({ season }),
  progress: normalizeProgress(null),
  setProgress: (progress) => set({ progress }),
  lfg: [],
  setLfg: (lfg) => set({ lfg }),
  partyInvite: null,
  picked: null,
  setPicked: (picked) => set({ picked }),
  setPartyInvite: (partyInvite) => set({ partyInvite }),
  guild: null,
  setGuild: (guild) => set(guild ? { guild, guildInvite: null } : { guild }),
  guildInvite: null,
  setGuildInvite: (guildInvite) => set({ guildInvite }),
  work: null,
  setWork: (work) => set({ work }),
  performances: [],
  setPerformances: (performances) => set({ performances }),
  station: null,
  setStation: (station) => set({ station }),
  assistantWin: null,
  setAssistantWin: (assistantWin) => set({ assistantWin }),
  buildItem: null,
  setBuildItem: (buildItem) => set({ buildItem }),
  buildMode: false,
  setBuildMode: (buildMode) => set({ buildMode, buildErase: false }),
  buildErase: false,
  setBuildErase: (buildErase) => set({ buildErase }),
  home: null,
  setHome: (home) => set({ home }),
  fishFight: null,
  setFishFight: (fishFight) => set({ fishFight }),
  fishCatch: null,
  setFishCatch: (fishCatch) => set({ fishCatch }),
  fishLogTab: null,
  setFishLogTab: (fishLogTab) => set({ fishLogTab }),
  fishRecords: [],
  derby: null,
  setFishInfo: (records, derby) =>
    set((s) => ({
      fishRecords: records ?? s.fishRecords,
      derby: derby ?? s.derby,
      derbySkew: derby ? derby.now - Date.now() : s.derbySkew,
    })),
  derbySkew: 0,
  race: null,
  raceSkew: 0,
  setRace: (race) => set((s) => ({ race, raceSkew: race ? race.now - Date.now() : s.raceSkew })),
  raceResults: null,
  setRaceResults: (raceResults) => set({ raceResults }),
  rallyOpen: null,
  setRallyOpen: (rallyOpen) => set({ rallyOpen }),
  raceBoard: null,
  raceQueue: null,
  setRaceInfo: (board, queue) =>
    set((s) => ({
      raceBoard: board ?? s.raceBoard,
      // undefined leaves the queue as it was; a queue you are not in and nobody else is either is no queue
      raceQueue: queue === undefined ? s.raceQueue : queue,
      raceSkew: queue ? queue.now - Date.now() : s.raceSkew,
    })),
  homeInvite: null,
  setHomeInvite: (homeInvite) => set({ homeInvite }),
  party: null,
  partyAsk: null,
  bountyOpen: false,
  setBountyOpen: (bountyOpen) => set({ bountyOpen }),
  setPartyAsk: (partyAsk) => set({ partyAsk }),
  dead: false,
  banner: null,
  toast: null,
  unlocked: null,
  showUnlocked: (skillIds) => set({ unlocked: { skillIds, at: Date.now() } }),
  loot: [],
  pushLoot: (l) => set((s) => ({ loot: [...s.loot.slice(-5), { ...l, id: (s.loot.at(-1)?.id ?? 0) + 1, at: Date.now() }] })),
  showBanner: (mapId) => set({ banner: { mapId, at: Date.now() } }),
  showToast: (text) => set({ toast: { text, at: Date.now() } }),
  achievementPop: null,
  showAchievement: (id) => set({ achievementPop: { id, at: Date.now() } }),
  setAuth: (token, email, guest = false) => {
    localStorage.setItem("lumerus_token", token);
    if (email) localStorage.setItem("lumerus_email", email);
    else localStorage.removeItem("lumerus_email");
    if (guest) localStorage.setItem("lumerus_guest", "1");
    else localStorage.removeItem("lumerus_guest");
    set({ token, email, guest, screen: "chars" });
  },
  savedAccount: (token, email) => {
    localStorage.setItem("lumerus_token", token);
    localStorage.setItem("lumerus_email", email);
    localStorage.removeItem("lumerus_guest");
    set({ token, email, guest: false });
  },
  setCharacters: (characters) => set({ characters }),
  setScreen: (screen) => set({ screen }),
  selectCharacter: (id) => set({ selectedCharacterId: id, screen: "game", lobbyNotice: null }),
  lobbyNotice: null,
  backToLobby: (why) => set({ selectedCharacterId: null, screen: "chars", lobbyNotice: why }),
  setInventory: (inventory, equipment, shards) => set({ inventory, equipment, shards }),
  pushChat: (m) => set((s) => ({ chat: [...s.chat.slice(-80), m] })),
  setMapId: (mapId) => set({ mapId }),
  channel: null,
  setChannel: (channel) => set({ channel }),
  setDialogue: (dialogue) => set({ dialogue }),
  setParty: (party) => set({ party }),
  setDead: (dead) => set({ dead }),
  inputMode: coarsePointer() ? "touch" : "kbm",
  setInputMode: (inputMode) => set({ inputMode }),
  logout: () => {
    localStorage.removeItem("lumerus_token");
    localStorage.removeItem("lumerus_email");
    localStorage.removeItem("lumerus_guest");
    set({
      token: null,
      email: null,
      characters: [],
      selectedCharacterId: null,
      screen: "auth",
    });
  },
}));

export interface FishCatch {
  species: string;
  weight: number;
  trophy: boolean;
  first: boolean;
  best: boolean;
  record: boolean;
  derbyPlace: number | null;
  xp: number;
  at: number;
}
