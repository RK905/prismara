import { christmasSaleEnds, seasonPhase } from "../season.js";
import type { CalendarView } from "../calendar/defs.js";

/** Bought with real money, spent in the cash shop. Cosmetics only: nothing here changes combat. */
export const GEM_NAME = "Prism Gems";

export interface GemPack {
  id: string;
  gems: number;
  /** Price in US cents. */
  cents: number;
  label: string;
  /** Shown as a badge, e.g. the pack that exactly covers the bundle. */
  tag?: string;
}

/** Placeholder prices. Change them here; nothing else reads a number. */
export const GEM_PACKS: GemPack[] = [
  { id: "gems_500", gems: 500, cents: 499, label: "Handful" },
  { id: "gems_1200", gems: 1200, cents: 999, label: "Pouch", tag: "Covers the Christmas bundle" },
  { id: "gems_2600", gems: 2600, cents: 1999, label: "Chest" },
  { id: "gems_7000", gems: 7000, cents: 4999, label: "Vault", tag: "Best value" },
];

export type CosmeticKind = "outfit" | "mount" | "aura";

export interface CosmeticDef {
  id: string;
  name: string;
  kind: CosmeticKind;
  gems: number;
  description: string;
  /** Sold only during this season; owners keep it for good. */
  season?: "christmas";
  /** Outfit: what is drawn in each armour slot, over whatever is equipped. */
  outfit?: { head: string; chest: string; legs: string };
  /** Mount: the id in MOUNTS. */
  mountId?: string;
  /** Not sold: earned from the login calendar or by inviting friends. Shown in "Yours" once owned. */
  reward?: "calendar" | "invite";
}

export const COSMETICS: Record<string, CosmeticDef> = {
  firefly_ring: {
    id: "firefly_ring",
    name: "Firefly Ring",
    kind: "aura",
    gems: 0,
    description: "Little lights that circle you lazily. Day 7 of the login calendar.",
    reward: "calendar",
  },
  moonlit_fox: {
    id: "moonlit_fox",
    name: "Moonlit Fox",
    kind: "mount",
    gems: 0,
    description: "A night-blue fox with a silver tail. Day 28 of the login calendar.",
    reward: "calendar",
    mountId: "moonlit_fox",
  },
  kindred_sparks: {
    id: "kindred_sparks",
    name: "Kindred Sparks",
    kind: "aura",
    gems: 0,
    description: "Rose-gold sparks that circle you. For inviting a friend, and for being invited.",
    reward: "invite",
  },
  kindred_lynx: {
    id: "kindred_lynx",
    name: "Kindred Lynx",
    kind: "mount",
    gems: 0,
    description: "A teal lynx with a cream mane. For bringing three friends to Lumerus.",
    reward: "invite",
    mountId: "kindred_lynx",
  },
  santa_suit: {
    id: "santa_suit",
    name: "Santa Suit",
    kind: "outfit",
    gems: 500,
    description: "Red coat, white trim and the hat. Worn over your armour: your stats stay as they are.",
    season: "christmas",
    outfit: { head: "santa_hat", chest: "santa_coat", legs: "santa_pants" },
  },
  reindeer: {
    id: "reindeer",
    name: "Reindeer",
    kind: "mount",
    gems: 800,
    description: "A red-nosed reindeer with jingle harness. As fast as any other mount.",
    season: "christmas",
    mountId: "reindeer",
  },
  snowfall: {
    id: "snowfall",
    name: "Personal Snowfall",
    kind: "aura",
    gems: 300,
    description: "A small flurry of snow that follows you everywhere.",
    season: "christmas",
  },
};

export interface BundleDef {
  id: string;
  name: string;
  items: string[];
  gems: number;
  description: string;
  season?: "christmas";
}

export const BUNDLES: Record<string, BundleDef> = {
  christmas_bundle: {
    id: "christmas_bundle",
    name: "Christmas Bundle",
    items: ["santa_suit", "reindeer", "snowfall"],
    gems: 1200,
    description: "All three Christmas cosmetics for 400 gems less than buying them one by one.",
    season: "christmas",
  },
};

/** What a character has switched on, one per kind. Owned by the account, worn per character. */
export interface Worn {
  outfit: string | null;
  mount: string | null;
  aura: string | null;
}
export const NOTHING_WORN: Worn = { outfit: null, mount: null, aura: null };

/** Is a seasonal listing still in the shop at `ms`? */
export function onSale(def: { season?: "christmas"; reward?: string }, ms: number): boolean {
  if (def.reward) return false;
  if (!def.season) return true;
  const phase = seasonPhase(ms);
  return (phase === "christmas" || phase === "countdown") && ms < christmasSaleEnds(ms);
}

/** What a bundle costs someone who already owns part of it: never more than the pieces they lack. */
export function bundlePrice(bundle: BundleDef, owned: readonly string[]): number {
  const missing = bundle.items.filter((id) => !owned.includes(id));
  const apart = missing.reduce((sum, id) => sum + (COSMETICS[id]?.gems ?? 0), 0);
  return Math.min(bundle.gems, apart);
}

/** What the server tells a client about its account's shop state. */
export interface CashShopState {
  gems: number;
  owned: string[];
  worn: Worn;
  /** False until the server has payment keys: the shop shows, buying gems does not. */
  payments: boolean;
  /** The account's login calendar. */
  calendar: CalendarView;
}
