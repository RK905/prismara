import { ITEMS, type ItemDef } from "../items/defs.js";

export interface ShopDef {
  /** NPC who runs it. */
  npcId: string;
  name: string;
  /** Item ids for sale, in display order. Stock is unlimited. */
  stock: string[];
}

export const SHOPS: Record<string, ShopDef> = {
  marin: {
    npcId: "marin",
    name: "Marin's Tackle",
    stock: ["bamboo_rod", "coral_rod", "tidecaller_rod"],
  },
  borin: {
    npcId: "borin",
    name: "Borin's Goods",
    stock: [
      "health_vial",
      "greater_vial",
      "fox_whistle",
      "wooden_blade",
      "ember_rod",
      "reed_bow",
      "thorn_dagger",
      "cloth_vest",
      "leather_cap",
      "traveler_pants",
      "copper_ring",
      "meadow_blade",
      "meadow_staff",
      "meadow_bow",
      "meadow_dagger",
      "meadow_hood",
      "meadow_tunic",
      "meadow_greaves",
      "block_pack_wood",
      "block_pack_stone",
      "block_pack_crystal",
      "furniture_chair",
      "furniture_table",
      "furniture_lamp",
    ],
  },
};

/** Shards a vendor charges for one. */
export const buyPrice = (def: ItemDef) => def.value;

/** Shards a vendor pays for one. Always well under the buy price. */
export const sellPrice = (def: ItemDef) => Math.max(1, Math.floor(def.value * 0.4));

/** How many of an item still fit in a bag (40 slots, one stack per stackable item). */
export function bagRoomFor(inventory: { itemId: string; qty: number }[], itemId: string, bagSize = 40): number {
  const def = ITEMS[itemId];
  if (!def) return 0;
  if (def.stackable) {
    const have = inventory.find((s) => s.itemId === itemId);
    if (have) return Math.max(0, def.maxStack - have.qty);
    return inventory.length < bagSize ? def.maxStack : 0;
  }
  return Math.max(0, bagSize - inventory.length);
}
