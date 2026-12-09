import {
  BUNDLES,
  CALENDAR,
  COSMETICS,
  bundlePrice,
  calendarNext,
  guildDay,
  msToGuildReset,
  normalizeCalendar,
  onSale,
  type CalendarReward,
  type CalendarView,
  type CashShopState,
  type Worn,
} from "@lumerus/shared";
import { prisma } from "../db.js";
import { worldNow } from "../clock.js";

function parseOwned(raw: string): string[] {
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** True once the server has what it needs to take money. */
export const paymentsReady = () => !!process.env.STRIPE_SECRET_KEY && !!process.env.STRIPE_WEBHOOK_SECRET;

function parseCalendar(raw: string) {
  try {
    return normalizeCalendar(JSON.parse(raw));
  } catch {
    return normalizeCalendar(null);
  }
}

export interface AccountShop {
  gems: number;
  owned: string[];
  calendar: CalendarView;
}

const calendarView = (raw: string): CalendarView => {
  const now = worldNow();
  const st = parseCalendar(raw);
  return { ...st, next: calendarNext(st, guildDay(now)), resetIn: msToGuildReset(now) };
};

export async function accountShop(userId: string): Promise<AccountShop> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { gems: true, cosmetics: true, calendar: true } });
  return { gems: user?.gems ?? 0, owned: parseOwned(user?.cosmetics ?? "[]"), calendar: calendarView(user?.calendar ?? "{}") };
}

export const shopState = (account: AccountShop, worn: Worn): CashShopState => ({ ...account, worn, payments: paymentsReady() });

/**
 * Take today's calendar square for the account. The account's part (the step forward, gems,
 * a cosmetic) is written here in one transaction; the caller pays the shards and items to the
 * character. Returns what to pay, or an error message.
 */
export async function claimCalendar(userId: string): Promise<{ day: number; reward: CalendarReward; cosmetic: string | null } | string> {
  const today = guildDay(worldNow());
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { calendar: true, cosmetics: true } });
    if (!user) return "Account not found";
    const st = parseCalendar(user.calendar);
    const next = calendarNext(st, today);
    if (next === null) return "Today's reward is already claimed. Come back tomorrow.";
    const reward = CALENDAR[next];
    const owned = parseOwned(user.cosmetics);
    const cosmetic = reward.cosmetic && !owned.includes(reward.cosmetic) ? reward.cosmetic : null;
    // the write only lands if nobody claimed in between (a second tab, a double click)
    const done = await tx.user.updateMany({
      where: { id: userId, calendar: user.calendar },
      data: {
        calendar: JSON.stringify({ claimed: next + 1, lastDay: today }),
        ...(reward.gems ? { gems: { increment: reward.gems } } : {}),
        ...(cosmetic ? { cosmetics: JSON.stringify([...owned, cosmetic]) } : {}),
      },
    });
    if (done.count !== 1) return "Today's reward is already claimed.";
    return { day: next + 1, reward, cosmetic };
  });
}

/**
 * Spend gems on a cosmetic or a bundle. The price is taken and the items added in one
 * transaction, and the gems only leave if the account still has enough at that moment.
 * Returns an error message, or null when it went through.
 */
export async function buyListing(userId: string, id: string): Promise<string | null> {
  const single = Object.hasOwn(COSMETICS, id) ? COSMETICS[id] : null;
  const bundle = Object.hasOwn(BUNDLES, id) ? BUNDLES[id] : null;
  const listing = single ?? bundle;
  if (!listing) return "That is not in the shop";
  if (!onSale(listing, worldNow())) return `${listing.name} has left the shop`;
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { cosmetics: true } });
    if (!user) return "Account not found";
    const owned = parseOwned(user.cosmetics);
    const items = (bundle ? bundle.items : [id]).filter((item) => !owned.includes(item));
    if (!items.length) return "You already own that";
    const price = bundle ? bundlePrice(bundle, owned) : single!.gems;
    const paid = await tx.user.updateMany({ where: { id: userId, gems: { gte: price } }, data: { gems: { decrement: price } } });
    if (paid.count !== 1) return "Not enough gems";
    await tx.user.update({ where: { id: userId }, data: { cosmetics: JSON.stringify([...owned, ...items]) } });
    return null;
  });
}
