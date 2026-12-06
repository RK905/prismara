export type ItemType = "weapon" | "armor" | "consumable" | "material" | "furniture" | "block";
export type EquipSlot = "weapon" | "head" | "chest" | "legs" | "accessory";

export interface ItemDef {
  id: string;
  name: string;
  type: ItemType;
  slot?: EquipSlot;
  stackable: boolean;
  maxStack: number;
  atk?: number;
  def?: number;
  hp?: number;
  heal?: number;
  value: number;
  rarity: "common" | "uncommon" | "rare" | "epic";
  description: string;
  /** For furniture / placeable */
  placeBlockId?: number;
}

export const ITEMS: Record<string, ItemDef> = {
  wooden_blade: {
    id: "wooden_blade",
    name: "Wooden Blade",
    type: "weapon",
    slot: "weapon",
    stackable: false,
    maxStack: 1,
    atk: 4,
    value: 20,
    rarity: "common",
    description: "Starter blade for Bladewardens.",
  },
  ember_rod: {
    id: "ember_rod",
    name: "Ember Rod",
    type: "weapon",
    slot: "weapon",
    stackable: false,
    maxStack: 1,
    atk: 5,
    value: 20,
    rarity: "common",
    description: "Starter staff for Embermages.",
  },
  reed_bow: {
    id: "reed_bow",
    name: "Reed Bow",
    type: "weapon",
    slot: "weapon",
    stackable: false,
    maxStack: 1,
    atk: 4,
    value: 20,
    rarity: "common",
    description: "Starter bow for Pathfinders.",
  },
  cloth_vest: {
    id: "cloth_vest",
    name: "Cloth Vest",
    type: "armor",
    slot: "chest",
    stackable: false,
    maxStack: 1,
    def: 3,
    hp: 10,
    value: 15,
    rarity: "common",
    description: "Light starter armor.",
  },
  meadow_blade: {
    id: "meadow_blade",
    name: "Meadow Blade",
    type: "weapon",
    slot: "weapon",
    stackable: false,
    maxStack: 1,
    atk: 10,
    value: 80,
    rarity: "uncommon",
    description: "Forged from Sunveil ore.",
  },
  meadow_staff: {
    id: "meadow_staff",
    name: "Meadow Staff",
    type: "weapon",
    slot: "weapon",
    stackable: false,
    maxStack: 1,
    atk: 11,
    value: 80,
    rarity: "uncommon",
    description: "Channeling staff of wild light.",
  },
  meadow_bow: {
    id: "meadow_bow",
    name: "Meadow Bow",
    type: "weapon",
    slot: "weapon",
    stackable: false,
    maxStack: 1,
    atk: 10,
    value: 80,
    rarity: "uncommon",
    description: "Ashwood bow with prism tips.",
  },
  prism_mail: {
    id: "prism_mail",
    name: "Prism Mail",
    type: "armor",
    slot: "chest",
    stackable: false,
    maxStack: 1,
    def: 8,
    hp: 35,
    value: 120,
    rarity: "rare",
    description: "Armor fused with cracked prism shards.",
  },
  shard_core: {
    id: "shard_core",
    name: "Shard Core",
    type: "material",
    stackable: true,
    maxStack: 99,
    value: 5,
    rarity: "common",
    description: "Condensed light cube fragment.",
  },
  slime_gel: {
    id: "slime_gel",
    name: "Slime Gel",
    type: "material",
    stackable: true,
    maxStack: 99,
    value: 3,
    rarity: "common",
    description: "Sticky residue from cube-slimes.",
  },
  health_vial: {
    id: "health_vial",
    name: "Health Vial",
    type: "consumable",
    stackable: true,
    maxStack: 20,
    heal: 60,
    value: 12,
    rarity: "common",
    description: "Restores 60 HP.",
  },
  boss_prism_heart: {
    id: "boss_prism_heart",
    name: "Prism Heart",
    type: "material",
    stackable: true,
    maxStack: 10,
    value: 200,
    rarity: "epic",
    description: "Heart of the Hollow Prism Warden.",
  },
  furniture_chair: {
    id: "furniture_chair",
    name: "Oak Chair",
    type: "furniture",
    stackable: true,
    maxStack: 20,
    value: 25,
    rarity: "common",
    description: "A simple placeable chair.",
    placeBlockId: 30,
  },
  furniture_table: {
    id: "furniture_table",
    name: "Oak Table",
    type: "furniture",
    stackable: true,
    maxStack: 20,
    value: 35,
    rarity: "common",
    description: "A sturdy table.",
    placeBlockId: 31,
  },
  furniture_lamp: {
    id: "furniture_lamp",
    name: "Prism Lamp",
    type: "furniture",
    stackable: true,
    maxStack: 20,
    value: 40,
    rarity: "uncommon",
    description: "Soft glowing lamp.",
    placeBlockId: 32,
  },
  block_pack_wood: {
    id: "block_pack_wood",
    name: "Wood Blocks",
    type: "block",
    stackable: true,
    maxStack: 99,
    value: 2,
    rarity: "common",
    description: "Placeable wood cubes.",
    placeBlockId: 4,
  },
  block_pack_stone: {
    id: "block_pack_stone",
    name: "Stone Blocks",
    type: "block",
    stackable: true,
    maxStack: 99,
    value: 2,
    rarity: "common",
    description: "Placeable stone cubes.",
    placeBlockId: 3,
  },
  block_pack_crystal: {
    id: "block_pack_crystal",
    name: "Crystal Blocks",
    type: "block",
    stackable: true,
    maxStack: 99,
    value: 8,
    rarity: "uncommon",
    description: "Placeable crystal cubes.",
    placeBlockId: 7,
  },
};

export function starterLoadout(classId: string): { itemId: string; qty: number }[] {
  const weapon =
    classId === "bladewarden"
      ? "wooden_blade"
      : classId === "embermage"
        ? "ember_rod"
        : "reed_bow";
  return [
    { itemId: weapon, qty: 1 },
    { itemId: "cloth_vest", qty: 1 },
    { itemId: "health_vial", qty: 5 },
    { itemId: "block_pack_wood", qty: 40 },
    { itemId: "block_pack_stone", qty: 40 },
    { itemId: "furniture_chair", qty: 2 },
    { itemId: "furniture_table", qty: 1 },
    { itemId: "furniture_lamp", qty: 1 },
  ];
}

export interface DropTableEntry {
  itemId: string;
  chance: number;
  min: number;
  max: number;
}

export const MOB_DROPS: Record<string, DropTableEntry[]> = {
  cube_slime: [
    { itemId: "slime_gel", chance: 0.7, min: 1, max: 2 },
    { itemId: "shard_core", chance: 0.25, min: 1, max: 1 },
    { itemId: "health_vial", chance: 0.1, min: 1, max: 1 },
  ],
  meadow_sprout: [
    { itemId: "shard_core", chance: 0.5, min: 1, max: 2 },
    { itemId: "block_pack_wood", chance: 0.2, min: 2, max: 5 },
  ],
  prism_mite: [
    { itemId: "shard_core", chance: 0.6, min: 1, max: 3 },
    { itemId: "block_pack_crystal", chance: 0.15, min: 1, max: 3 },
  ],
  sunveil_brute: [
    { itemId: "shard_core", chance: 0.9, min: 2, max: 4 },
    { itemId: "meadow_blade", chance: 0.08, min: 1, max: 1 },
    { itemId: "meadow_staff", chance: 0.08, min: 1, max: 1 },
    { itemId: "meadow_bow", chance: 0.08, min: 1, max: 1 },
    { itemId: "prism_mail", chance: 0.05, min: 1, max: 1 },
  ],
  hollow_warden: [
    { itemId: "boss_prism_heart", chance: 1, min: 1, max: 1 },
    { itemId: "prism_mail", chance: 0.4, min: 1, max: 1 },
    { itemId: "meadow_blade", chance: 0.25, min: 1, max: 1 },
    { itemId: "meadow_staff", chance: 0.25, min: 1, max: 1 },
    { itemId: "meadow_bow", chance: 0.25, min: 1, max: 1 },
    { itemId: "block_pack_crystal", chance: 1, min: 10, max: 20 },
  ],
};
