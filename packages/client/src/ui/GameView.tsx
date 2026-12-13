import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CoresWindow, RaidBanner, RaidRecapCard } from "./Raid";
import { TouchControls } from "./TouchControls";
import { FullscreenIcon, useFullscreen } from "./fullscreen";
import { ChannelPicker } from "./Channels";
import {
  CLASSES,
  ENCHANT_MATERIAL,
  GEAR_GATES,
  gearScore,
  itemScore,
  ENCHANT_DUST,
  dismantleYield,
  enchantChance,
  maxEnchant,
  usefulCharges,
  CLASS_INSTRUMENT,
  EXAMPLE_SCORES,
  FISH_DAILY_CAP,
  INSTRUMENT_NAMES,
  MUSIC_DAILY_XP,
  SCORE_MAX_LENGTH,
  SCORE_NAME_MAX,
  parseScore,
  BUFFS,
  CRAFT_MAX_BATCH,
  GATHER_DAILY_CAP,
  NODE_TYPES,
  PROFESSIONS,
  RECIPES,
  countItem,
  craftBlocker,
  craftableCount,
  professionBar,
  professionLevel,
  recipesFor,
  toolBonus,
  utcDay,
  type ProfessionId,
  GUILD_CREATE_COST,
  GUILD_DONATION_DAILY_CAP,
  GUILD_DONATION_STEP,
  ASSISTANT_HIRE_COST,
  ASSISTANT_MAX_BATCH,
  ASSISTANT_NAME,
  ASSISTANT_STATION,
  ASSISTANT_UPKEEP,
  CLOSENESS_MAX_LEVEL,
  CLOSENESS_PER_LEVEL,
  assistantActive,
  assistantBonusChance,
  assistantItemMs,
  assistantJobBlocker,
  canTalkToday,
  closenessLevel,
  guildPlotSize,
  GUILD_PLOT_MAX,
  GUILD_MAX_MEMBERS,
  GUILD_NOTICE_MAX,
  ROLE_LABELS,
  canInvite,
  canManage,
  donationBlocker,
  guildNameBlocker,
  msToGuildReset,
  ITEMS,
  LFG_ACTIVITIES,
  MAX_SKILL_RANK,
  MOUNTS,
  enchantBlocker,
  enchantBonus,
  enchantScore,
  enchantCost,
  gearTotalsEnchanted,
  rankUpPreview,
  rankedSkill,
  skillPointsFree,
  skillRank,
  skillUpgradeBlocker,
  MAP_LABELS,
  QUESTS,
  SHOPS,
  bagRoomFor,
  buyPrice,
  equipBlocker,
  gearTotals,
  objectiveLabel,
  objectiveTarget,
  questBlocker,
  questInSeason,
  questProgress,
  questReady,
  skillUnlocked,
  sellPrice,
  statsFor,
  turnInNpc,
  type ClassId,
  CLASS_LABELS,
  type EquipSlot,
  type ItemDef,
  type QuestDef,
  BOUNTIES,
  WEEKLY_BOUNTIES,
  bountyProgress,
  isRaceMap,
} from "@lumerus/shared";
import { HAIR_COLORS, SKIN_TONES, paintFace } from "../game/characters";
import { World, type HudInfo } from "../game/World";
import { playScore, type Playback } from "../game/audio";
import { useStore } from "./store";
import { Tailor } from "./Tailor";
import { WorldMap } from "./WorldMap";
import { PartyFrames } from "./PartyFrames";
import { BuildBar, HomeBar } from "./HomePanel";
import { Bounties } from "./Bounties";
import type { ClientMessage } from "@lumerus/shared";
import { PhotoMode } from "./PhotoMode";
import { AchievementBanner, Achievements } from "./Achievements";
import { Tutorial, tutorialWanted } from "./Tutorial";
import { SaveAccount } from "./SaveAccount";
import { CashShop, type CashTab, Countdown, GemIcon } from "./CashShop";
import { ItemIcon, SkillIcon, SlotIcon } from "./icons";
import { CatchCard, DerbyBanner, FishingGame, FishLogWindow } from "./Fishing";
import { RaceHud, RaceQueueChip, RallyWindow } from "./Racing";

const MAP_SUBTITLES: Record<string, string> = {
  solhaven: "Town of the Prism Core",
  sunveil: "Field · Recommended Lv 1–8",
  coral_coast: "Beach · Fishing for every level · Coral Derby every 2 hours",
  housing: "Your Homestead",
  guild_house: "Members only",
  hollow_prism: "Dungeon · Party of up to 4",
  emberfall: "Field · Recommended Lv 8–14",
  frostmere: "Field · Recommended Lv 14–20",
  cinder_vault: "Dungeon · Lv 12–14 · Built for a party of 4",
  glass_cathedral: "Raid · Exactly 10 players · Once a week",
  midnight_plaza: "New Year's Eve · The ball drops at midnight Eastern",
};

const CHANNELS = [
  { id: "global", label: "All" },
  { id: "proximity", label: "Near" },
  { id: "party", label: "Party" },
  { id: "guild", label: "Guild" },
] as const;

const BAG_SLOTS = 24;
const NPC_NAMES: Record<string, string> = { mira: "Mira the Guide", borin: "Borin the Vendor", selene: "Selene of the Board", nan_holly: "Nan Holly" };

function RewardList({ quest, classId }: { quest: QuestDef; classId: ClassId }) {
  const r = quest.rewards;
  const items = [...(r.items ?? [])];
  const ci = r.classItem?.[classId];
  if (ci) items.push({ itemId: ci, qty: 1 });
  return (
    <div className="rewards">
      <span className="rw xp">{r.xp} EXP</span>
      <span className="rw shards">
        <i className="shard-gem" /> {r.shards}
      </span>
      {items.map((it) => (
        <span key={it.itemId} className={`rw item r-${ITEMS[it.itemId]?.rarity ?? "common"}`}>
          <ItemIcon item={ITEMS[it.itemId]} size={16} /> {ITEMS[it.itemId]?.name ?? it.itemId}
          {it.qty > 1 && ` ×${it.qty}`}
        </span>
      ))}
    </div>
  );
}
const EQUIP_SLOTS = ["weapon", "head", "chest", "legs", "accessory"] as const;

function Stat({ label, base, bonus }: { label: string; base: number; bonus: number }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <b>
        {Math.round(base + bonus)}
        {bonus > 0 && <i>+{bonus}</i>}
      </b>
    </div>
  );
}

/** Item tooltip. `versus` is what's worn in that slot (null = nothing), used to show the change on equip. */
function ItemTip({
  item,
  versus,
  blocker,
  action,
  ench = 0,
  versusEnch = 0,
}: {
  item: ItemDef;
  versus?: ItemDef | null;
  blocker?: string | null;
  action?: string;
  /** Enchant level on this item, and on the one it is compared with. */
  ench?: number;
  versusEnch?: number;
}) {
  const up = enchantBonus(item, ench);
  const vUp = enchantBonus(versus ?? undefined, versusEnch);
  const rows: [string, number, number][] = [
    ["ATK", (item.atk ?? 0) + up.atk, (versus?.atk ?? 0) + vUp.atk],
    ["DEF", (item.def ?? 0) + up.def, (versus?.def ?? 0) + vUp.def],
    ["HP", (item.hp ?? 0) + up.hp, (versus?.hp ?? 0) + vUp.hp],
  ];
  return (
    <span className="tip">
      <strong className={`r-${item.rarity}`}>
        {item.name}
        {ench > 0 && <i className="ench"> +{ench}</i>}
      </strong>
      <em>
        {item.rarity} {item.slot ?? item.type}
        {item.slot ? ` · score ${itemScore(item) + enchantScore(item, ench)}` : ""}
      </em>
      {rows.map(([label, v, old]) => {
        if (!v && !(versus !== undefined && old)) return null;
        const d = v - old;
        return (
          <span key={label} className="tip-stat">
            {label} +{v}
            {versus !== undefined && d !== 0 && <b className={d > 0 ? "up" : "down"}>{d > 0 ? `▲ ${d}` : `▼ ${-d}`}</b>}
          </span>
        );
      })}
      {item.heal && !item.description.includes("Restores") ? <span>Restores {item.heal} HP</span> : null}
      {item.classId && <span className={blocker === "Wrong class" ? "req bad" : "req"}>{CLASSES[item.classId].name} only</span>}
      {item.level && <span className={blocker?.startsWith("Requires") ? "req bad" : "req"}>Requires level {item.level}</span>}
      {item.rod && (
        <>
          <span className="tip-stat">
            Rod tier {item.rod.tier} · Reel +{Math.round((item.rod.power - 1) * 100)}% · Luck +{Math.round(item.rod.luck * 100)}%
          </span>
          <span className="req">Works from your bag at Fishing {item.rod.level}+</span>
        </>
      )}
      {item.description}
      {action && <i>{action}</i>}
    </span>
  );
}

const PANELS = ["inv", "quests", "skills", "party", "guild", "music", "tailor", "map", "cash", "bounty", "achieve"] as const;
type Panel = (typeof PANELS)[number];

function closeNpcWindows() {
  const store = useStore.getState();
  store.setStation(null);
  store.setAssistantWin(null);
  store.setShop(null);
  store.setCoresNpc(null);
}

/** What to show on a control for the way the player is steering: a key, a pad button, or nothing on a touch screen. */
function Hint({ k, pad }: { k: string; pad?: string }) {
  const mode = useStore((s) => s.inputMode);
  if (mode === "touch") return null;
  if (mode === "pad") return pad ? <kbd className="pad">{pad}</kbd> : null;
  return <kbd>{k}</kbd>;
}
/** Whether a media query matches, kept up to date. */
function useMedia(query: string) {
  const [matches, setMatches] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const mq = matchMedia(query);
    const sync = () => setMatches(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [query]);
  return matches;
}
const PAD_SKILLS = ["X", "Y", "B", "RB", "RT"];

export function GameView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const minimapRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<World | null>(null);
  const cashGems = useStore((st) => st.cash.gems);
  const sendToWorld = useCallback((msg: ClientMessage) => worldRef.current?.send(msg), []);
  const token = useStore((s) => s.token)!;
  const characterId = useStore((s) => s.selectedCharacterId)!;
  const inventory = useStore((s) => s.inventory);
  const equipment = useStore((s) => s.equipment);
  const shards = useStore((s) => s.shards);
  const chat = useStore((s) => s.chat);
  const mapId = useStore((s) => s.mapId);
  const dialogue = useStore((s) => s.dialogue);
  const party = useStore((s) => s.party);
  const dead = useStore((s) => s.dead);
  const raid = useStore((s) => s.raid);
  const banner = useStore((s) => s.banner);
  const toast = useStore((s) => s.toast);
  const loot = useStore((s) => s.loot);
  const quests = useStore((s) => s.quests);
  const seasonOffset = useStore((s) => s.season.offset);
  const shopId = useStore((s) => s.shop);
  const shop = shopId ? SHOPS[shopId] : undefined;
  const [shopHover, setShopHover] = useState<string | null>(null);
  const progress = useStore((s) => s.progress);
  const lfg = useStore((s) => s.lfg);
  const partyInvite = useStore((s) => s.partyInvite);
  const partyAsk = useStore((s) => s.partyAsk);
  const myCharId = useStore((s) => s.selectedCharacterId);
  const picked = useStore((s) => s.picked);
  const home = useStore((s) => s.home);
  const homeInvite = useStore((s) => s.homeInvite);
  const fishLogTab = useStore((s) => s.fishLogTab);
  const rallyOpen = useStore((s) => s.rallyOpen);
  const fishFight = useStore((s) => s.fishFight);
  const buildMode = useStore((s) => s.buildMode);
  const inputMode = useStore((s) => s.inputMode);
  const coresNpc = useStore((s) => s.coresNpc);
  const fullscreen = useFullscreen();
  const compact = useMedia("(max-width: 900px), (max-height: 620px)");
  const folded = compact || inputMode === "touch";
  // one window at a time: opening any of these closes the others, and whatever an NPC had open
  const [panel, setPanel] = useState<Panel | null>(null);
  const toggler = (name: Panel) => (next: boolean | ((open: boolean) => boolean)) =>
    setPanel((cur) => {
      const open = typeof next === "function" ? next(cur === name) : next;
      if (open) closeNpcWindows();
      return open ? name : cur === name ? null : cur;
    });
  const [showInv, showQuests, showSkills, showParty, showGuild, showMusic, showTailor, showMap, showCash, showBounty, showAchieve] = PANELS.map((name) => panel === name);
  /** Which tab the cash shop opens on: the Invite button opens it on the friends tab. */
  const [cashTab, setCashTab] = useState<CashTab | undefined>(undefined);
  // a closed shop forgets: the next time it opens by itself it picks its own tab
  useEffect(() => {
    if (!showCash) setCashTab(undefined);
  }, [showCash]);
  const [setShowInv, setShowQuests, setShowSkills, setShowParty, setShowGuild, setShowMusic, setShowTailor, setShowMap, setShowCash, setShowBounty, setShowAchieve] = useMemo(() => PANELS.map(toggler), []);
  // Warden Pell opens the board through the store, like the other NPC windows
  const bountyOpen = useStore((s) => s.bountyOpen);
  useEffect(() => {
    if (!bountyOpen) return;
    setShowBounty(true);
    useStore.getState().setBountyOpen(false);
  }, [bountyOpen, setShowBounty]);
  /** The menu and the chat fold away on small screens; these open them. */
  const [menuOpen, setMenuOpen] = useState(false);
  /** Photo mode: HUD hidden, camera free. */
  const [photo, setPhoto] = useState(false);
  /** The guided first steps, for new characters. */
  /** Null until the character is in and it's known whether they get the tutorial. */
  const [tutorial, setTutorial] = useState<boolean | null>(null);
  const tutorialChecked = useRef(false);
  /** A login reward waiting: a badge on the gems, and the shop opens by itself once a day. */
  const dailyReady = useStore((s) => s.cash.calendar.next !== null);
  const calendarDay = useStore((s) => s.cash.calendar.lastDay);
  useEffect(() => {
    // a brand-new player is busy with the tutorial; the badge on the gems is enough for them
    if (!dailyReady || tutorial !== false) return;
    const key = `lumerus.calendarShown.${characterId}`;
    const today = String(Math.floor(Date.now() / 86_400_000));
    if (localStorage.getItem(key) === today) return;
    // a moment after arriving, and not over a window the player already has open
    const id = setTimeout(() => {
      localStorage.setItem(key, today);
      setPanel((cur) => cur ?? "cash");
    }, 2500);
    return () => clearTimeout(id);
  }, [dailyReady, calendarDay, characterId, tutorial]);

  // a click anywhere else, or Escape, puts the menu away
  useEffect(() => {
    if (!menuOpen) return;
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !(e.target as Element).closest?.(".menu-toggle, .menu-row")) setMenuOpen(false);
    };
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", away);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", away);
    };
  }, [menuOpen]);
  const [chatOpen, setChatOpen] = useState(false);
  /** In the shop: a tap sells the whole stack. What shift-click does with a mouse. */
  const [sellStack, setSellStack] = useState(false);
  const work = useStore((s) => s.work);
  const performances = useStore((s) => s.performances);
  const [scoreSlot, setScoreSlot] = useState(0);
  const [scoreName, setScoreName] = useState("");
  const [scoreText, setScoreText] = useState("");
  const preview = useRef<Playback | null>(null);
  const station = useStore((s) => s.station);
  const assistantWin = useStore((s) => s.assistantWin);
  // a clock for the apprentice's order countdown, running only while there is an order to count down
  const [clock, setClock] = useState(() => Date.now());
  const hasOrder = !!progress.assistant?.job;
  useEffect(() => {
    if (!hasOrder && !assistantWin) return;
    setClock(Date.now());
    const t = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(t);
  }, [hasOrder, assistantWin]);
  // the order window belongs to the homestead
  useEffect(() => {
    if (mapId !== "housing") useStore.getState().setAssistantWin(null);
  }, [mapId]);
  const guild = useStore((s) => s.guild);
  const guildInvite = useStore((s) => s.guildInvite);
  const [guildName, setGuildName] = useState("");
  const [guildInviteName, setGuildInviteName] = useState("");
  const [noticeDraft, setNoticeDraft] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [enchantSlot, setEnchantSlot] = useState<EquipSlot | null>(null);
  const [useCharges, setUseCharges] = useState(true);
  /** Dismantle mode in the bag, and the slot armed by a first click (a second click confirms). */
  const [dismantling, setDismantling] = useState(false);
  const [armed, setArmed] = useState<number | null>(null);

  const [lfgActivity, setLfgActivity] = useState<string>(LFG_ACTIVITIES[0]);
  const [lfgNote, setLfgNote] = useState("");
  const [inviteName, setInviteName] = useState("");
  const look = useStore((s) => s.characters.find((c) => c.id === s.selectedCharacterId)?.appearance);
  const [vitals, setVitals] = useState({
    hp: 100,
    maxHp: 100,
    sp: 100,
    ep: 120,
    level: 1,
    name: "",
    classId: "bladewarden" as ClassId,
  });
  const [hud, setHud] = useState<HudInfo>({ prompt: null, target: null, xp: 0, xpNext: 1, cooldowns: [], x: 0, z: 0, mounted: false, kart: null });
  const [chatText, setChatText] = useState("");
  useEffect(() => {
    if (!showInv) {
      setDismantling(false);
      setArmed(null);
    }
  }, [showInv]);
  const [showKeys, setShowKeys] = useState(true);
  const [page, setPage] = useState(0);
  const portraitRef = useRef<HTMLCanvasElement>(null);
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]["id"]>("global");
  const chatEnd = useRef<HTMLDivElement>(null);
  const chatInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const minimap = minimapRef.current;
    if (!canvas || !minimap) return;
    const world = new World(canvas, minimap);
    worldRef.current = world;
    world.onMenu = (which) => (which === "bag" ? setShowInv((v) => !v) : setShowQuests((v) => !v));
    if (import.meta.env.DEV) Object.assign(window, { __world: world, __store: useStore });
    void world.connect(token, characterId, "solhaven");
    const id = setInterval(() => {
      const v = world.getLocalVitals();
      setVitals(v);
      // once the character is in and its level known, decide whether to coach them
      if (v.name && !tutorialChecked.current) {
        tutorialChecked.current = true;
        setTutorial(tutorialWanted(characterId, v.level));
      }
      setHud(world.getHudInfo());
    }, 60);
    return () => {
      clearInterval(id);
      world.dispose();
    };
  }, [token, characterId]);

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ block: "end" });
  }, [chat]);

  useEffect(() => setPage(0), [dialogue]);
  useEffect(() => {
    if (shopId || station || assistantWin || coresNpc) setPanel(null);
  }, [shopId, station, assistantWin, coresNpc]);

  // the party finder refreshes itself while it is open
  useEffect(() => {
    if (!showParty) return;
    const pull = () => worldRef.current?.send({ type: "lfg_list" });
    pull();
    const id = setInterval(pull, 8000);
    return () => clearInterval(id);
  }, [showParty]);

  // opening the composer, or picking another slot, loads what is saved there
  useEffect(() => {
    if (!showMusic) {
      preview.current?.stop();
      preview.current = null;
      return;
    }
    const saved = useStore.getState().progress.scores[scoreSlot];
    setScoreName(saved?.name ?? "");
    setScoreText(saved?.text ?? "");
  }, [showMusic, scoreSlot]);

  // online status and levels drift, so the roster refreshes while the window is open
  useEffect(() => {
    if (!showGuild) return;
    setConfirmLeave(false);
    setNoticeDraft(null);
    const pull = () => worldRef.current?.send({ type: "guild_info" });
    pull();
    const id = setInterval(pull, 10000);
    return () => clearInterval(id);
  }, [showGuild]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName ?? "")) return;
      // on a track the keys drive the kart and nothing else
      if (isRaceMap(useStore.getState().mapId)) return;
      if (e.code === "KeyI" || e.code === "KeyB") setShowInv((v) => !v);
      if (e.code === "KeyH") setShowKeys((v) => !v);
      if (e.code === "KeyL" || e.code === "KeyJ") setShowQuests((v) => !v);
      if (e.code === "KeyK") setShowSkills((v) => !v);
      if (e.code === "KeyO") {
        setShowParty((v) => !v);
        setShowGuild(false);
        setShowMusic(false);
      }
      if (e.code === "KeyT") setShowTailor((v) => !v);
      if (e.code === "KeyY") setShowAchieve((v) => !v);
      if (e.code === "KeyU") {
        const st = useStore.getState();
        st.setFishLogTab(st.fishLogTab ? null : "log");
      }
      // P also accepts a party invite, so it only opens photo mode when none is waiting
      if (e.code === "KeyP" && !useStore.getState().partyInvite) {
        setPanel(null);
        setMenuOpen(false);
        setPhoto((v) => !v);
      }
      if (e.code === "KeyN") setShowMap((v) => !v);
      if (e.code === "KeyM") {
        setShowMusic((v) => !v);
        setShowParty(false);
        setShowGuild(false);
      }
      // G removes a block while building at home or in the guild hall, so the guild window is menu-only there
      if (e.code === "KeyG" && useStore.getState().mapId !== "housing" && useStore.getState().mapId !== "guild_house") {
        setShowGuild((v) => !v);
        setShowParty(false);
        setShowMusic(false);
      }
      if (e.code === "Escape") {
        setPanel(null);
        setMenuOpen(false);
        setChatOpen(false);
        closeNpcWindows();
        useStore.getState().setDialogue(null);
      }
      if (e.code === "Enter") {
        e.preventDefault();
        chatInput.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const canvas = portraitRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const s = canvas.width;
    paintFace(ctx, s, s, { eyes: look?.eyes ?? 0, hairColor: look?.hairColor ?? 0 });
    const face = ctx.getImageData(0, 0, s, s);
    ctx.clearRect(0, 0, s, s);
    const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;
    ctx.fillStyle = hex(SKIN_TONES[(look?.skin ?? 0) % SKIN_TONES.length]);
    ctx.fillRect(0, 0, s, s);
    const tmp = document.createElement("canvas");
    tmp.width = tmp.height = s;
    tmp.getContext("2d")!.putImageData(face, 0, 0);
    // zoom in on the face, then lay a simple fringe over the forehead
    ctx.drawImage(tmp, s * 0.12, s * 0.2, s * 0.76, s * 0.76, 0, 0, s, s);
    ctx.fillStyle = hex(HAIR_COLORS[(look?.hairColor ?? 0) % HAIR_COLORS.length]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(s, 0);
    ctx.lineTo(s, s * 0.3);
    for (let i = 5; i >= 0; i--) {
      ctx.quadraticCurveTo((i + 0.5) * (s / 6), s * (i % 2 ? 0.2 : 0.14), i * (s / 6), s * (i % 2 ? 0.34 : 0.28));
    }
    ctx.closePath();
    ctx.fill();
  }, [look]);

  /** Guests are nudged to save once the game has its hooks in (level 3), and can at any time from the frame. */
  const guest = useStore((s) => s.guest);
  const [savingAccount, setSavingAccount] = useState(false);
  useEffect(() => {
    if (!guest || vitals.level !== 3) return;
    const key = `lumerus.saveNudge.${characterId}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
    useStore.getState().showToast("You're playing as a guest. Save your progress so you can't lose it.");
    useStore.getState().pushChat({ channel: "system", from: "System", text: "Guest accounts live only in this browser. Tap “Save your progress” under your name to add an email.", at: Date.now() });
  }, [guest, vitals.level, characterId]);

  const skills = useMemo(
    () => (CLASSES[vitals.classId]?.skills || []).map((s) => rankedSkill(s, progress.skillRanks[s.id] || 0)),
    [vitals.classId, progress.skillRanks]
  );
  const freePoints = skillPointsFree(vitals.level, progress.skillRanks);
  const activeBuffs = Object.entries(progress.buffs)
    .filter(([id, until]) => BUFFS[id] && until > Date.now())
    .map(([id, until]) => ({ ...BUFFS[id], mins: Math.max(1, Math.ceil((until - Date.now()) / 60_000)) }));
  const gatheredToday = progress.gather.day === utcDay(Date.now()) ? progress.gather.count : 0;
  const fishToday = progress.fish.day === utcDay(Date.now()) ? progress.fish.count : 0;
  const musicToday = progress.music.day === utcDay(Date.now()) ? progress.music.xp : 0;
  const lifeSkill = (id: ProfessionId) => {
    const bar = professionBar(progress.professions[id] ?? 0);
    return (
      <div className="life-skill" key={id}>
        <b>
          {PROFESSIONS[id].name} <em>Lv.{bar.level}</em>
        </b>
        <div className="life-bar">
          <i style={{ width: `${bar.span ? (bar.into / bar.span) * 100 : 100}%` }} />
          <span>{bar.span ? `${bar.into} / ${bar.span}` : "Max"}</span>
        </div>
      </div>
    );
  };
  const myListing = lfg.find((l) => l.name === vitals.name);
  const epSegments = Math.floor(vitals.ep / 20);
  const hpPct = Math.max(0, Math.min(100, (vitals.hp / Math.max(1, vitals.maxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpNext)) * 100));

  function sendChat() {
    const text = chatText.trim();
    const visit = /^\/visit(?:\s+(.+))?$/i.exec(text);
    if (visit) {
      // "/visit Name" goes to their home; "/visit" alone goes to yours
      const name = visit[1]?.trim();
      worldRef.current?.send(name ? { type: "home_visit", name } : { type: "home_visit", ownerId: myCharId ?? "" });
    } else if (text) worldRef.current?.send({ type: "chat", channel, text });
    setChatText("");
    chatInput.current?.blur();
  }

  /**
   * On a touch screen there is no hover, so the first tap on a slot shows what it is and the
   * second tap does what a click does. Skills are left alone: they show theirs on a long press.
   */
  const inspecting = useRef<Element | null>(null);
  function tapToInspect(e: React.MouseEvent) {
    if (inputMode !== "touch") return;
    const slot = (e.target as Element).closest(".bag-slot, .equip-slot");
    const had = inspecting.current;
    if (had && had !== slot) had.classList.remove("tip-open");
    inspecting.current = null;
    if (!slot || !slot.querySelector(":scope > .tip")) return;
    inspecting.current = slot;
    if (had === slot && slot.classList.contains("tip-open")) return slot.classList.remove("tip-open");
    slot.classList.add("tip-open");
    e.stopPropagation();
    e.preventDefault();
  }
  const pressTimer = useRef(0);
  const longPressed = useRef(false);
  const skillPress = {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType !== "touch") return;
      const el = e.currentTarget;
      longPressed.current = false;
      pressTimer.current = window.setTimeout(() => {
        longPressed.current = true;
        el.classList.add("tip-open");
      }, 420);
    },
    onPointerUp: (e: React.PointerEvent) => {
      clearTimeout(pressTimer.current);
      const el = e.currentTarget;
      if (longPressed.current) setTimeout(() => el.classList.remove("tip-open"), 1800);
    },
    onPointerLeave: () => clearTimeout(pressTimer.current),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };

  const bannerVisible = banner && Date.now() - banner.at < 3600;
  const toastVisible = toast && Date.now() - toast.at < 2600;
  const unlocked = useStore((s) => s.unlocked);
  const unlockedVisible = unlocked && Date.now() - unlocked.at < 5000;
  const dlgQuest = dialogue?.quest ? QUESTS[dialogue.quest.id] : undefined;
  // seasonal quests vanish from the tracker and the log while their season is off (server clock)
  const seasonNow = Date.now() + seasonOffset;
  const shown = Object.values(QUESTS).filter((q) => questInSeason(q, seasonNow) || quests[q.id]?.status === "done");
  const active = shown.filter((q) => quests[q.id]?.status === "active");
  const doneCount = Object.values(quests).filter((e) => e.status === "done").length;
  // today's open bounties, for the tracker and the "!" on the Quests button
  const bst = progress.bounties;
  const openBounties = bst.picks
    .map((id) => BOUNTIES[id])
    .filter((d) => d && !bst.claimed.includes(d.id))
    .map((d) => ({ d, have: bountyProgress(d, bst, inventory) }));
  const weeklyDef = WEEKLY_BOUNTIES[bst.weeklyId];
  const bountyReady =
    openBounties.some((b) => b.have >= b.d.count) ||
    (!!weeklyDef && !bst.weeklyClaimed && bountyProgress(weeklyDef, bst, inventory, true) >= weeklyDef.count) ||
    (bst.picks.length > 0 && openBounties.length === 0 && !bst.chestClaimed);
  const sheet = { base: statsFor(vitals.classId, vitals.level), gear: gearTotalsEnchanted(equipment, progress.enchants) };

  const racing = isRaceMap(mapId);

  return (
    <div className={`game-root mode-${inputMode} ${racing ? "racing" : ""} ${rallyOpen ? "rally-open" : ""} ${compact ? "compact" : ""} ${folded ? "folded" : ""} ${dead ? "is-dead" : ""} ${photo ? "photo-mode" : ""} ${tutorial && !dead ? "tutoring" : ""} ${buildMode ? "building" : ""}`}>
      <canvas ref={canvasRef} />
      {tutorial && !dead && !racing && (
        <Tutorial world={worldRef.current} charId={characterId} touch={inputMode === "touch"} showMap={showMap} showInv={showInv} onClose={() => setTutorial(false)} />
      )}
      {photo && <PhotoMode world={worldRef.current} touch={inputMode === "touch"} onExit={() => setPhoto(false)} />}
      {inputMode === "touch" && !dead && (
        <TouchControls
          world={worldRef.current}
          racing={racing}
          canMount={progress.mounts.length > 0}
          mounted={hud.mounted}
          building={!buildMode && (!!home?.mine || (mapId === "guild_house" && !!guild && guild.me.role !== "member"))}
        />
      )}
      <div className="hud" onClickCapture={tapToInspect}>
        {/* ── player frame ─────────────────────────────── */}
        <div className="player-frame">
          <div className="portrait">
            <canvas ref={portraitRef} width={112} height={112} />
            <span className="lv-badge">
              <small>Lv</small>
              {vitals.level}
            </span>
          </div>
          <div className="pf-body">
            <div className="pf-name">{vitals.name || "Corebound"}</div>
            <div className="pf-class" style={{ color: CLASSES[vitals.classId]?.color }}>
              {CLASSES[vitals.classId]?.name}
            </div>
            <div className="pf-shards">
              <i className="shard-gem" /> {shards.toLocaleString()}
              <button className="pf-gems" onClick={() => (setCashTab(undefined), setShowCash((v) => !v))} title="Cash shop">
                <GemIcon size={13} /> {cashGems.toLocaleString()} <b>+</b>
                {dailyReady && <span className="menu-badge">!</span>}
              </button>
            </div>
            {guest && vitals.level >= 2 && (
              <button className="pf-save" onClick={() => setSavingAccount(true)} title="Your guest account lives only in this browser">
                Guest · Save your progress
              </button>
            )}
            <div className="pf-bars">
              <span className="hp">
                <i style={{ width: `${hpPct}%` }} />
                <b>
                  {Math.ceil(vitals.hp)} / {Math.ceil(vitals.maxHp)}
                </b>
              </span>
              <span className="sp">
                <i style={{ width: `${Math.max(0, Math.min(100, vitals.sp))}%` }} />
                <b>{Math.floor(vitals.sp)} SP</b>
              </span>
            </div>
            {activeBuffs.length > 0 && (
              <div className="buff-row">
                {activeBuffs.map((b) => (
                  <span key={b.id} className="buff-chip" title={`${b.name}: ${b.description}`}>
                    <b>{b.name}</b> {b.mins}m
                  </span>
                ))}
              </div>
            )}
          </div>
          <PartyFrames send={(m) => worldRef.current?.send(m)} mapId={mapId} />
        </div>

        {/* ── target frame ─────────────────────────────── */}
        {hud.target && (
          <div className={`target-frame ${hud.target.boss ? "boss" : ""}`}>
            <div className="tf-name">
              <span className="tf-lv">Lv.{hud.target.level}</span> {hud.target.name}
              {hud.target.elite && <span className="tf-tag">Elite</span>}
              {hud.target.boss && <span className="tf-tag boss">Boss</span>}
            </div>
            <div className="tf-bar">
              <span style={{ width: `${(hud.target.hp / Math.max(1, hud.target.maxHp)) * 100}%` }} />
              <b>
                {Math.ceil(hud.target.hp).toLocaleString()} / {Math.ceil(hud.target.maxHp).toLocaleString()}
              </b>
            </div>
          </div>
        )}

        {/* ── minimap ──────────────────────────────────── */}
        <div className="map-cluster">
          <div className="map-ribbon">{MAP_LABELS[mapId] || mapId}</div>
          <div className="minimap">
            <canvas ref={minimapRef} width={360} height={360} />
            <span className="compass">N</span>
          </div>
          <div className="map-under">
            <div className="map-coords">
              {Math.floor(hud.x)}, {Math.floor(hud.z)}
            </div>
            <ChannelPicker send={(m) => worldRef.current?.send(m)} />
          </div>
        </div>

        {/* ── menu ─────────────────────────────────────── */}
        <button className={`menu-toggle ${menuOpen ? "on" : ""}`} onClick={() => setMenuOpen((v) => !v)} aria-label="Menu">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
        {(freePoints > 0 || partyInvite || guildInvite) && <span className="menu-badge">!</span>}
        </button>
        <div className={`menu-row ${menuOpen ? "open" : ""}`} onClick={() => setMenuOpen(false)}>
          <button className={`menu-btn ${showInv ? "on" : ""}`} onClick={() => setShowInv((v) => !v)} title="Bag (I)" data-label="Bag">
            <ItemIcon type="armor" size={22} />
            <Hint k="I" pad="Start" />
          </button>
          <button className={`menu-btn ${showQuests ? "on" : ""}`} onClick={() => setShowQuests((v) => !v)} title="Quests (L)" data-label="Quests">
            <span className="q">!</span>
            <Hint k="L" pad="Select" />
            {bountyReady && <span className="menu-badge">!</span>}
          </button>
          <button className={`menu-btn ${showSkills ? "on" : ""}`} onClick={() => setShowSkills((v) => !v)} title="Skills (K)" data-label="Skills">
            <SkillIcon id={CLASSES[vitals.classId].skills[1].id} size={22} />
            {freePoints > 0 && <span className="menu-badge">{freePoints}</span>}
            <Hint k="K" />
          </button>
          <button className={`menu-btn ${showParty ? "on" : ""}`} onClick={() => { setShowParty((v) => !v); setShowGuild(false); }} title="Party finder (O)" data-label="Party">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="#fff">
              <circle cx="8" cy="8" r="3.4" />
              <circle cx="16.5" cy="9" r="2.8" />
              <path d="M2 19c0-3.3 2.7-6 6-6s6 2.7 6 6v1H2zM15 20v-1c0-1.7-.6-3.300-1.600-4.500.7-.300 1.400-.500 2.100-.500 2.800 0 5 2.200 5 5v1z" />
            </svg>
            {(partyInvite || partyAsk) && <span className="menu-badge">!</span>}
            <Hint k="O" />
          </button>
          <button
            className={`menu-btn ${showMusic ? "on" : ""}`}
            onClick={() => {
              setShowMusic((v) => !v);
              setShowParty(false);
              setShowGuild(false);
            }}
            title="Music (M)" data-label="Music"
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="#fff">
              <path d="M9 4.500 19 2.500v12.200a3 3 0 1 1-2-2.800V7.200l-6 1.200v8.300a3 3 0 1 1-2-2.800z" />
            </svg>
            <Hint k="M" />
          </button>
          <button className={`menu-btn ${showTailor ? "on" : ""}`} onClick={() => setShowTailor((v) => !v)} title="Tailor (T)" data-label="Tailor">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="#fff">
              <path d="M8.500 3 4 5.500 1.500 10l3.300 1.800L6 10.200V21h12V10.200l1.200 1.600L22.500 10 20 5.500 15.500 3a3.500 3.500 0 0 1-7 0z" />
            </svg>
            <Hint k="T" />
          </button>
          <button
            className="menu-btn"
            onClick={() => {
              setPanel(null);
              setPhoto(true);
            }}
            title="Photo mode (P)"
            data-label="Photo"
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round">
              <path d="M3 8h3.500l2-3h7l2 3H21v11H3z" />
              <circle cx="12" cy="13" r="3.600" />
            </svg>
            <Hint k="P" />
          </button>
          <button
            className={`menu-btn ${showGuild ? "on" : ""}`}
            onClick={() => {
              setShowGuild((v) => !v);
              setShowParty(false);
            }}
            title="Guild (G)" data-label="Guild"
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="#fff">
              <path d="M5 2h1.600v20H5z" />
              <path d="M7.500 3.500h11.500l-2.600 4 2.600 4H7.500z" />
            </svg>
            {(guildInvite || (guild && !guild.me.checkedIn && !guild.me.waitingForReset)) && <span className="menu-badge">!</span>}
            <Hint k="G" />
          </button>
          {fullscreen.supported && (
            <button className={`menu-btn ${fullscreen.on ? "on" : ""}`} onClick={fullscreen.toggle} title={fullscreen.on ? "Leave fullscreen" : "Fullscreen"} data-label="Fullscreen">
              <FullscreenIcon on={fullscreen.on} />
            </button>
          )}
          <button className={`menu-btn ${showMap ? "on" : ""}`} onClick={() => setShowMap((v) => !v)} title="World map (N)" data-label="Map">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round">
              <path d="M3 6.500 9 4l6 2.500L21 4v13.500L15 20l-6-2.500L3 20zM9 4v13.500M15 6.500V20" />
            </svg>
            <Hint k="N" />
          </button>
          <button className={`menu-btn cash-btn ${showCash && cashTab !== "friends" ? "on" : ""}`} onClick={() => (setCashTab(undefined), setShowCash((v) => !v))} title="Cash shop" data-label="Shop">
            <GemIcon size={22} />
            {dailyReady && <span className="menu-badge">!</span>}
          </button>
          <button
            className={`menu-btn ${showCash && cashTab === "friends" ? "on" : ""}`}
            onClick={() => (showCash && cashTab === "friends" ? setShowCash(false) : (setCashTab("friends"), setShowCash(true)))}
            title="Invite friends"
            data-label="Invite"
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="#fff" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="9" cy="8" r="3.500" />
              <path d="M2.500 20c.5-4 3-6 6.500-6s6 2 6.500 6" />
              <path d="M19 8v6m-3-3h6" />
            </svg>
          </button>
          <button className={`menu-btn ${rallyOpen ? "on" : ""}`} onClick={() => useStore.getState().setRallyOpen(rallyOpen ? null : "any")} title="Rally: your kart and the racing leaderboard" data-label="Rally">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 21V3M5 4h13l-2.500 4L18 12H5" />
              <path d="M9.500 4v8M14 4v8M5 8h11" strokeWidth="1.400" />
            </svg>
          </button>
          <button className={`menu-btn ${showAchieve ? "on" : ""}`} onClick={() => setShowAchieve((v) => !v)} title="Achievements (Y)" data-label="Titles">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="#fff">
              <path d="M6.500 3h11v5.500a5.500 5.500 0 0 1-11 0zM6.500 4.500H3c0 4 1.500 6 4.500 6.300M17.500 4.500H21c0 4-1.500 6-4.500 6.300M10 14h4l.800 4h-5.600zM7 19.500h10V22H7z" stroke="#fff" strokeWidth="1.200" strokeLinejoin="round" />
            </svg>
            <Hint k="Y" />
          </button>
          <button className={`menu-btn controls-btn ${showKeys ? "on" : ""}`} onClick={() => setShowKeys((v) => !v)} title="Controls (H)" data-label="Controls">
            <span className="q">?</span>
            <Hint k="H" />
          </button>
        </div>

        {/* ── top centre: things going on around you ───── */}
        {mapId === "midnight_plaza" && <Countdown mapId={mapId} />}
        <div className="hud-stack top">
          {mapId !== "midnight_plaza" && <Countdown mapId={mapId} />}
          <RaidBanner />
          {mapId === "housing" && <HomeBar world={worldRef.current} send={sendToWorld} me={vitals.name} />}
          <DerbyBanner mapId={mapId} me={vitals.name} onOpen={() => useStore.getState().setFishLogTab("derby")} />
          {!racing && <RaceQueueChip send={sendToWorld} />}
          {homeInvite && (
            <div className="invite-card">
              <span>
                <b>{homeInvite.from}</b> invited you to their home
              </span>
              <button
                className="shop-buy main"
                onClick={() => {
                  worldRef.current?.send({ type: "home_visit", ownerId: homeInvite.ownerId });
                  useStore.getState().setHomeInvite(null);
                }}
              >
                Visit
              </button>
              <button className="shop-buy" onClick={() => useStore.getState().setHomeInvite(null)}>
                Not now
              </button>
            </div>
          )}
          {partyInvite && (
            <div className="invite-card">
              <span>
                <b>{partyInvite}</b> invited you to a party
              </span>
              <button className="shop-buy main" onClick={() => worldRef.current?.acceptParty()}>
                Accept
              </button>
              <button
                className="shop-buy"
                onClick={() => {
                  worldRef.current?.send({ type: "party_decline" });
                  useStore.getState().setPartyInvite(null);
                }}
              >
                Decline
              </button>
            </div>
          )}
          {performances.length > 0 && (
            <div className="now-playing">
              {performances.map((p) => (
                <span key={p.sessionId}>
                  ♪ {p.by} is playing <b>{p.name}</b>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* ── the player the user clicked or tapped ── */}
        {picked && (
          <div
            className="player-card"
            style={{ left: Math.max(8, Math.min(window.innerWidth - 228, picked.x + 14)), top: Math.max(8, Math.min(window.innerHeight - 170, picked.y - 20)) }}
          >
            <button className="win-close" onClick={() => useStore.getState().setPicked(null)} aria-label="Close">
              ×
            </button>
            <b>{picked.name}</b>
            <small>
              Lv.{picked.level} {CLASS_LABELS[picked.classId as ClassId] ?? picked.classId}
              {picked.guild ? ` · ${picked.guild}` : ""}
            </small>
            {party?.members.some((m) => m.name === picked.name) ? (
              <span className="player-card-note">In your party</span>
            ) : (
              <button
                className="shop-buy main"
                onClick={() => {
                  worldRef.current?.send({ type: "party_invite", targetName: picked.name });
                  useStore.getState().setPicked(null);
                }}
              >
                Invite to party
              </button>
            )}
            {guild && !picked.guild && (
              <button
                className="shop-buy"
                onClick={() => {
                  worldRef.current?.send({ type: "guild_invite", targetName: picked.name });
                  useStore.getState().setPicked(null);
                }}
              >
                Invite to guild
              </button>
            )}
            <div className="player-card-row">
              <button
                className="shop-buy"
                onClick={() => {
                  worldRef.current?.send({ type: "home_invite", targetName: picked.name });
                  useStore.getState().setPicked(null);
                }}
              >
                Invite home
              </button>
              {!(mapId === "housing" && home?.ownerName === picked.name) && (
                <button
                  className="shop-buy"
                  onClick={() => {
                    worldRef.current?.send({ type: "home_visit", name: picked.name });
                    useStore.getState().setPicked(null);
                  }}
                >
                  Visit home
                </button>
              )}
            </div>
          </div>
        )}

        {/* ── bottom centre: loot, work and what E would do ── */}
        <div className="hud-stack bottom">
          <div className="loot-feed">
            {loot
              .filter((l) => Date.now() - l.at < 4000)
              .map((l) => (
                <div key={l.id} className={`loot-line r-${l.rarity}`}>
                  <span>Obtained</span> <b>{l.name}</b>
                  {l.qty > 1 && <i>×{l.qty}</i>}
                </div>
              ))}
          </div>
          {work?.kind === "gather" && (
            <div className="work-bar" key={work.startedAt}>
              <span>Mining {NODE_TYPES[(worldRef.current?.room?.state as any)?.nodes?.get(work.nodeId ?? "")?.type]?.name ?? "vein"}</span>
              <div className="work-track">
                <i style={{ animationDuration: `${work.ms}ms` }} />
              </div>
            </div>
          )}
          {work?.kind === "fish" && !dialogue && !fishFight && (
            <button className={`interact-prompt fish ${work.bite ? "bite" : ""}`} key={work.bite ? "bite" : "wait"} onClick={() => worldRef.current?.interactNearest()}>
              <Hint k="E" pad="LB" /> {work.bite ? "Reel in!" : "Waiting for a bite…"}
            </button>
          )}
          {hud.prompt && !dialogue && !shop && !station && !assistantWin && !work && (
            <button className="interact-prompt" onClick={() => worldRef.current?.interactNearest()}>
              <Hint k="E" pad="LB" /> {hud.prompt}
            </button>
          )}
        </div>

        {/* ── action bar ───────────────────────────────── */}
        <div className="action-dock">
          <div className="orb hp" title="Health">
            <div className="orb-fill" style={{ height: `${hpPct}%` }} />
            <div className="orb-gloss" />
            <div className="orb-text">
              <b>{Math.ceil(vitals.hp)}</b>
              <small>/{Math.ceil(vitals.maxHp)}</small>
            </div>
          </div>

          <div className="skill-cluster">
            <div className="ep-row" title="Energy">
              {Array.from({ length: 6 }, (_, i) => (
                <i key={i} className={i < epSegments ? "on" : ""} />
              ))}
            </div>
            <div className="hotbar">
              {skills.map((s, i) => {
                const cd = hud.cooldowns[i] ?? 0;
                const remaining = (cd * s.cooldownMs) / 1000;
                const locked = !skillUnlocked(s, vitals.level);
                const lacking = !locked && (s.spCost > vitals.sp || s.epCost > vitals.ep);
                return (
                  <button
                    key={s.id}
                    className={`hotkey ${s.kind} ${lacking ? "lacking" : ""} ${cd > 0 ? "cooling" : ""} ${locked ? "locked" : ""}`}
                    onClick={() => {
                      if (!longPressed.current) worldRef.current?.castSkill(i);
                      longPressed.current = false;
                    }}
                    {...skillPress}
                  >
                    <span className="hk-icon">
                      <SkillIcon id={s.id} size={30} />
                    </span>
                    {cd > 0 && (
                      <span className="hk-cd" style={{ ["--cd" as string]: `${cd * 360}deg` }}>
                        {remaining >= 1 ? Math.ceil(remaining) : ""}
                      </span>
                    )}
                    <Hint k={String(i + 1)} pad={PAD_SKILLS[i]} />
                    {locked && (
                      <span className="hk-lock">
                        <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                          <path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                          <rect x="3" y="7" width="10" height="7.5" rx="2" fill="currentColor" />
                        </svg>
                        Lv {s.unlockLevel}
                      </span>
                    )}
                    {!locked && (s.spCost > 0 || s.epCost > 0) && (
                      <span className="hk-cost">{s.spCost > 0 ? s.spCost : s.epCost}</span>
                    )}
                    <span className="tip">
                      <strong>{s.name}</strong>
                      <em>
                        {s.spCost > 0 && `${s.spCost} SP · `}
                        {s.epCost > 0 && `${s.epCost} EP · `}
                        {(s.cooldownMs / 1000).toFixed(1)}s cooldown
                      </em>
                      {s.description}
                      {locked && <span className="req bad">Unlocks at level {s.unlockLevel}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="orb sp" title="Spirit">
            <div className="orb-fill" style={{ height: `${Math.max(0, Math.min(100, vitals.sp))}%` }} />
            <div className="orb-gloss" />
            <div className="orb-text">
              <b>{Math.floor(vitals.sp)}</b>
              <small>SP</small>
            </div>
          </div>
        </div>

        <div className="xp-bar" title="Experience">
          <span style={{ width: `${xpPct}%` }} />
          <b>
            EXP {xpPct.toFixed(1)}%
          </b>
        </div>

        {/* ── chat ─────────────────────────────────────── */}
        <button className={`chat-toggle ${chatOpen ? "on" : ""}`} onClick={() => setChatOpen((v) => !v)} aria-label="Chat">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="#fff">
            <path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H10l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
          </svg>
        </button>
        <div className={`chat-panel ${chatOpen ? "open" : ""}`}>
          <div className="chat-tabs">
            {CHANNELS.map((c) => (
              <button key={c.id} className={channel === c.id ? "on" : ""} onClick={() => setChannel(c.id)}>
                {c.label}
              </button>
            ))}
          </div>
          <div className="chat-log">
            {chat.map((m, i) => (
              <div key={i} className={`line ch-${m.channel}`}>
                <span className="from">{m.from}</span>
                <span className="msg">{m.text}</span>
              </div>
            ))}
            <div ref={chatEnd} />
          </div>
          <div className="chat-input">
            <input
              ref={chatInput}
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") sendChat();
                if (e.key === "Escape") chatInput.current?.blur();
                e.stopPropagation();
              }}
              placeholder={inputMode === "kbm" ? "Press Enter to chat…" : "Say something…"}
              enterKeyHint="send"
            />
          </div>
        </div>

        {/* ── key legend ───────────────────────────────── */}
        {showKeys && inputMode === "pad" && !panel && !station && (
          <div className="key-legend">
            <div><kbd>L stick</kbd> Move <kbd>R stick</kbd> Camera</div>
            <div><kbd>A</kbd> Jump <kbd>LB</kbd> Talk / Travel</div>
            <div><kbd>X</kbd><kbd>Y</kbd><kbd>B</kbd><kbd>RB</kbd><kbd>RT</kbd> Skills</div>
            <div><kbd>LT</kbd> Mount <kbd>D-pad ↑↓</kbd> Zoom</div>
            <div><kbd>Start</kbd> Bag <kbd>Select</kbd> Quests</div>
            {(mapId === "housing" || (mapId === "guild_house" && guild && guild.me.role !== "member")) && (
              <div>
                <kbd>D-pad →←</kbd> Place / Break <kbd>L3</kbd> Pick block
              </div>
            )}
          </div>
        )}
        {showKeys && inputMode === "kbm" && !panel && !station && (
          <div className="key-legend">
            <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move</div>
            <div><kbd>Space</kbd> Jump</div>
            <div><kbd>Drag</kbd> Rotate camera</div>
            <div><kbd>Wheel</kbd> Zoom</div>
            <div><kbd>1</kbd>–<kbd>5</kbd> Skills</div>
            <div><kbd>E</kbd> Talk / Travel</div>
            <div><kbd>I</kbd> Bag <kbd>K</kbd> Skills</div>
            <div><kbd>O</kbd> Party <kbd>G</kbd> Guild <kbd>M</kbd> Music</div>
            <div><kbd>T</kbd> Tailor <kbd>N</kbd> Map</div>
            {progress.mounts.length > 0 && (
              <div>
                <kbd>V</kbd> Mount
              </div>
            )}
            {(mapId === "housing" || (mapId === "guild_house" && guild && guild.me.role !== "member")) && (
              <div>
                <kbd>F</kbd>/<kbd>G</kbd> Place / Break <kbd>R</kbd> Pick block
              </div>
            )}
          </div>
        )}

        {/* ── quest tracker ────────────────────────────── */}
        {(active.length > 0 || openBounties.length > 0) && !panel && !shop && (
          <div className="quest-tracker">
            {active.slice(0, 3).map((q) => {
              const prog = questProgress(q, quests[q.id], inventory);
              const ready = questReady(q, quests[q.id], inventory);
              return (
                <div key={q.id} className={`qt ${ready ? "ready" : ""}`}>
                  <b>{q.name}</b>
                  {ready ? (
                    <span className="qt-return">Return to {NPC_NAMES[turnInNpc(q)] ?? "the quest giver"}</span>
                  ) : (
                    q.objectives.map((o, i) => (
                      <span key={i} className={prog[i] >= objectiveTarget(o) ? "done" : ""}>
                        {objectiveLabel(o)} {objectiveTarget(o) > 1 && `${prog[i]}/${objectiveTarget(o)}`}
                      </span>
                    ))
                  )}
                </div>
              );
            })}
            {openBounties.length > 0 && (
              <button className={`qt qt-bounty ${bountyReady ? "ready" : ""}`} onClick={() => setShowBounty(true)}>
                <b>Bounties</b>
                {openBounties.map(({ d, have }) => (
                  <span key={d.id} className={have >= d.count ? "done" : ""}>
                    {d.label} {d.count > 1 && `${have}/${d.count}`}
                  </span>
                ))}
                {bountyReady && <span className="qt-return">Claim at Warden Pell</span>}
              </button>
            )}
          </div>
        )}

        {/* ── quest log ────────────────────────────────── */}
        {showQuests && !shop && !showSkills && !showParty && (
          <div className="bag-window quest-log">
            <div className="win-title">
              Quests
              <button className="win-close" onClick={() => setShowQuests(false)} aria-label="Close">
                ×
              </button>
            </div>
            <div className="ql-scroll custom-scroll">
              {active.length === 0 && <p className="ql-empty">No active quests. Look for a gold ! above someone's head in Solhaven.</p>}
              {active.map((q) => {
                const prog = questProgress(q, quests[q.id], inventory);
                const ready = questReady(q, quests[q.id], inventory);
                return (
                  <div key={q.id} className={`ql-quest ${ready ? "ready" : ""}`}>
                    <div className="ql-head">
                      <b>{q.name}</b>
                      <small>Lv.{q.level}</small>
                    </div>
                    <p>{q.summary}</p>
                    {q.objectives.map((o, i) => (
                      <div key={i} className={`ql-obj ${prog[i] >= objectiveTarget(o) ? "done" : ""}`}>
                        <span>{objectiveLabel(o)}</span>
                        <b>
                          {prog[i]}/{objectiveTarget(o)}
                        </b>
                      </div>
                    ))}
                    {ready && <div className="ql-return">Return to {NPC_NAMES[turnInNpc(q)]}</div>}
                    <RewardList quest={q} classId={vitals.classId} />
                  </div>
                );
              })}
              {shown
                .filter((q) => !quests[q.id] && (!q.requires || quests[q.requires]?.status === "done"))
                .map((q) => (
                  <div key={q.id} className="ql-quest avail">
                    <div className="ql-head">
                      <b>{q.name}</b>
                      <small className={questBlocker(q, quests, vitals.level, seasonNow) ? "bad" : ""}>Lv.{q.level}</small>
                    </div>
                    <p>Available from {NPC_NAMES[q.giver]}.</p>
                  </div>
                ))}
            </div>
            <div className="bag-footer">
              {doneCount} of {shown.length} completed
            </div>
          </div>
        )}

        {/* ── character & bag ──────────────────────────── */}
        {showInv && !shop && !showSkills && !showParty && (
          <div className="bag-window">
            <div className="win-title">
              Character
              <button className="win-close" onClick={() => setShowInv(false)} aria-label="Close">
                ×
              </button>
            </div>
            <div className="sheet">
              <div className="equip-col">
                {EQUIP_SLOTS.map((slot) => {
                  const id = equipment[slot];
                  const item = id ? ITEMS[id] : undefined;
                  const ench = progress.enchants[slot] || 0;
                  return (
                    <div key={slot} className="equip-row">
                      <button
                        className={`equip-slot ${item ? `filled r-${item.rarity}` : ""}`}
                        disabled={!item}
                        onClick={() => worldRef.current?.send({ type: "unequip", equipSlot: slot })}
                      >
                        <span className="equip-icon">
                          {item ? <ItemIcon item={item} size={26} /> : <SlotIcon slot={slot} classId={vitals.classId} size={22} />}
                        </span>
                        <span className="equip-text">
                          <small>
                            {slot}
                            {ench > 0 && <i className="ench">+{ench}</i>}
                          </small>
                          <b>{item?.name ?? "Empty"}</b>
                        </span>
                        {item && <ItemTip item={item} ench={ench} action="Click to unequip" />}
                      </button>
                      <button
                        className={`enchant-btn ${enchantSlot === slot ? "on" : ""}`}
                        disabled={!item}
                        title="Enchant this item"
                        onClick={() => setEnchantSlot((v) => (v === slot ? null : slot))}
                      >
                        ✦
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="stat-col">
                <div className="stat-head">
                  <b>{vitals.name}</b>
                  <small>
                    Lv.{vitals.level} {CLASSES[vitals.classId].name}
                  </small>
                </div>
                <div className="gear-score" title="The score of everything you have equipped, plus what enchants add. Some dungeons ask for a minimum.">
                  <span>Gear score</span>
                  <b>{gearScore(equipment, progress.enchants)}</b>
                </div>
                <Stat label="Attack" base={sheet.base.atk} bonus={sheet.gear.atk} />
                <Stat label="Defense" base={sheet.base.def} bonus={sheet.gear.def} />
                <Stat label="Max HP" base={sheet.base.maxHp} bonus={sheet.gear.hp} />
                <div className="stat">
                  <span>Crit</span>
                  <b>{Math.round(sheet.base.critChance * 100)}%</b>
                </div>
                {Object.entries(GEAR_GATES).map(([map, gate]) =>
                  gate ? (
                    <small key={map} className={`gear-gate ${gearScore(equipment, progress.enchants) >= gate.score ? "ok" : ""}`}>
                      {MAP_LABELS[map as keyof typeof MAP_LABELS]}: {gate.score} {gate.hard ? "required" : "recommended"}
                    </small>
                  ) : null
                )}
              </div>
            </div>
            {enchantSlot &&
              (() => {
                const item = ITEMS[equipment[enchantSlot] ?? ""];
                const level = progress.enchants[enchantSlot] || 0;
                const maxed = level >= maxEnchant(enchantSlot);
                const cost = enchantCost(level, item);
                const dust = inventory.reduce((n, s) => (s.itemId === ENCHANT_DUST ? n + s.qty : n), 0);
                const spend = useCharges ? usefulCharges(level, progress.enchantCharges) : 0;
                const chance = enchantChance(level, spend);
                const blocker = enchantBlocker(enchantSlot, equipment, progress.enchants, shards, inventory);
                const cores = inventory.reduce((n, s) => (s.itemId === ENCHANT_MATERIAL ? n + s.qty : n), 0);
                const now = enchantBonus(item, level);
                const next = enchantBonus(item, level + 1);
                const gains = (["atk", "def", "hp"] as const).filter((k) => next[k] > now[k]).map((k) => `${k.toUpperCase()} +${next[k] - now[k]}`);
                return (
                  <div className="enchant-panel">
                    <div className="enchant-head">
                      <b>
                        Enchant {item?.name ?? enchantSlot} <i className="ench">+{level}</i>
                        {!maxed && <> → <i className="ench">+{level + 1}</i></>}
                      </b>
                      <small>
                        The enchant belongs to this item and goes with it. Better gear costs more to enchant. {enchantSlot === "weapon" || enchantSlot === "chest" ? "Goes to +10." : "Goes to +5."}
                      </small>
                      <button className="shop-buy" onClick={() => setEnchantSlot(null)}>
                        Back to bag
                      </button>
                    </div>
                    {maxed ? (
                      <span className="enchant-note">This item is fully enchanted.</span>
                    ) : (
                      <div className="enchant-row">
                        <span className={shards < cost.shards ? "bad" : ""}>
                          <i className="shard-gem" /> {cost.shards}
                        </span>
                        <span className={cores < cost.cores ? "bad" : ""}>
                          <ItemIcon item={ITEMS[ENCHANT_MATERIAL]} size={16} /> {cores}/{cost.cores} Shard Cores
                        </span>
                        {cost.dust > 0 && (
                          <span className={dust < cost.dust ? "bad" : ""}>
                            <ItemIcon item={ITEMS[ENCHANT_DUST]} size={16} /> {dust}/{cost.dust} Dust
                          </span>
                        )}
                        <span className="gain">{gains.join(" · ") || "No stats to raise"}</span>
                        <button
                          className="shop-buy main"
                          disabled={!!blocker || mapId !== "solhaven"}
                          onClick={() => worldRef.current?.send({ type: "enchant", equipSlot: enchantSlot, charges: spend })}
                        >
                          Enchant · {chance}%
                        </button>
                      </div>
                    )}
                    {!maxed && (enchantChance(level) < 100 || progress.enchantCharges > 0) && (
                      <div className="enchant-odds">
                        <span>
                          {enchantChance(level) < 100
                            ? `${enchantChance(level)}% to succeed. A miss keeps the item at +${level}, uses the materials and banks a charge.`
                            : "This step always succeeds."}
                        </span>
                        {usefulCharges(level, progress.enchantCharges) > 0 ? (
                          <label>
                            <input type="checkbox" checked={useCharges} onChange={(e) => setUseCharges(e.target.checked)} /> Spend{" "}
                            {usefulCharges(level, progress.enchantCharges)} of {progress.enchantCharges} charges (+{usefulCharges(level, progress.enchantCharges)}%)
                          </label>
                        ) : (
                          <em>{progress.enchantCharges} charges banked</em>
                        )}
                      </div>
                    )}
                    {!maxed && (mapId !== "solhaven" || blocker) && (
                      <span className="enchant-note bad">{mapId !== "solhaven" ? "Enchanting is only possible in town" : blocker}</span>
                    )}
                  </div>
                );
              })()}
            {!enchantSlot && (
            <div className="bag-grid">
              {Array.from({ length: Math.max(BAG_SLOTS, inventory.length) }, (_, i) => {
                const slot = inventory[i];
                const item = slot ? ITEMS[slot.itemId] : undefined;
                if (!slot) return <div key={i} className="bag-slot empty" />;
                const canUse = item?.type === "consumable" || item?.type === "mount";
                const blocker = item?.slot ? equipBlocker(item, vitals.classId, vitals.level) : null;
                const canEquip = !!item?.slot && !blocker;
                const worn = item?.slot ? ITEMS[equipment[item.slot] ?? ""] : undefined;
                const dustOut = dismantleYield(item, slot?.enchant ?? 0);
                if (dismantling)
                  return (
                    <button
                      key={`${slot.itemId}-${i}`}
                      className={`bag-slot r-${item?.rarity ?? "common"} ${dustOut ? "" : "locked"} ${armed === i ? "armed" : ""}`}
                      disabled={!dustOut}
                      onClick={() => {
                        if (armed !== i) return setArmed(i);
                        worldRef.current?.send({ type: "dismantle", slot: i, itemId: slot.itemId });
                        setArmed(null);
                      }}
                    >
                      <ItemIcon item={item} size={30} />
                      {slot.qty > 1 && <span className="qty">{slot.qty}</span>}
                      {(slot.enchant ?? 0) > 0 && <span className="bag-ench">+{slot.enchant}</span>}
                      {armed === i && <span className="armed-tag">Sure?</span>}
                      {item && <ItemTip item={item} ench={slot.enchant ?? 0} action={dustOut ? (armed === i ? `Click again to destroy it for ${dustOut} dust` : `Dismantle for ${dustOut} Prism Dust`) : "Can't be dismantled"} />}
                    </button>
                  );
                return (
                  <button
                    key={`${slot.itemId}-${i}`}
                    className={`bag-slot r-${item?.rarity ?? "common"} ${blocker ? "locked" : ""}`}
                    onClick={() => {
                      if (canUse) worldRef.current?.send({ type: "use_item", slot: i });
                      else if (item?.slot) worldRef.current?.send({ type: "equip", slot: i });
                    }}
                  >
                    <ItemIcon item={item} size={30} />
                    {slot.qty > 1 && <span className="qty">{slot.qty}</span>}
                    {(slot.enchant ?? 0) > 0 && <span className="bag-ench">+{slot.enchant}</span>}
                    {item && (
                      <ItemTip
                        item={item}
                        ench={slot.enchant ?? 0}
                        versusEnch={item.slot ? progress.enchants[item.slot] || 0 : 0}
                        versus={item.slot ? (worn ?? null) : undefined}
                        blocker={blocker}
                        action={item.type === "mount" ? "Click to learn this mount" : canUse ? "Click to use" : canEquip ? "Click to equip" : undefined}
                      />
                    )}
                  </button>
                );
              })}
            </div>
            )}
            {dismantling && !enchantSlot && (
              <p className="enchant-note dismantle-note">Dismantling destroys the item for Prism Dust. Click a piece of gear, then click it again to confirm.</p>
            )}
            <div className="bag-footer">
              <i className="shard-gem" /> {shards.toLocaleString()} shards
              {!enchantSlot && (
                <button
                  className={`shop-buy dismantle-toggle ${dismantling ? "main" : ""}`}
                  onClick={() => {
                    setDismantling((d) => !d);
                    setArmed(null);
                  }}
                >
                  {dismantling ? "Done dismantling" : "Dismantle"}
                </button>
              )}
              <span className="bag-count">
                {inventory.length} / 40
              </span>
            </div>
          </div>
        )}

        {/* ── skills ───────────────────────────────────── */}
        {showSkills && !shop && (
          <div className="bag-window skills-window">
            <div className="win-title">
              Skills
              <span className={`sk-points ${freePoints > 0 ? "has" : ""}`}>
                {freePoints} point{freePoints === 1 ? "" : "s"}
              </span>
              <button className="win-close" onClick={() => setShowSkills(false)} aria-label="Close">
                ×
              </button>
            </div>
            <div className="sk-list">
              {(CLASSES[vitals.classId]?.skills || []).map((base, i) => {
                const extra = progress.skillRanks[base.id] || 0;
                const rank = skillRank(progress.skillRanks, base.id);
                const blocker = skillUpgradeBlocker(vitals.classId, base.id, vitals.level, progress.skillRanks);
                const locked = vitals.level < base.unlockLevel;
                const preview = rank < MAX_SKILL_RANK ? rankUpPreview(base, extra) : [];
                return (
                  <div key={base.id} className={`sk-row ${locked ? "locked" : ""}`}>
                    <span className={`sk-icon ${base.kind}`}>
                      <SkillIcon id={base.id} size={28} />
                      <kbd>{i + 1}</kbd>
                    </span>
                    <span className="sk-text">
                      <b>{base.name}</b>
                      <span className="sk-pips">
                        {Array.from({ length: MAX_SKILL_RANK }, (_, p) => (
                          <i key={p} className={p < rank && !locked ? "on" : ""} />
                        ))}
                        <small>{locked ? `Unlocks at level ${base.unlockLevel}` : `Rank ${rank}`}</small>
                      </span>
                      <span className="sk-desc">{base.description}</span>
                      {!locked && preview.length > 0 && <span className="sk-next">Next: {preview.join(" · ")}</span>}
                    </span>
                    <button
                      className="shop-buy main"
                      disabled={!!blocker}
                      title={blocker ?? "Spend 1 skill point"}
                      onClick={() => worldRef.current?.send({ type: "skill_upgrade", skillId: base.id })}
                    >
                      {rank >= MAX_SKILL_RANK ? "Max" : "Upgrade"}
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="sk-foot">You earn 1 skill point per level. Each rank adds damage or effect and trims the cooldown.</div>
            <div className="shop-head life-head">
              Life skills{" "}
              <small>
                Veins today: {gatheredToday} / {GATHER_DAILY_CAP} · Fish today: {fishToday} / {FISH_DAILY_CAP}
              </small>
              <button className="life-log-btn" onClick={() => useStore.getState().setFishLogTab("log")}>
                Fish Log (U)
              </button>
            </div>
            <div className="life-skills">{(Object.keys(PROFESSIONS) as ProfessionId[]).map(lifeSkill)}</div>
          </div>
        )}

        {/* ── party finder ─────────────────────────────── */}
        {showParty && !shop && (
          <div className="bag-window party-window">
            <div className="win-title">
              Party Finder
              <button className="win-close" onClick={() => setShowParty(false)} aria-label="Close">
                ×
              </button>
            </div>
            {partyInvite && (
              <div className="pf-invite">
                <span>
                  <b>{partyInvite}</b> invited you to a party
                </span>
                <button className="shop-buy main" onClick={() => worldRef.current?.acceptParty()}>
                  Accept
                </button>
                <button
                  className="shop-buy"
                  onClick={() => {
                    worldRef.current?.send({ type: "party_decline" });
                    useStore.getState().setPartyInvite(null);
                  }}
                >
                  Decline
                </button>
              </div>
            )}
            {partyAsk && Date.now() - partyAsk.at < 120_000 && (
              <div className="pf-invite">
                <span>
                  <b>{partyAsk.from}</b> (Lv.{partyAsk.level} {CLASSES[partyAsk.classId]?.name}) wants to join
                </span>
                <button
                  className="shop-buy main"
                  onClick={() => {
                    worldRef.current?.send({ type: "party_invite", targetName: partyAsk.from });
                    useStore.getState().setPartyAsk(null);
                  }}
                >
                  Invite
                </button>
                <button className="shop-buy" onClick={() => useStore.getState().setPartyAsk(null)}>
                  Not now
                </button>
              </div>
            )}
            <div className="pf-section">
              <div className="shop-head">
                Your party <small>{party ? `${party.members.length} / 4` : "You are not in a party"}</small>
              </div>
              {party && (
                <div className="pf-roster">
                  {party.members.map((m) => {
                    const isMe = m.characterId === myCharId;
                    const lead = party.leader === myCharId;
                    const elsewhere = m.online && (m.mapId !== mapId || (m.channel ?? null) !== useStore.getState().channel);
                    return (
                      <div key={m.characterId} className={`pf-mate ${m.online ? "" : "offline"}`}>
                        <span className={`slot-emblem cls-${m.classId}`}>{CLASSES[m.classId]?.name[0]}</span>
                        <span className="pf-who">
                          <b>
                            {party.leader === m.characterId && <i className="pfr-crown">♛</i>}
                            {m.name}
                            {isMe && " (you)"}
                          </b>
                          <small>
                            Lv.{m.level} {CLASSES[m.classId]?.name} ·{" "}
                            {m.online ? (MAP_LABELS[m.mapId as keyof typeof MAP_LABELS] ?? m.mapId) + (m.channel ? ` Ch ${m.channel}` : "") : "Offline"}
                          </small>
                        </span>
                        {!isMe && elsewhere && (
                          <button className="shop-buy" onClick={() => worldRef.current?.send({ type: "party_goto", characterId: m.characterId })}>
                            Go to
                          </button>
                        )}
                        {!isMe && lead && (
                          <button className="shop-buy" onClick={() => worldRef.current?.send({ type: "party_promote", characterId: m.characterId })}>
                            Lead
                          </button>
                        )}
                        {!isMe && lead && (
                          <button className="shop-buy" onClick={() => worldRef.current?.send({ type: "party_kick", characterId: m.characterId })}>
                            Remove
                          </button>
                        )}
                        {isMe && (
                          <button className="shop-buy" onClick={() => worldRef.current?.send({ type: "party_leave" })}>
                            Leave
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="pf-form">
                <input value={inviteName} onChange={(e) => setInviteName(e.target.value)} placeholder="Invite by character name" maxLength={24} />
                <button
                  className="shop-buy"
                  disabled={!inviteName.trim()}
                  onClick={() => {
                    worldRef.current?.send({ type: "party_invite", targetName: inviteName.trim() });
                    setInviteName("");
                  }}
                >
                  Invite
                </button>
              </div>
            </div>
            <div className="pf-section">
              <div className="shop-head">
                Looking for group <small>Listings last 15 minutes</small>
              </div>
              <div className="pf-form">
                <select value={lfgActivity} onChange={(e) => setLfgActivity(e.target.value)}>
                  {LFG_ACTIVITIES.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
                <input value={lfgNote} onChange={(e) => setLfgNote(e.target.value)} placeholder="Note (optional)" maxLength={80} />
                <button className="shop-buy main" onClick={() => worldRef.current?.send({ type: "lfg_post", activity: lfgActivity, note: lfgNote })}>
                  {myListing ? "Update" : "Post"}
                </button>
                {myListing && (
                  <button className="shop-buy" onClick={() => worldRef.current?.send({ type: "lfg_remove" })}>
                    Remove
                  </button>
                )}
              </div>
              <div className="pf-list">
                {lfg.length === 0 && <p className="ql-empty">Nobody is looking for a group right now. Post a listing to be the first.</p>}
                {lfg.map((l) => {
                  const mine = l.name === vitals.name;
                  return (
                    <div key={l.characterId} className={`pf-row ${mine ? "mine" : ""}`}>
                      <span className="pf-who">
                        <b>{l.name}</b>
                        <small>
                          Lv.{l.level} {CLASSES[l.classId]?.name}
                        </small>
                      </span>
                      <span className="pf-what">
                        <b>{l.activity}</b>
                        <small>{l.note || (MAP_LABELS[l.mapId as keyof typeof MAP_LABELS] ? `In ${MAP_LABELS[l.mapId as keyof typeof MAP_LABELS]}` : "")}</small>
                      </span>
                      {mine ? (
                        <small className="pf-tag">Your listing</small>
                      ) : party?.members.some((m) => m.characterId === l.characterId) ? (
                        <small className="pf-tag">In your party</small>
                      ) : (
                        <span className="pf-acts">
                          <button className="shop-buy main" onClick={() => worldRef.current?.send({ type: "party_ask", characterId: l.characterId })}>
                            Ask to join
                          </button>
                          {(!party || party.leader === myCharId) && (
                            <button className="shop-buy" onClick={() => worldRef.current?.send({ type: "party_invite", targetName: l.name })}>
                              Invite
                            </button>
                          )}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ── guild ────────────────────────────────────── */}
        {showGuild && !shop && (
          <div className="bag-window party-window guild-window">
            <div className="win-title">
              {guild ? guild.name : "Guild"}
              <button className="win-close" onClick={() => setShowGuild(false)} aria-label="Close">
                ×
              </button>
            </div>
            {!guild && guildInvite && (
              <div className="pf-invite">
                <span>
                  <b>{guildInvite.from}</b> invited you to <b>{guildInvite.guildName}</b>
                </span>
                <button className="shop-buy main" onClick={() => worldRef.current?.send({ type: "guild_accept" })}>
                  Join
                </button>
                <button
                  className="shop-buy"
                  onClick={() => {
                    worldRef.current?.send({ type: "guild_decline" });
                    useStore.getState().setGuildInvite(null);
                  }}
                >
                  Decline
                </button>
              </div>
            )}
            {!guild &&
              (() => {
                const nameBlocker = guildName.trim() ? guildNameBlocker(guildName) : null;
                const poor = shards < GUILD_CREATE_COST;
                return (
                  <div className="pf-section">
                    <div className="shop-head">
                      Found a guild <small>You are not in a guild</small>
                    </div>
                    <p className="guild-blurb">
                      A guild gives you a shared roster, a chat channel that reaches every map, and a tag over your name. Anyone can found one, alone
                      if they like.
                    </p>
                    <div className="pf-form">
                      <input value={guildName} onChange={(e) => setGuildName(e.target.value)} placeholder="Guild name" maxLength={20} />
                      <button
                        className="shop-buy main"
                        disabled={!guildName.trim() || !!nameBlocker || poor}
                        onClick={() => worldRef.current?.send({ type: "guild_create", name: guildName.trim() })}
                      >
                        Found for {GUILD_CREATE_COST} shards
                      </button>
                    </div>
                    {(nameBlocker || poor) && <p className="enchant-note bad">{nameBlocker ?? `You have ${shards} of the ${GUILD_CREATE_COST} shards needed`}</p>}
                  </div>
                );
              })()}
            {guild &&
              (() => {
                const me = guild.me;
                const span = guild.xpNext == null ? 1 : guild.xpNext - guild.xpFloor;
                const xpPct = guild.xpNext == null ? 100 : Math.min(100, ((guild.xp - guild.xpFloor) / span) * 100);
                const resetH = Math.max(1, Math.ceil(msToGuildReset(Date.now()) / 3_600_000));
                const donateBlocker = donationBlocker(GUILD_DONATION_STEP, shards, me.donatedToday, me.waitingForReset);
                const onlineCount = guild.members.filter((m) => m.online).length;
                return (
                  <>
                    <div className="guild-head">
                      <div className="guild-level">
                        <small>Level</small>
                        <b>{guild.level}</b>
                      </div>
                      <div className="guild-meta">
                        <div className="guild-xp" title="Guild experience">
                          <i style={{ width: `${xpPct}%` }} />
                          <span>{guild.xpNext == null ? "Max level" : `${guild.xp - guild.xpFloor} / ${span} XP`}</span>
                        </div>
                        <div className="guild-stats">
                          <span>
                            <i className="shard-gem" /> {guild.funds.toLocaleString()} in the guild fund
                          </span>
                          <span>
                            {guild.members.length} / {GUILD_MAX_MEMBERS} members · {onlineCount} online
                          </span>
                        </div>
                      </div>
                    </div>

                    {noticeDraft == null ? (
                      <div className="guild-notice">
                        <span>{guild.notice || (canInvite(me.role) ? "No notice yet. Write one for your members." : "No notice from the officers yet.")}</span>
                        {canInvite(me.role) && (
                          <button className="shop-buy" onClick={() => setNoticeDraft(guild.notice)}>
                            Edit
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="pf-form">
                        <input value={noticeDraft} onChange={(e) => setNoticeDraft(e.target.value)} placeholder="Guild notice" maxLength={GUILD_NOTICE_MAX} autoFocus />
                        <button
                          className="shop-buy main"
                          onClick={() => {
                            worldRef.current?.send({ type: "guild_notice", text: noticeDraft });
                            setNoticeDraft(null);
                          }}
                        >
                          Save
                        </button>
                        <button className="shop-buy" onClick={() => setNoticeDraft(null)}>
                          Cancel
                        </button>
                      </div>
                    )}

                    <div className="pf-section">
                      <div className="shop-head">
                        Guild Hall{" "}
                        <small>
                          Plot {guildPlotSize(guild.level)} × {guildPlotSize(guild.level)}
                          {guildPlotSize(guild.level) < GUILD_PLOT_MAX ? " · grows with guild level" : ""}
                        </small>
                      </div>
                      <div className="guild-daily">
                        <button
                          className="shop-buy main"
                          disabled={mapId === "guild_house"}
                          onClick={() => {
                            worldRef.current?.send({ type: "guild_house" });
                            setShowGuild(false);
                          }}
                        >
                          {mapId === "guild_house" ? "You are in the hall" : "Enter the hall"}
                        </button>
                        <small>{me.role === "member" ? "Leader and officers build here" : "You can build here: F places, G breaks"}</small>
                      </div>
                    </div>

                    <div className="pf-section">
                      <div className="shop-head">
                        Daily <small>Resets in about {resetH}h</small>
                      </div>
                      {me.waitingForReset ? (
                        <p className="enchant-note">New members can check in and donate after the next daily reset.</p>
                      ) : (
                        <div className="guild-daily">
                          <button className="shop-buy main" disabled={me.checkedIn} onClick={() => worldRef.current?.send({ type: "guild_checkin" })}>
                            {me.checkedIn ? "Checked in today" : "Check in"}
                          </button>
                          <button
                            className="shop-buy"
                            disabled={!!donateBlocker}
                            title={donateBlocker ?? undefined}
                            onClick={() => worldRef.current?.send({ type: "guild_donate", amount: GUILD_DONATION_STEP })}
                          >
                            Donate {GUILD_DONATION_STEP} shards
                          </button>
                          <small>
                            Donated today: {me.donatedToday} / {GUILD_DONATION_DAILY_CAP}
                          </small>
                        </div>
                      )}
                    </div>

                    <div className="pf-section">
                      <div className="shop-head">
                        Roster <small>Your rank: {ROLE_LABELS[me.role]}</small>
                      </div>
                      <div className="pf-list guild-roster">
                        {guild.members.map((m) => {
                          const mine = m.name === vitals.name;
                          const manage = !mine && canManage(me.role, m.role);
                          return (
                            <div key={m.characterId} className={`pf-row ${mine ? "mine" : ""} ${m.online ? "" : "offline"}`}>
                              <i className={`guild-dot ${m.online ? "on" : ""}`} title={m.online ? "Online" : "Offline"} />
                              <span className="pf-who">
                                <b>{m.name}</b>
                                <small>
                                  Lv.{m.level} {CLASSES[m.classId as ClassId]?.name}
                                </small>
                              </span>
                              <span className="pf-what">
                                <b className={`role-${m.role}`}>{ROLE_LABELS[m.role]}</b>
                                <small>
                                  {m.contribution} contribution
                                  {m.online && m.mapId ? ` · ${MAP_LABELS[m.mapId as keyof typeof MAP_LABELS] ?? "Away"}` : ""}
                                </small>
                              </span>
                              {me.role === "leader" && !mine && (
                                <>
                                  <button
                                    className="shop-buy"
                                    onClick={() =>
                                      worldRef.current?.send({ type: "guild_role", characterId: m.characterId, role: m.role === "officer" ? "member" : "officer" })
                                    }
                                  >
                                    {m.role === "officer" ? "Demote" : "Promote"}
                                  </button>
                                  {m.role === "officer" && (
                                    <button
                                      className="shop-buy"
                                      title="Hand the guild over. You become an officer."
                                      onClick={() => worldRef.current?.send({ type: "guild_role", characterId: m.characterId, role: "leader" })}
                                    >
                                      Make leader
                                    </button>
                                  )}
                                </>
                              )}
                              {manage && (
                                <button className="shop-buy danger" onClick={() => worldRef.current?.send({ type: "guild_kick", characterId: m.characterId })}>
                                  Remove
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pf-form guild-foot">
                      {canInvite(me.role) && (
                        <>
                          <input
                            value={guildInviteName}
                            onChange={(e) => setGuildInviteName(e.target.value)}
                            placeholder="Invite a player by name (any map)"
                            maxLength={24}
                          />
                          <button
                            className="shop-buy main"
                            disabled={!guildInviteName.trim()}
                            onClick={() => {
                              worldRef.current?.send({ type: "guild_invite", targetName: guildInviteName.trim() });
                              setGuildInviteName("");
                            }}
                          >
                            Invite
                          </button>
                        </>
                      )}
                      {!canInvite(me.role) && <span className="guild-spacer" />}
                      {confirmLeave ? (
                        <>
                          <button
                            className="shop-buy danger"
                            onClick={() => {
                              worldRef.current?.send({ type: "guild_leave" });
                              setConfirmLeave(false);
                            }}
                          >
                            {guild.members.length === 1 ? "Yes, disband" : "Yes, leave"}
                          </button>
                          <button className="shop-buy" onClick={() => setConfirmLeave(false)}>
                            Stay
                          </button>
                        </>
                      ) : (
                        <button className="shop-buy" onClick={() => setConfirmLeave(true)}>
                          {guild.members.length === 1 ? "Disband" : "Leave"}
                        </button>
                      )}
                    </div>
                  </>
                );
              })()}
          </div>
        )}

        {/* ── music ────────────────────────────────────── */}
        {showMusic &&
          !shop &&
          (() => {
            const parsed = parseScore(scoreText.trim());
            const saved = progress.scores[scoreSlot];
            const dirty = !saved || saved.text !== scoreText.trim() || saved.name !== (scoreName.trim() || "Untitled");
            const instrument = CLASS_INSTRUMENT[vitals.classId] ?? "lute";
            const performingNow = performances.some((p) => p.by === vitals.name);
            const stopPreview = () => {
              preview.current?.stop();
              preview.current = null;
            };
            return (
              <div className="bag-window party-window music-window">
                <div className="win-title">
                  Music
                  <button className="win-close" onClick={() => setShowMusic(false)} aria-label="Close">
                    ×
                  </button>
                </div>
                <div className="music-top">
                  {lifeSkill("music")}
                  <div className="music-meta">
                    <span>
                      Instrument: <b>{INSTRUMENT_NAMES[instrument]}</b>
                    </span>
                    <span>
                      Music XP today: {musicToday} / {MUSIC_DAILY_XP}
                    </span>
                  </div>
                </div>
                <div className="music-slots">
                  {progress.scores.map((sc, i) => (
                    <button key={i} className={`music-slot ${i === scoreSlot ? "on" : ""} ${sc ? "" : "empty"}`} onClick={() => setScoreSlot(i)}>
                      <small>Slot {i + 1}</small>
                      <b>{sc?.name ?? "Empty"}</b>
                    </button>
                  ))}
                </div>
                <div className="pf-form">
                  <input value={scoreName} onChange={(e) => setScoreName(e.target.value)} placeholder="Name of the piece" maxLength={SCORE_NAME_MAX} />
                  <select
                    value=""
                    onChange={(e) => {
                      const ex = EXAMPLE_SCORES[Number(e.target.value)];
                      if (ex) {
                        setScoreName(ex.name);
                        setScoreText(ex.text);
                      }
                    }}
                  >
                    <option value="">Load an example…</option>
                    {EXAMPLE_SCORES.map((ex, i) => (
                      <option key={ex.name} value={i}>
                        {ex.name}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  className="music-score"
                  value={scoreText}
                  onChange={(e) => setScoreText(e.target.value.toUpperCase())}
                  placeholder="P5 S2 E5 D5 C5 D5 | E5 E5 S3 E5"
                  maxLength={SCORE_MAX_LENGTH}
                  spellCheck={false}
                  rows={3}
                />
                <div className={`music-status ${scoreText.trim() && parsed.error ? "bad" : ""}`}>
                  <span>
                    {!scoreText.trim()
                      ? "Type notes to begin."
                      : (parsed.error ?? `${parsed.notes.length} notes · ${(parsed.durationMs / 1000).toFixed(1)}s`)}
                  </span>
                  <span>
                    {scoreText.length} / {SCORE_MAX_LENGTH}
                  </span>
                </div>
                <div className="music-actions">
                  <button
                    className="shop-buy"
                    disabled={!!parsed.error}
                    onClick={() => {
                      stopPreview();
                      preview.current = playScore(parsed, instrument);
                    }}
                  >
                    Preview
                  </button>
                  <button className="shop-buy" onClick={stopPreview}>
                    Stop preview
                  </button>
                  <button
                    className="shop-buy"
                    disabled={!!parsed.error || !dirty}
                    onClick={() => worldRef.current?.send({ type: "score_save", slot: scoreSlot, name: scoreName.trim(), text: scoreText.trim() })}
                  >
                    {dirty ? "Save to slot" : "Saved"}
                  </button>
                  {saved && (
                    <button
                      className="shop-buy danger"
                      onClick={() => {
                        worldRef.current?.send({ type: "score_delete", slot: scoreSlot });
                        setScoreName("");
                        setScoreText("");
                      }}
                    >
                      Clear slot
                    </button>
                  )}
                  <span className="guild-spacer" />
                  {performingNow ? (
                    <button className="shop-buy main" onClick={() => worldRef.current?.send({ type: "perform_stop" })}>
                      Stop performing
                    </button>
                  ) : (
                    <button
                      className="shop-buy main"
                      disabled={!saved || dirty}
                      title={!saved || dirty ? "Save the piece first" : "Everyone nearby will hear it"}
                      onClick={() => {
                        stopPreview();
                        worldRef.current?.send({ type: "perform", slot: scoreSlot });
                      }}
                    >
                      Perform
                    </button>
                  )}
                </div>
                <div className="music-help">
                  <span>
                    <b>C D E F G A B</b> notes, <b>#</b> sharp, a digit sets the octave (<b>C5</b>)
                  </span>
                  <span>
                    <b>R</b> rest · <b>S1–S4</b> note length · <b>V1–V9</b> loudness
                  </span>
                  <span>
                    <b>P1–P9</b> speed · <b>M0–M3</b> motion · spaces and <b>|</b> are ignored
                  </span>
                  <span>Stand still to perform. A finished piece pays Music XP once a day.</span>
                </div>
              </div>
            );
          })()}

        {showTailor && <Tailor world={worldRef.current} outfit={look?.outfit ?? 0} onClose={() => setShowTailor(false)} />}
        {showCash && <CashShop key={cashTab ?? "shop"} initialTab={cashTab} send={sendToWorld} tryOn={(ids) => worldRef.current?.setTryOn(ids)} onClose={() => setShowCash(false)} />}
        {showBounty && <Bounties send={sendToWorld} onClose={() => setShowBounty(false)} />}
        {fishLogTab && <FishLogWindow send={sendToWorld} mapId={mapId} onClose={() => useStore.getState().setFishLogTab(null)} />}
        <FishingGame send={sendToWorld} />
        <CatchCard />
        {racing && <RaceHud world={worldRef.current} hud={hud} touch={inputMode === "touch"} />}
        {rallyOpen && !racing && <RallyWindow send={sendToWorld} mapId={mapId} onClose={() => useStore.getState().setRallyOpen(null)} />}
        {showAchieve && <Achievements send={sendToWorld} level={vitals.level} onClose={() => setShowAchieve(false)} />}
        <AchievementBanner onOpen={() => setShowAchieve(true)} />
        {savingAccount && <SaveAccount onClose={() => setSavingAccount(false)} />}
        {showMap && <WorldMap here={mapId} subtitles={MAP_SUBTITLES} gearScore={gearScore(equipment, progress.enchants)} onClose={() => setShowMap(false)} />}

        {/* ── building: a chip to start, then the build bar ── */}
        {(home?.mine || (mapId === "guild_house" && guild && guild.me.role !== "member")) &&
          (buildMode ? (
            <BuildBar world={worldRef.current} touch={inputMode === "touch"} />
          ) : (
            <button className="build-chip" onClick={() => worldRef.current?.setBuildMode(true)} title="Build with the mouse">
              <span>
                <small>Homestead</small>
                <b>Build mode</b>
              </span>
              <Hint k="C" />
            </button>
          ))}

        {/* ── apprentice ───────────────────────────────── */}
        {assistantWin &&
          progress.assistant &&
          (() => {
            const a = progress.assistant;
            const send = (m: Parameters<World["send"]>[0]) => worldRef.current?.send(m);
            const active = assistantActive(a, clock);
            const daysLeft = Math.max(0, Math.ceil((a.hiredUntil - clock) / 86_400_000));
            const cl = closenessLevel(a.closeness);
            const into = cl >= CLOSENESS_MAX_LEVEL ? CLOSENESS_PER_LEVEL : a.closeness % CLOSENESS_PER_LEVEL;
            const itemMs = assistantItemMs(a.closeness);
            const job = a.job;
            const jobRecipe = job ? RECIPES[job.recipeId] : undefined;
            const jobLeft = job ? Math.max(0, job.finishAt - clock) : 0;
            const jobPct = job ? Math.min(100, ((clock - job.startedAt) / Math.max(1, job.finishAt - job.startedAt)) * 100) : 0;
            const span = (ms: number) => {
              const s = Math.ceil(ms / 1000);
              return s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` : s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`;
            };
            const xp = progress.professions.smithing ?? 0;
            return (
              <div className="bag-window party-window forge-window">
                <div className="win-title">
                  {ASSISTANT_NAME}
                  <button className="win-close" onClick={() => useStore.getState().setAssistantWin(null)} aria-label="Close">
                    ×
                  </button>
                </div>

                <div className="asst-head">
                  <div className="asst-card">
                    <small>Contract</small>
                    <b className={active ? "" : "bad"}>{active ? `${daysLeft} day${daysLeft === 1 ? "" : "s"} left` : "Run out"}</b>
                    <button className="shop-buy" disabled={shards < ASSISTANT_UPKEEP} onClick={() => send({ type: "assistant_renew" })}>
                      Add 30 days · <i className="shard-gem" /> {ASSISTANT_UPKEEP}
                    </button>
                  </div>
                  <div className="asst-card">
                    <small>Closeness</small>
                    <b>
                      Level {cl}
                      {cl >= CLOSENESS_MAX_LEVEL ? " (max)" : ""}
                    </b>
                    <div className="asst-pips">
                      {Array.from({ length: CLOSENESS_PER_LEVEL }, (_, i) => (
                        <i key={i} className={i < into ? "on" : ""} />
                      ))}
                    </div>
                    <button className="shop-buy main" disabled={!active || !canTalkToday(a, clock)} onClick={() => send({ type: "assistant_talk" })}>
                      {canTalkToday(a, clock) ? "Catch up" : "Caught up today"}
                    </button>
                  </div>
                  <div className="asst-card">
                    <small>Working pace</small>
                    <b>{span(itemMs)} an item</b>
                    <span className="asst-note">
                      {assistantBonusChance(a.closeness) > 0
                        ? `${Math.round(assistantBonusChance(a.closeness) * 100)}% chance an item comes out doubled`
                        : "Closeness speeds the work and can double an item"}
                    </span>
                  </div>
                </div>

                {!assistantWin.hasStation && (
                  <p className="enchant-note">There is no forge station in the house yet. Pick it with R and place it with F, then talk to me again.</p>
                )}

                {job && jobRecipe ? (
                  <div className="asst-job">
                    <span className={`forge-icon r-${ITEMS[jobRecipe.output.itemId]?.rarity ?? "common"}`}>
                      <ItemIcon item={ITEMS[jobRecipe.output.itemId]} size={26} />
                    </span>
                    <div className="asst-job-body">
                      <b>
                        {job.qty} × {ITEMS[jobRecipe.output.itemId]?.name}
                      </b>
                      <div className="asst-track">
                        <i style={{ width: `${jobPct}%` }} />
                      </div>
                      <small>{jobLeft > 0 ? `Ready in ${span(jobLeft)}. It keeps going while you are away.` : "Finished. It goes straight to your bag."}</small>
                    </div>
                    {jobLeft > 0 && (
                      <button className="shop-buy" onClick={() => send({ type: "assistant_cancel" })} title="The materials come back in full">
                        Cancel
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="shop-head">
                      Orders <small>Materials are taken up front. You get half the smithing XP.</small>
                    </div>
                    <div className="pf-list forge-list asst-list">
                      {recipesFor(ASSISTANT_STATION).map((r) => {
                        const out = ITEMS[r.output.itemId];
                        const locked = professionLevel(xp) < r.level;
                        const can = locked ? 0 : Math.min(ASSISTANT_MAX_BATCH, craftableCount(r, inventory));
                        const blocker = assistantJobBlocker(a, clock, assistantWin.hasStation, r, 1, inventory, xp);
                        return (
                          <div key={r.id} className={`pf-row forge-row ${locked ? "locked" : ""}`}>
                            <span className={`forge-icon r-${out?.rarity ?? "common"}`}>
                              <ItemIcon item={out} size={26} />
                            </span>
                            <span className="forge-what">
                              <b>{out?.name ?? r.id}</b>
                              <span className="forge-inputs">
                                {r.inputs.map((i) => {
                                  const have = countItem(inventory, i.itemId);
                                  return (
                                    <em key={i.itemId} className={have < i.qty ? "bad" : ""}>
                                      <ItemIcon item={ITEMS[i.itemId]} size={14} /> {ITEMS[i.itemId]?.name} {have}/{i.qty}
                                    </em>
                                  );
                                })}
                              </span>
                            </span>
                            <button
                              className="shop-buy main"
                              disabled={!!blocker}
                              title={blocker ?? `Takes ${span(itemMs)}`}
                              onClick={() => send({ type: "assistant_job", recipeId: r.id, qty: 1 })}
                            >
                              Order
                            </button>
                            {can > 1 && !blocker && (
                              <button className="shop-buy" title={`Takes ${span(itemMs * can)}`} onClick={() => send({ type: "assistant_job", recipeId: r.id, qty: can })}>
                                ×{can}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            );
          })()}

        <CoresWindow send={(m) => worldRef.current?.send(m)} />

        {/* ── forge ────────────────────────────────────── */}
        {station && !shop && (
          <div className="bag-window party-window forge-window">
            <div className="win-title">
              {station.name.split(" ")[0]}'s Forge
              <button
                className="win-close"
                onClick={() => {
                  if (work?.kind === "craft") worldRef.current?.send({ type: "craft_cancel" });
                  useStore.getState().setStation(null);
                }}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className="life-skills">{(["mining", "smithing"] as ProfessionId[]).map(lifeSkill)}</div>
            <div className="shop-head">
              Recipes <small>Each item takes about a second. A hit or walking away stops the batch.</small>
            </div>
            <div className="pf-list forge-list">
              {recipesFor(station.kind).map((r) => {
                const out = ITEMS[r.output.itemId];
                const xp = progress.professions[r.profession] ?? 0;
                const locked = professionLevel(xp) < r.level;
                const can = locked ? 0 : Math.min(CRAFT_MAX_BATCH, craftableCount(r, inventory));
                const busy = work?.kind === "craft";
                const mine = busy && work.recipeId === r.id;
                return (
                  <div key={r.id} className={`pf-row forge-row ${locked ? "locked" : ""} ${mine ? "mine" : ""}`}>
                    <span className={`forge-icon r-${out?.rarity ?? "common"}`}>
                      <ItemIcon item={out} size={26} />
                    </span>
                    <span className="forge-what">
                      <b>{out?.name ?? r.id}</b>
                      <small title={out?.description}>{locked ? `Needs ${PROFESSIONS[r.profession].name} level ${r.level}` : out?.description}</small>
                      <span className="forge-inputs">
                        {r.inputs.map((i) => {
                          const have = countItem(inventory, i.itemId);
                          return (
                            <em key={i.itemId} className={have < i.qty ? "bad" : ""}>
                              <ItemIcon item={ITEMS[i.itemId]} size={14} /> {ITEMS[i.itemId]?.name} {have}/{i.qty}
                            </em>
                          );
                        })}
                      </span>
                    </span>
                    {mine ? (
                      <small className="pf-tag">{work.left} left</small>
                    ) : (
                      <>
                        <button
                          className="shop-buy main"
                          disabled={busy || can < 1}
                          title={craftBlocker(r, 1, inventory, xp) ?? undefined}
                          onClick={() => worldRef.current?.send({ type: "craft", npcId: station.npcId, recipeId: r.id, qty: 1 })}
                        >
                          Make
                        </button>
                        {can > 1 && (
                          <button className="shop-buy" disabled={busy} onClick={() => worldRef.current?.send({ type: "craft", npcId: station.npcId, recipeId: r.id, qty: can })}>
                            ×{can}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            {station.kind === ASSISTANT_STATION && (
              <div className="asst-offer">
                {progress.assistant ? (
                  <span>
                    <b>{ASSISTANT_NAME}</b> works for you. Give orders at your homestead
                    {progress.assistant.job ? `; the current one is ready in about ${Math.max(1, Math.ceil((progress.assistant.job.finishAt - clock) / 60_000))} min.` : "."}
                  </span>
                ) : (
                  <>
                    <span>
                      <b>Hire my apprentice.</b> Works orders at your homestead while you are away. Comes with a forge station, 30 days, then{" "}
                      {ASSISTANT_UPKEEP} to extend.
                    </span>
                    <button
                      className="shop-buy main"
                      disabled={shards < ASSISTANT_HIRE_COST}
                      title={shards < ASSISTANT_HIRE_COST ? "Not enough shards" : undefined}
                      onClick={() => worldRef.current?.send({ type: "assistant_hire", npcId: station.npcId })}
                    >
                      Hire · <i className="shard-gem" /> {ASSISTANT_HIRE_COST}
                    </button>
                  </>
                )}
              </div>
            )}
            <div className="forge-foot">
              {work?.kind === "craft" ? (
                <>
                  <div className="work-track" key={work.startedAt}>
                    <i style={{ animationDuration: `${work.ms}ms` }} />
                  </div>
                  <span>
                    Forging {ITEMS[RECIPES[work.recipeId ?? ""]?.output.itemId]?.name} · {work.left} left
                  </span>
                  <button className="shop-buy" onClick={() => worldRef.current?.send({ type: "craft_cancel" })}>
                    Stop
                  </button>
                </>
              ) : (
                <span className="forge-hint">
                  {toolBonus(inventory, "mining").itemId
                    ? `${ITEMS[toolBonus(inventory, "mining").itemId!]?.name} in your bag: ${Math.round(toolBonus(inventory, "mining").bonus * 100)}% chance of extra ore.`
                    : "A pick in your bag gives a chance of extra ore from every vein."}
                </span>
              )}
            </div>
          </div>
        )}

        {/* ── shop ─────────────────────────────────────── */}
        {shop && (
          <div className="bag-window shop-window">
            <div className="win-title">
              {shop.name}
              <button className="win-close" onClick={() => useStore.getState().setShop(null)} aria-label="Close">
                ×
              </button>
            </div>
            <div className="shop-cols">
              <div>
                <div className="shop-head">For sale</div>
                <div className="shop-list">
                  {shop.stock
                    .map((id) => ITEMS[id])
                    .filter((item) => item && (!item.classId || item.classId === vitals.classId))
                    .map((item) => {
                      const price = buyPrice(item);
                      const room = bagRoomFor(inventory, item.id);
                      const blocker = item.slot ? equipBlocker(item, vitals.classId, vitals.level) : null;
                      const buy = (qty: number) => worldRef.current?.send({ type: "shop_buy", npcId: shop.npcId, itemId: item.id, qty });
                      return (
                        <div key={item.id} className={`shop-row r-${item.rarity} ${shopHover === item.id ? "on" : ""}`} onMouseEnter={() => setShopHover(item.id)} onClick={() => setShopHover(item.id)}>
                          <span className="shop-icon">
                            <ItemIcon item={item} size={26} />
                          </span>
                          <span className="shop-text">
                            <b>{item.name}</b>
                            <small className={blocker ? "bad" : ""}>{blocker ?? (item.slot ? item.slot : item.type)}</small>
                          </span>
                          <span className={`shop-price ${shards < price ? "bad" : ""}`}>
                            <i className="shard-gem" /> {price}
                          </span>
                          {item.stackable && (
                            <button className="shop-buy" disabled={shards < price * 10 || room < 10} onClick={() => buy(10)}>
                              ×10
                            </button>
                          )}
                          <button className="shop-buy main" disabled={shards < price || room < 1} onClick={() => buy(1)}>
                            Buy
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
              <div>
                <div className="shop-head">
                  Your bag{" "}
                  {inputMode === "touch" ? (
                    <button className={`shop-buy ${sellStack ? "main" : ""}`} onClick={() => setSellStack((v) => !v)}>
                      {sellStack ? "Selling whole stacks" : "Selling one at a time"}
                    </button>
                  ) : (
                    <small>Click to sell · Shift-click sells the stack</small>
                  )}
                </div>
                <div className="bag-grid">
                  {Array.from({ length: Math.max(BAG_SLOTS, inventory.length) }, (_, i) => {
                    const slot = inventory[i];
                    const item = slot ? ITEMS[slot.itemId] : undefined;
                    if (!slot || !item) return <div key={i} className="bag-slot empty" />;
                    const each = sellPrice(item);
                    return (
                      <button
                        key={`${slot.itemId}-${i}`}
                        className={`bag-slot r-${item.rarity}`}
                        onClick={(e) => worldRef.current?.send({ type: "shop_sell", npcId: shop.npcId, slot: i, qty: e.shiftKey || (sellStack && inputMode === "touch") ? slot.qty : 1 })}
                      >
                        <ItemIcon item={item} size={30} />
                        {slot.qty > 1 && <span className="qty">{slot.qty}</span>}
                        {(slot.enchant ?? 0) > 0 && <span className="bag-ench">+{slot.enchant}</span>}
                        <ItemTip item={item} ench={slot.enchant ?? 0} action={`${slot.enchant ? `Sells for ${each} shards. The +${slot.enchant} enchant is lost with it` : `Sells for ${each} shard${each === 1 ? "" : "s"}`}${slot.qty > 1 ? " each" : ""}`} />
                      </button>
                    );
                  })}
                </div>
                <div className="bag-footer">
                  <i className="shard-gem" /> {shards.toLocaleString()} shards
                  <span className="bag-count">{inventory.length} / 40</span>
                </div>
                {(() => {
                  const item = shopHover ? ITEMS[shopHover] : undefined;
                  if (!item) return <div className="shop-detail empty">{inputMode === "touch" ? "Tap an item to see its details." : "Point at an item to see its details."}</div>;
                  const worn = item.slot ? ITEMS[equipment[item.slot] ?? ""] : undefined;
                  return (
                    <div className="shop-detail">
                      <ItemTip
                        item={item}
                        versus={item.slot ? (worn ?? null) : undefined}
                        blocker={item.slot ? equipBlocker(item, vitals.classId, vitals.level) : null}
                      />
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {/* ── dialogue ─────────────────────────────────── */}
        {dialogue && (
          <div className="dialogue">
            <div className="dlg-name">{dialogue.name}</div>
            <p key={page}>{dialogue.lines[page]}</p>
            {dlgQuest && page === dialogue.lines.length - 1 && (
              <div className="dlg-quest">
                <b>
                  {dialogue.quest!.action === "accept" ? "Quest" : "Rewards"}: {dlgQuest.name}
                </b>
                {dialogue.quest!.action === "accept" && <span>{dlgQuest.summary}</span>}
                <RewardList quest={dlgQuest} classId={vitals.classId} />
              </div>
            )}
            <div className="dlg-actions">
              <span className="dlg-page">
                {page + 1} / {dialogue.lines.length}
              </span>
              {page < dialogue.lines.length - 1 ? (
                <button className="btn" onClick={() => setPage((p) => p + 1)}>
                  Next ▸
                </button>
              ) : dlgQuest ? (
                <>
                  {dialogue.quest!.action === "accept" && (
                    <button className="btn ghost" onClick={() => useStore.getState().setDialogue(null)}>
                      Not now
                    </button>
                  )}
                  <button
                    className="btn"
                    onClick={() => {
                      worldRef.current?.send({ type: dialogue.quest!.action === "accept" ? "quest_accept" : "quest_turn_in", questId: dlgQuest.id });
                      useStore.getState().setDialogue(null);
                    }}
                  >
                    {dialogue.quest!.action === "accept" ? "Accept quest" : "Complete quest"}
                  </button>
                </>
              ) : (
                <button className={`btn ${dialogue.shop || dialogue.station || dialogue.cores ? "ghost" : ""}`} onClick={() => useStore.getState().setDialogue(null)}>
                  Farewell
                </button>
              )}
              {dialogue.station && page === dialogue.lines.length - 1 && (
                <button
                  className="btn"
                  onClick={() => {
                    useStore.getState().setStation({ ...dialogue.station!, name: dialogue.name });
                    useStore.getState().setDialogue(null);
                    setShowGuild(false);
                    setShowParty(false);
                  }}
                >
                  Use the forge
                </button>
              )}
              {dialogue.cores && page === dialogue.lines.length - 1 && (
                <button
                  className="btn"
                  onClick={() => {
                    useStore.getState().setCoresNpc(dialogue.cores!);
                    useStore.getState().setDialogue(null);
                  }}
                >
                  Core shards
                </button>
              )}
              {dialogue.shop && page === dialogue.lines.length - 1 && (
                <button
                  className="btn"
                  onClick={() => {
                    useStore.getState().setShop(dialogue.shop!);
                    useStore.getState().setDialogue(null);
                  }}
                >
                  Browse wares
                </button>
              )}
            </div>
          </div>
        )}

        {bannerVisible && (
          <div className="map-banner" key={banner!.at}>
            <small>{MAP_SUBTITLES[banner!.mapId] ?? ""}</small>
            <h1>{MAP_LABELS[banner!.mapId] || banner!.mapId}</h1>
          </div>
        )}

        {unlockedVisible && (
          <div className="unlock-card" key={unlocked!.at}>
            <small>New skill unlocked</small>
            {unlocked!.skillIds.map((id) => {
              const i = skills.findIndex((s) => s.id === id);
              if (i < 0) return null;
              return (
                <div key={id} className="unlock-skill">
                  <span className="unlock-icon">
                    <SkillIcon id={id} size={34} />
                  </span>
                  <span>
                    <b>{skills[i].name}</b>
                    <i>{skills[i].description}</i>
                  </span>
                  <kbd>{i + 1}</kbd>
                </div>
              );
            })}
          </div>
        )}

        {toastVisible && (
          <div className={`toast ${toast!.text.length > 22 ? "long" : ""}`} key={toast!.at}>
            {toast!.text}
          </div>
        )}

        <div className="rotate-card">
          <svg viewBox="0 0 24 24" width="54" height="54" aria-hidden="true" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="7" y="2.500" width="10" height="19" rx="2.200" />
            <path d="M2.500 9a9 9 0 0 1 3-4M21.500 15a9 9 0 0 1-3 4" />
          </svg>
          <b>Turn your phone sideways</b>
          <span>Lumerus plays in landscape.</span>
        </div>

        <RaidRecapCard />
        {dead && (
          <div className="death-overlay">
            <div className="death-card">
              <h2>You were knocked out</h2>
              <p>
                {raid?.phase === "boss" || raid?.phase === "wipe"
                  ? "You stay down until the Seraph falls or the raid does."
                  : mapId === "solhaven"
                    ? "Your Prism Core will carry you back to the shrine."
                    : "Your Prism Core will carry you back to the shrine in Solhaven."}
              </p>
              {!(raid?.phase === "boss" || raid?.phase === "wipe") && <button
                className="btn"
                onClick={() => worldRef.current?.respawn()}
              >
                Revive <Hint k="R" pad="A" />
              </button>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
