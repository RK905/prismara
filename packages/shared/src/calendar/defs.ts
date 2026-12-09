/**
 * The login calendar: one reward to claim each UTC day you play, 28 in a row. Missing a day
 * doesn't reset anything, the next claim is simply the next square. Days 7 and 28 give a
 * cosmetic that can't be bought, and the calendar lives in the cash shop window, so the shop
 * is in view every time it's collected.
 *
 * It belongs to the account, like gems and cosmetics: one calendar however many characters.
 * Shards and items go to the character that claims.
 */

export const CALENDAR_DAYS = 28;

export interface CalendarReward {
  shards?: number;
  items?: { itemId: string; qty: number }[];
  gems?: number;
  /** A cosmetic id. Already owned (a second lap round the calendar), it pays `fallbackShards` instead. */
  cosmetic?: string;
  fallbackShards?: number;
}

const vials = (qty: number) => ({ itemId: "health_vial", qty });
const greater = (qty: number) => ({ itemId: "greater_vial", qty });
const dust = (qty: number) => ({ itemId: "prism_dust", qty });
const cores = (qty: number) => ({ itemId: "shard_core", qty });

/** Index 0 is day 1. */
export const CALENDAR: CalendarReward[] = [
  { shards: 100 },
  { items: [vials(5)] },
  { shards: 150 },
  { items: [cores(2)] },
  { shards: 200 },
  { items: [dust(6)] },
  { cosmetic: "firefly_ring", fallbackShards: 600 },
  { shards: 250 },
  { items: [greater(3)] },
  { items: [cores(3)] },
  { shards: 300 },
  { items: [dust(10)] },
  { items: [vials(10)] },
  { gems: 50 },
  { shards: 350 },
  { items: [cores(4)] },
  { items: [greater(5)] },
  { shards: 400 },
  { items: [dust(15)] },
  { items: [cores(5)] },
  { gems: 50 },
  { shards: 500 },
  { items: [greater(6)] },
  { items: [dust(20)] },
  { shards: 600 },
  { items: [cores(6)] },
  { shards: 800 },
  { cosmetic: "moonlit_fox", fallbackShards: 1500 },
];

export interface CalendarState {
  /** Squares claimed on this lap, 0 to 28. */
  claimed: number;
  /** UTC day index of the last claim; -1 before the first. */
  lastDay: number;
}

export function normalizeCalendar(raw: unknown): CalendarState {
  const r = (raw ?? {}) as Partial<CalendarState>;
  const claimed = Number.isInteger(r.claimed) ? Math.max(0, Math.min(CALENDAR_DAYS, r.claimed!)) : 0;
  const lastDay = Number.isInteger(r.lastDay) ? r.lastDay! : -1;
  return { claimed, lastDay };
}

/** Which square today's claim is (0-based), or null if today's is already taken. */
export function calendarNext(st: CalendarState, today: number): number | null {
  if (st.lastDay === today) return null;
  return st.claimed >= CALENDAR_DAYS ? 0 : st.claimed;
}

/** Sent to the client with the cash shop state. */
export interface CalendarView extends CalendarState {
  /** The square that can be claimed now, or null. */
  next: number | null;
  /** Milliseconds until the next day's square opens. */
  resetIn: number;
}
