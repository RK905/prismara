import type { ClassId } from "../constants.js";
import { ITEMS } from "../items/defs.js";
import { yuleActive } from "../season.js";

export type QuestObjective =
  | { type: "kill"; mob: string; count: number; label: string }
  | { type: "collect"; itemId: string; count: number }
  | { type: "visit"; mapId: string; label: string };

export interface QuestReward {
  xp: number;
  shards: number;
  items?: { itemId: string; qty: number }[];
  /** One item chosen by the character's class. */
  classItem?: Record<ClassId, string>;
}

export interface QuestDef {
  id: string;
  name: string;
  /** NPC who offers it and, unless turnIn is set, takes it back. */
  giver: string;
  turnIn?: string;
  level: number;
  /** Quest that must be finished first. */
  requires?: string;
  /** Only offered, tracked and progressed while this season is on (see `questInSeason`). */
  seasonal?: "yule";
  summary: string;
  offer: string[];
  waiting: string;
  complete: string[];
  objectives: QuestObjective[];
  rewards: QuestReward;
}

/** Per-character quest record. Kill and visit progress is stored; collect progress is read from the bag. */
export interface QuestEntry {
  status: "active" | "done";
  progress: number[];
}
export type QuestState = Record<string, QuestEntry>;

export const QUESTS: Record<string, QuestDef> = {
  first_steps: {
    id: "first_steps",
    name: "First Steps",
    giver: "mira",
    level: 1,
    summary: "Take the south gate out of Solhaven and set foot in Sunveil Meadows.",
    offer: [
      "New Corebound, are you? Good. The town could use another pair of hands.",
      "Start simple: take the south gate to Sunveil Meadows, have a look around, then come back and tell me what you saw.",
    ],
    waiting: "The south gate is straight down the path. Go on, the meadow won't bite. Much.",
    complete: ["You made it there and back in one piece. That's more than some manage.", "Take these. You'll want them soon."],
    objectives: [{ type: "visit", mapId: "sunveil", label: "Reach Sunveil Meadows" }],
    rewards: { xp: 40, shards: 20, items: [{ itemId: "health_vial", qty: 3 }] },
  },
  slime_trouble: {
    id: "slime_trouble",
    name: "Slime Trouble",
    giver: "mira",
    level: 1,
    requires: "first_steps",
    summary: "Cube Slimes are crowding the meadow road. Thin them out.",
    offer: [
      "You saw the slimes, then. They've been oozing onto the road all week.",
      "Clear out five of them. They're slow, but don't let them box you in.",
    ],
    waiting: "Five slimes. They're the green cubes near the meadow road.",
    complete: ["The road's clear again. Traders will thank you.", "Here, something to keep your head on your shoulders."],
    objectives: [{ type: "kill", mob: "cube_slime", count: 5, label: "Defeat Cube Slimes" }],
    rewards: { xp: 90, shards: 40, items: [{ itemId: "leather_cap", qty: 1 }] },
  },
  sprouting_menace: {
    id: "sprouting_menace",
    name: "Sprouting Menace",
    giver: "mira",
    level: 2,
    requires: "slime_trouble",
    summary: "Meadow Sprouts are spreading. Cull them and bring back shard cores for study.",
    offer: [
      "The sprouts are worse than the slimes. They grow wherever a shard falls.",
      "Cut down four, and bring me three shard cores. I want to know what's feeding them.",
    ],
    waiting: "Four sprouts, three shard cores. Anything in the meadow can drop a core.",
    complete: ["Three cores, still humming. This is useful.", "You've earned proper gear. Wear it."],
    objectives: [
      { type: "kill", mob: "meadow_sprout", count: 4, label: "Defeat Meadow Sprouts" },
      { type: "collect", itemId: "shard_core", count: 3 },
    ],
    rewards: {
      xp: 170,
      shards: 60,
      items: [
        { itemId: "traveler_pants", qty: 1 },
        { itemId: "copper_ring", qty: 1 },
      ],
    },
  },
  home_sweet_home: {
    id: "home_sweet_home",
    name: "A Place to Call Home",
    giver: "mira",
    level: 1,
    requires: "first_steps",
    summary: "Visit your Homestead through the west portal.",
    offer: [
      "Every Corebound gets a plot of land. Yours is through the west portal.",
      "Go and see it. Build something, even if it's ugly.",
    ],
    waiting: "The Homestead portal is on the west side of town.",
    complete: ["Well? It's a start. Here's some timber and a light for the evenings."],
    objectives: [{ type: "visit", mapId: "housing", label: "Visit your Homestead" }],
    rewards: {
      xp: 30,
      shards: 10,
      items: [
        { itemId: "block_pack_wood", qty: 20 },
        { itemId: "furniture_lamp", qty: 1 },
      ],
    },
  },
  sticky_business: {
    id: "sticky_business",
    name: "Sticky Business",
    giver: "borin",
    level: 1,
    requires: "first_steps",
    summary: "Borin wants slime gel for his glue pots.",
    offer: ["You look like someone who fights slimes.", "Bring me four pots' worth of slime gel and I'll make it worth your while."],
    waiting: "Four slime gel. The fresher the better.",
    complete: ["Lovely and sticky. A pleasure doing business."],
    objectives: [{ type: "collect", itemId: "slime_gel", count: 4 }],
    rewards: { xp: 60, shards: 70, items: [{ itemId: "health_vial", qty: 3 }] },
  },
  mite_hunt: {
    id: "mite_hunt",
    name: "Mite Hunt",
    giver: "selene",
    level: 3,
    requires: "slime_trouble",
    summary: "Prism Mites are chewing through the meadow's crystal. Destroy three.",
    offer: [
      "The Board has work, if you have the nerve.",
      "Prism Mites have come up from the Hollow. Destroy three of them in Sunveil and I'll arm you properly.",
    ],
    waiting: "Three Prism Mites. Look near the crystal outcrop in the middle of the meadow.",
    complete: ["Three fewer mites. The Board keeps its word. This is yours."],
    objectives: [{ type: "kill", mob: "prism_mite", count: 3, label: "Defeat Prism Mites" }],
    rewards: {
      xp: 260,
      shards: 90,
      classItem: { bladewarden: "meadow_blade", embermage: "meadow_staff", pathfinder: "meadow_bow", duskblade: "meadow_dagger" },
    },
  },
  hollow_warden: {
    id: "hollow_warden",
    name: "The Hollow Warden",
    giver: "selene",
    level: 6,
    requires: "mite_hunt",
    summary: "Enter the Hollow Prism through the east portal and defeat the Warden.",
    offer: [
      "The mites were a symptom. The Hollow Warden is the cause.",
      "It waits at the bottom of the Hollow Prism. Bring friends if you have them. Bring vials either way.",
    ],
    waiting: "The Warden is in the last chamber of the Hollow Prism. The east portal will take you there.",
    complete: ["It's done? Truly? Solhaven owes you more than the Board can pay.", "Take this, and our thanks."],
    objectives: [{ type: "kill", mob: "hollow_warden", count: 1, label: "Defeat the Hollow Warden" }],
    rewards: { xp: 650, shards: 300, items: [{ itemId: "prism_mail", qty: 1 }] },
  },

  // ── The Stolen Yule: Nan Holly, beside the Christmas tree, all December (Eastern)
  yule_presents: {
    id: "yule_presents",
    name: "Presents Gone Missing",
    giver: "nan_holly",
    level: 1,
    seasonal: "yule",
    summary: "Jolly Slimes have run off with the town's presents. Catch eight of them in Sunveil Meadows.",
    offer: [
      "Oh, thank goodness, a young pair of legs! Every present under this tree has gone walking.",
      "Red slimes in little hats, bouncing off down the south road with them. Catch eight of the rascals for me, dear?",
    ],
    waiting: "Eight Jolly Slimes, dear. Red as holly berries, you can't miss them in the snow.",
    complete: [
      "Eight! And not a ribbon crushed. Well, hardly.",
      "I knitted this cap for my grandson, but he's off adventuring. It'll keep your ears warm.",
    ],
    objectives: [{ type: "kill", mob: "jolly_slime", count: 8, label: "Defeat Jolly Slimes" }],
    rewards: { xp: 180, shards: 60, items: [{ itemId: "yule_cap", qty: 1 }] },
  },
  yule_gingerbread: {
    id: "yule_gingerbread",
    name: "Gingerbread Uprising",
    giver: "nan_holly",
    level: 4,
    seasonal: "yule",
    requires: "yule_presents",
    summary: "Nan Holly's gingerbread men have marched off into the meadow. Bring back six crumbs.",
    offer: [
      "I may have overdone the spice this year. The whole tray got up and stomped out the door.",
      "They're out in the meadow now, picking fights. Bring me six crumbs and I'll know they've been dealt with.",
    ],
    waiting: "Six Gingerbread Crumbs. They crumble easy, for all their stomping.",
    complete: [
      "Six crumbs, and they still smell lovely. Shame, really.",
      "Here, I finished this tunic last night. Green as the tree, and the bells are real gold.",
    ],
    objectives: [{ type: "collect", itemId: "gingerbread_crumb", count: 6 }],
    rewards: { xp: 320, shards: 90, items: [{ itemId: "yule_tunic", qty: 1 }] },
  },
  yule_tinsel: {
    id: "yule_tinsel",
    name: "Tinsel Trouble",
    giver: "nan_holly",
    level: 6,
    seasonal: "yule",
    requires: "yule_gingerbread",
    summary: "Prism Mites have wrapped themselves in the town's tinsel. Defeat eight and bring back five Lost Presents.",
    offer: [
      "Now the mites have got into the decorations. They've wound the tinsel round themselves like scarves.",
      "Knock eight of them down by the crystal outcrop, and bring home five of the presents still out there.",
    ],
    waiting: "Eight Tinsel Mites and five Lost Presents. Follow the twinkling, dear.",
    complete: [
      "Five more presents for under the tree. You're a treasure.",
      "These leggings will keep the snow off. Striped, of course. It's Christmas.",
    ],
    objectives: [
      { type: "kill", mob: "tinsel_mite", count: 8, label: "Defeat Tinsel Mites" },
      { type: "collect", itemId: "lost_present", count: 5 },
    ],
    rewards: { xp: 520, shards: 140, items: [{ itemId: "yule_leggings", qty: 1 }] },
  },
  yule_coalheart: {
    id: "yule_coalheart",
    name: "The Coalheart",
    giver: "nan_holly",
    level: 7,
    seasonal: "yule",
    requires: "yule_tinsel",
    summary: "The Coalheart is behind all of it. Find it in the north-west of Sunveil Meadows and defeat it.",
    offer: [
      "I've worked it out. Every bit of mischief leads back to one sooty great brute with a sack over its shoulder.",
      "The Coalheart, they call it. It's in the far corner of the meadow, past the trees. Take friends, and a warm drink.",
    ],
    waiting: "The Coalheart hides in the north-west of Sunveil. Look for the glowing eyes.",
    complete: [
      "You did it! And all the presents come home for Christmas.",
      "I had this made for whoever saved Yule. I rather hoped it would be you.",
    ],
    objectives: [{ type: "kill", mob: "coalheart", count: 1, label: "Defeat the Coalheart" }],
    rewards: {
      xp: 900,
      shards: 300,
      classItem: { bladewarden: "yule_blade", embermage: "yule_staff", pathfinder: "yule_bow", duskblade: "yule_dagger" },
    },
  },
};

export const turnInNpc = (q: QuestDef) => q.turnIn ?? q.giver;

const bagCount = (inventory: { itemId: string; qty: number }[], itemId: string) =>
  inventory.reduce((n, s) => (s.itemId === itemId ? n + s.qty : n), 0);

/** Current count for each objective, capped at its target. */
export function questProgress(q: QuestDef, entry: QuestEntry | undefined, inventory: { itemId: string; qty: number }[]): number[] {
  return q.objectives.map((o, i) => {
    if (o.type === "collect") return Math.min(o.count, bagCount(inventory, o.itemId));
    const target = o.type === "kill" ? o.count : 1;
    return Math.min(target, entry?.progress[i] ?? 0);
  });
}

export const objectiveTarget = (o: QuestObjective) => (o.type === "visit" ? 1 : o.count);

export function objectiveLabel(o: QuestObjective): string {
  if (o.type === "collect") return `Collect ${ITEMS[o.itemId]?.name ?? o.itemId}`;
  return o.label;
}

export function questReady(q: QuestDef, entry: QuestEntry | undefined, inventory: { itemId: string; qty: number }[]): boolean {
  if (entry?.status !== "active") return false;
  const p = questProgress(q, entry, inventory);
  return q.objectives.every((o, i) => p[i] >= objectiveTarget(o));
}

/** False for a seasonal quest while its season is off: it is not offered, tracked or advanced. */
export function questInSeason(q: QuestDef, now: number): boolean {
  if (q.seasonal === "yule") return yuleActive(now);
  return true;
}

/** Why a quest can't be accepted yet, or null if it can. `now` is the server's clock. */
export function questBlocker(q: QuestDef, state: QuestState, level: number, now: number): string | null {
  if (state[q.id]) return "Already taken";
  if (!questInSeason(q, now)) return "Out of season";
  if (q.requires && state[q.requires]?.status !== "done") return "Locked";
  if (level < q.level) return `Requires level ${q.level}`;
  return null;
}

export type NpcQuestStatus = "turnin" | "offer" | "waiting" | null;

/** The most important thing this NPC has for the player right now, and which quest it is. */
export function npcQuest(
  npcId: string,
  state: QuestState,
  level: number,
  inventory: { itemId: string; qty: number }[],
  now: number
): { status: NpcQuestStatus; quest: QuestDef | null } {
  const all = Object.values(QUESTS).filter((q) => questInSeason(q, now));
  const ready = all.find((q) => turnInNpc(q) === npcId && questReady(q, state[q.id], inventory));
  if (ready) return { status: "turnin", quest: ready };
  const offer = all.find((q) => q.giver === npcId && !questBlocker(q, state, level, now));
  if (offer) return { status: "offer", quest: offer };
  const waiting = all.find((q) => turnInNpc(q) === npcId && state[q.id]?.status === "active");
  if (waiting) return { status: "waiting", quest: waiting };
  return { status: null, quest: null };
}
