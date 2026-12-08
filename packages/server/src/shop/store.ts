import { BUNDLES, COSMETICS, bundlePrice, onSale, type CashShopState, type Worn } from "@lumerus/shared";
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

export async function accountShop(userId: string): Promise<{ gems: number; owned: string[] }> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { gems: true, cosmetics: true } });
  return { gems: user?.gems ?? 0, owned: parseOwned(user?.cosmetics ?? "[]") };
}

export const shopState = (account: { gems: number; owned: string[] }, worn: Worn): CashShopState => ({ ...account, worn, payments: paymentsReady() });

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
