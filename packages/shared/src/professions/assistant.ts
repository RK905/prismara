import type { InventorySlot } from "../protocol.js";
import { CRAFT_MAX_BATCH, craftBlocker, utcDay, type RecipeDef } from "./defs.js";

/**
 * The housing assistant: a hired apprentice smith who works orders at a forge station in the
 * owner's homestead. An order is a server job with a finish time, so it keeps running while
 * the owner is somewhere else or offline. Hire and upkeep are paid in shards.
 */
export const ASSISTANT_NPC_ID = "assistant_smith";
export const ASSISTANT_NAME = "Apprentice Tovi";
export const ASSISTANT_HIRE_COST = 800;
/** Paid to extend the contract by one term. */
export const ASSISTANT_UPKEEP = 400;
export const ASSISTANT_TERM_MS = 30 * 86_400_000;
/** Base time for one item of an order. */
export const ASSISTANT_ITEM_MS = 120_000;
export const ASSISTANT_MAX_BATCH = CRAFT_MAX_BATCH;
/** Share of the recipe's smithing XP the owner gets for work they didn't do by hand. */
export const ASSISTANT_XP_SHARE = 0.5;
/** Block id of the forge station the apprentice needs in the house. */
export const STATION_BLOCK_ID = 33;
export const STATION_ITEM_ID = "forge_station";
/** NPC role that offers the contract in town. */
export const ASSISTANT_STATION = "smith";

export const CLOSENESS_PER_LEVEL = 3;
export const CLOSENESS_MAX_LEVEL = 5;

export interface AssistantJob {
  recipeId: string;
  qty: number;
  startedAt: number;
  finishAt: number;
}

export interface AssistantState {
  /** The contract runs until this time. */
  hiredUntil: number;
  /** Goes up by one for each daily talk. */
  closeness: number;
  /** UTC day index of the last talk. */
  talkDay: number;
  job: AssistantJob | null;
}

export function closenessLevel(closeness: number): number {
  return Math.min(CLOSENESS_MAX_LEVEL, Math.floor(closeness / CLOSENESS_PER_LEVEL));
}

/** Time per item at this closeness: 8% faster per level. */
export function assistantItemMs(closeness: number): number {
  return Math.round(ASSISTANT_ITEM_MS * (1 - 0.08 * closenessLevel(closeness)));
}

/** Chance that each item of an order comes out doubled: 4% per closeness level. */
export function assistantBonusChance(closeness: number): number {
  return 0.04 * closenessLevel(closeness);
}

export function assistantActive(a: AssistantState | null | undefined, now: number): a is AssistantState {
  return !!a && a.hiredUntil > now;
}

export function canTalkToday(a: AssistantState, now: number): boolean {
  return a.talkDay !== utcDay(now);
}

/** Why an order can't be placed, or null. */
export function assistantJobBlocker(
  a: AssistantState | null | undefined,
  now: number,
  hasStation: boolean,
  recipe: RecipeDef | undefined,
  qty: number,
  inventory: InventorySlot[],
  professionXp: number
): string | null {
  if (!a) return "You haven't hired an apprentice";
  if (!assistantActive(a, now)) return "The contract has run out. Renew it first.";
  if (!hasStation) return "Place a forge station in your homestead first";
  if (a.job) return "The apprentice is already working on an order";
  if (!recipe || recipe.station !== ASSISTANT_STATION) return "The apprentice can't make that";
  return craftBlocker(recipe, qty, inventory, professionXp);
}

/** When a contract paid for now would end: a renewal adds a term to whatever time is left. */
export function contractEnd(a: AssistantState | null | undefined, now: number): number {
  return Math.max(now, a?.hiredUntil ?? 0) + ASSISTANT_TERM_MS;
}
