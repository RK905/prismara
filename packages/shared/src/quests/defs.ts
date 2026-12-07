import type { ClassId } from "../constants.js";
import { ITEMS } from "../items/defs.js";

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

/** Why a quest can't be accepted yet, or null if it can. */
export function questBlocker(q: QuestDef, state: QuestState, level: number): string | null {
  if (state[q.id]) return "Already taken";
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
  inventory: { itemId: string; qty: number }[]
): { status: NpcQuestStatus; quest: QuestDef | null } {
  const all = Object.values(QUESTS);
  const ready = all.find((q) => turnInNpc(q) === npcId && questReady(q, state[q.id], inventory));
  if (ready) return { status: "turnin", quest: ready };
  const offer = all.find((q) => q.giver === npcId && !questBlocker(q, state, level));
  if (offer) return { status: "offer", quest: offer };
  const waiting = all.find((q) => turnInNpc(q) === npcId && state[q.id]?.status === "active");
  if (waiting) return { status: "waiting", quest: waiting };
  return { status: null, quest: null };
}
