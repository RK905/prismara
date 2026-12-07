import type { ClassId } from "../constants.js";

export type SkillKind = "active" | "passive" | "action";

export interface SkillDef {
  id: string;
  name: string;
  kind: SkillKind;
  spCost: number;
  epCost: number;
  cooldownMs: number;
  range: number;
  radius: number;
  damageMul: number;
  spRestore: number;
  description: string;
  /** Generates SP when used (filler) */
  isFiller?: boolean;
  /** Movement dash distance */
  dashDistance?: number;
  /** Heal amount (absolute or mul of max HP) */
  healMul?: number;
  /** Block damage reduction 0-1 */
  blockReduction?: number;
  /** Character level at which the skill becomes usable. */
  unlockLevel: number;
}

export interface ClassDef {
  id: ClassId;
  name: string;
  role: string;
  primaryStat: "str" | "int" | "dex";
  baseHp: number;
  hpPerLevel: number;
  baseAtk: number;
  atkPerLevel: number;
  baseDef: number;
  color: string;
  skills: SkillDef[];
}

export const CLASSES: Record<ClassId, ClassDef> = {
  bladewarden: {
    id: "bladewarden",
    name: "Bladewarden",
    role: "Melee Tank / DPS",
    primaryStat: "str",
    baseHp: 140,
    hpPerLevel: 18,
    baseAtk: 12,
    atkPerLevel: 2.2,
    baseDef: 8,
    color: "#4a90d9",
    skills: [
      {
        id: "bw_slash",
        unlockLevel: 1,
        name: "Core Slash",
        kind: "active",
        spCost: 0,
        epCost: 0,
        cooldownMs: 350,
        range: 2.2,
        radius: 1.2,
        damageMul: 1,
        spRestore: 12,
        isFiller: true,
        description: "Basic slash. Restores SP.",
      },
      {
        id: "bw_cleave",
        unlockLevel: 2,
        name: "Prism Cleave",
        kind: "active",
        spCost: 25,
        epCost: 0,
        cooldownMs: 1200,
        range: 2.5,
        radius: 2.4,
        damageMul: 1.8,
        spRestore: 0,
        description: "Wide arc slash.",
      },
      {
        id: "bw_guard",
        unlockLevel: 4,
        name: "Aegis Guard",
        kind: "active",
        spCost: 20,
        epCost: 0,
        cooldownMs: 8000,
        range: 0,
        radius: 0,
        damageMul: 0,
        spRestore: 0,
        blockReduction: 0.55,
        description: "Briefly reduce incoming damage.",
      },
      {
        id: "bw_smash",
        unlockLevel: 6,
        name: "Shatter Smash",
        kind: "active",
        spCost: 40,
        epCost: 0,
        cooldownMs: 5000,
        range: 2.8,
        radius: 2,
        damageMul: 2.6,
        spRestore: 0,
        description: "Heavy overhead smash.",
      },
      {
        id: "bw_dash",
        unlockLevel: 1,
        name: "Ward Dash",
        kind: "action",
        spCost: 0,
        epCost: 20,
        cooldownMs: 600,
        range: 0,
        radius: 0,
        damageMul: 0.4,
        spRestore: 0,
        dashDistance: 5,
        description: "Dash forward. Light hit on contact.",
      },
    ],
  },
  embermage: {
    id: "embermage",
    name: "Embermage",
    role: "Ranged Magic",
    primaryStat: "int",
    baseHp: 100,
    hpPerLevel: 12,
    baseAtk: 14,
    atkPerLevel: 2.6,
    baseDef: 4,
    color: "#e85d4c",
    skills: [
      {
        id: "em_bolt",
        unlockLevel: 1,
        name: "Ember Bolt",
        kind: "active",
        spCost: 0,
        epCost: 0,
        cooldownMs: 400,
        range: 12,
        radius: 0.8,
        damageMul: 1,
        spRestore: 14,
        isFiller: true,
        description: "Fire bolt. Restores SP.",
      },
      {
        id: "em_nova",
        unlockLevel: 2,
        name: "Solar Nova",
        kind: "active",
        spCost: 30,
        epCost: 0,
        cooldownMs: 2500,
        range: 10,
        radius: 3.5,
        damageMul: 1.6,
        spRestore: 0,
        description: "Explosion at target point.",
      },
      {
        id: "em_beam",
        unlockLevel: 6,
        name: "Prism Beam",
        kind: "active",
        spCost: 35,
        epCost: 0,
        cooldownMs: 4000,
        range: 14,
        radius: 1.2,
        damageMul: 2.4,
        spRestore: 0,
        description: "Piercing beam of light.",
      },
      {
        id: "em_ward",
        unlockLevel: 4,
        name: "Flame Ward",
        kind: "active",
        spCost: 25,
        epCost: 0,
        cooldownMs: 10000,
        range: 0,
        radius: 0,
        damageMul: 0,
        spRestore: 0,
        healMul: 0.2,
        description: "Heal a portion of max HP.",
      },
      {
        id: "em_blink",
        unlockLevel: 1,
        name: "Ash Blink",
        kind: "action",
        spCost: 0,
        epCost: 20,
        cooldownMs: 700,
        range: 0,
        radius: 0,
        damageMul: 0,
        spRestore: 0,
        dashDistance: 6,
        description: "Short teleport forward.",
      },
    ],
  },
  pathfinder: {
    id: "pathfinder",
    name: "Pathfinder",
    role: "Ranged Physical",
    primaryStat: "dex",
    baseHp: 110,
    hpPerLevel: 14,
    baseAtk: 13,
    atkPerLevel: 2.4,
    baseDef: 5,
    color: "#3cb371",
    skills: [
      {
        id: "pf_shot",
        unlockLevel: 1,
        name: "Quick Shot",
        kind: "active",
        spCost: 0,
        epCost: 0,
        cooldownMs: 320,
        range: 13,
        radius: 0.6,
        damageMul: 1,
        spRestore: 11,
        isFiller: true,
        description: "Basic arrow. Restores SP.",
      },
      {
        id: "pf_volley",
        unlockLevel: 2,
        name: "Rain Volley",
        kind: "active",
        spCost: 28,
        epCost: 0,
        cooldownMs: 2200,
        range: 12,
        radius: 3,
        damageMul: 1.5,
        spRestore: 0,
        description: "AoE arrow rain.",
      },
      {
        id: "pf_pierce",
        unlockLevel: 6,
        name: "Piercing Mark",
        kind: "active",
        spCost: 32,
        epCost: 0,
        cooldownMs: 3500,
        range: 15,
        radius: 0.8,
        damageMul: 2.5,
        spRestore: 0,
        description: "High single-target shot.",
      },
      {
        id: "pf_trap",
        unlockLevel: 4,
        name: "Snare Trap",
        kind: "active",
        spCost: 22,
        epCost: 0,
        cooldownMs: 6000,
        range: 8,
        radius: 2,
        damageMul: 0.8,
        spRestore: 0,
        description: "Place a damage snare.",
      },
      {
        id: "pf_roll",
        unlockLevel: 1,
        name: "Trail Roll",
        kind: "action",
        spCost: 0,
        epCost: 20,
        cooldownMs: 550,
        range: 0,
        radius: 1.5,
        damageMul: 0.5,
        spRestore: 0,
        dashDistance: 4.5,
        description: "Dodge roll with light hit.",
      },
    ],
  },
  duskblade: {
    id: "duskblade",
    name: "Duskblade",
    role: "Melee Rogue",
    primaryStat: "dex",
    baseHp: 105,
    hpPerLevel: 13,
    baseAtk: 14,
    atkPerLevel: 2.5,
    baseDef: 5,
    color: "#9b6bff",
    skills: [
      {
        id: "db_fang",
        unlockLevel: 1,
        name: "Twin Fang",
        kind: "active",
        spCost: 0,
        epCost: 0,
        cooldownMs: 280,
        range: 2,
        radius: 1.1,
        damageMul: 0.85,
        spRestore: 10,
        isFiller: true,
        description: "Two quick cuts. Restores SP.",
      },
      {
        id: "db_flurry",
        unlockLevel: 2,
        name: "Dusk Flurry",
        kind: "active",
        spCost: 22,
        epCost: 0,
        cooldownMs: 1500,
        range: 2.2,
        radius: 1.7,
        damageMul: 2,
        spRestore: 0,
        description: "A whirl of blades around you.",
      },
      {
        id: "db_veil",
        unlockLevel: 4,
        name: "Smoke Veil",
        kind: "active",
        spCost: 20,
        epCost: 0,
        cooldownMs: 9000,
        range: 0,
        radius: 0,
        damageMul: 0,
        spRestore: 0,
        blockReduction: 0.45,
        description: "Slip into smoke: blows glance off you for a moment.",
      },
      {
        id: "db_throw",
        unlockLevel: 6,
        name: "Shadow Fang",
        kind: "active",
        spCost: 36,
        epCost: 0,
        cooldownMs: 4500,
        range: 9,
        radius: 0.9,
        damageMul: 2.8,
        spRestore: 0,
        description: "Hurl a dagger that bites deep.",
      },
      {
        id: "db_step",
        unlockLevel: 1,
        name: "Shade Step",
        kind: "action",
        spCost: 0,
        epCost: 20,
        cooldownMs: 500,
        range: 0,
        radius: 1.5,
        damageMul: 0.5,
        spRestore: 0,
        dashDistance: 5.5,
        description: "Dart forward, cutting what you pass.",
      },
    ],
  },
};

export function getClass(id: ClassId): ClassDef {
  return CLASSES[id];
}

export function getSkill(classId: ClassId, skillId: string): SkillDef | undefined {
  return CLASSES[classId].skills.find((s) => s.id === skillId);
}

export const skillUnlocked = (skill: SkillDef, level: number) => level >= skill.unlockLevel;

/** Skills a character gains on reaching exactly this level. */
export function skillsUnlockedAt(classId: ClassId, level: number): SkillDef[] {
  return CLASSES[classId].skills.filter((s) => s.unlockLevel === level && level > 1);
}
