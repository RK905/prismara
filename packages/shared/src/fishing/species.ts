/**
 * Every fish there is to catch. Kept free of imports so the item table can be built from it.
 * Weights are in kilograms; difficulty (1–5) sets how hard it fights on the line.
 */
export type Water = "pond" | "shore" | "tidepool" | "reef" | "deep";
export type FishRarity = "common" | "uncommon" | "rare" | "epic" | "legendary";

export interface FishSpecies {
  id: string;
  name: string;
  rarity: FishRarity;
  waters: Water[];
  /** Fishing level needed before it can bite. */
  level: number;
  weight: [number, number];
  difficulty: 1 | 2 | 3 | 4 | 5;
  /** Shards a vendor pays a fifth-ish of, as with any item. */
  value: number;
  /** Fishing XP for landing one. */
  xp: number;
  description: string;
  /** Body colour, for the log and the catch card. */
  color: string;
}

const f = (id: string, name: string, rarity: FishRarity, waters: Water[], level: number, weight: [number, number], difficulty: FishSpecies["difficulty"], value: number, xp: number, color: string, description: string): FishSpecies => ({
  id, name, rarity, waters, level, weight, difficulty, value, xp, color, description,
});

/** In the order the Fish Log shows them: by water, then rarity. */
export const FISH_LIST: FishSpecies[] = [
  f("sunfin", "Sunfin", "common", ["pond"], 1, [0.1, 0.5], 1, 8, 5, "#ffc64a", "A small golden fish from the Sunveil pond. Borin pays for these."),
  f("pond_perch", "Pond Perch", "common", ["pond"], 1, [0.3, 1.2], 1, 14, 7, "#8fb35a", "A plump striped perch. Sells well."),
  f("prism_koi", "Prism Koi", "rare", ["pond"], 3, [1, 4], 3, 90, 16, "#c9a6ff", "Its scales split the light. A collector's catch."),

  f("sand_dab", "Sand Dab", "common", ["shore"], 1, [0.2, 0.8], 1, 10, 5, "#d9b98a", "A flat little fish that hides in the sand at the water's edge."),
  f("tidefin_mackerel", "Tidefin Mackerel", "common", ["shore"], 1, [0.5, 2], 2, 16, 7, "#5aa0d8", "Quick, striped and always hungry. The coast's everyday catch."),
  f("sea_bream", "Rosy Sea Bream", "uncommon", ["shore"], 2, [1, 3.5], 2, 30, 11, "#ff8f9e", "Pink as a sunset. Cooks say it's the best eating on the coast."),
  f("glimmer_squid", "Glimmer Squid", "uncommon", ["shore", "reef"], 3, [0.4, 1.6], 3, 45, 14, "#9be7ff", "It flashes like a lantern when it's hooked."),
  f("sunray_skate", "Sunray Skate", "rare", ["shore"], 4, [3, 12], 3, 120, 22, "#f2c46b", "Glides over the sand like a kite. Strong for its size."),

  f("pebble_crab", "Pebble Crab", "common", ["tidepool"], 1, [0.1, 0.6], 1, 10, 5, "#d96a4a", "Grabs the bait and won't let go. Easy to land."),
  f("star_urchin", "Starspine Urchin", "uncommon", ["tidepool"], 2, [0.1, 0.5], 1, 28, 10, "#7a5ad9", "Prickly. Handle with care, sell with pride."),
  f("coral_seahorse", "Coral Seahorse", "rare", ["tidepool", "reef"], 4, [0.03, 0.15], 3, 110, 22, "#ff9a5a", "Tiny, shy and very rare. Collectors pay well."),

  f("rainbow_wrasse", "Rainbow Wrasse", "uncommon", ["reef"], 4, [0.4, 2], 3, 50, 15, "#5ad98f", "Every colour of the reef in one fish."),
  f("bell_jelly", "Bell Jelly", "uncommon", ["reef", "deep"], 5, [0.2, 1], 2, 55, 15, "#ffb3e6", "It drifts up on the line rather than fighting it."),
  f("lantern_puffer", "Lantern Puffer", "rare", ["reef"], 5, [0.5, 3], 4, 140, 26, "#ffe066", "Puffs up and glows when caught. Don't squeeze it."),
  f("golden_angelfish", "Golden Angelfish", "rare", ["reef"], 6, [0.3, 1.4], 4, 160, 28, "#ffd23f", "The reef's crown jewel. Quick to dart away."),

  f("silver_tuna", "Silver Tuna", "uncommon", ["deep"], 5, [5, 45], 4, 70, 20, "#c4d2e0", "Built like a torpedo. Hold on tight."),
  f("abyss_eel", "Abyss Eel", "rare", ["deep"], 6, [3, 22], 4, 150, 30, "#3a4a7a", "It lives where the light gives up."),
  f("moonscale_marlin", "Moonscale Marlin", "epic", ["deep"], 7, [40, 190], 5, 400, 60, "#8fb8ff", "Its scales shine like moonlight on the water. A fight to remember."),
  f("prismatic_leviathan", "Prismatic Leviathan", "legendary", ["deep"], 9, [220, 640], 5, 1500, 150, "#e08aff", "A legend of the deep. Few have seen one; fewer have landed one."),
];

export const FISH: Record<string, FishSpecies> = Object.fromEntries(FISH_LIST.map((s) => [s.id, s]));

/** Item rarity for a fish's bag entry (the bag knows no "legendary"). */
export const fishItemRarity = (r: FishRarity) => (r === "legendary" ? "epic" : r);
