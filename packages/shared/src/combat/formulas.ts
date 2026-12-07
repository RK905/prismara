import { MAX_EP, MAX_SP, type ClassId } from "../constants.js";
import { getClass, type SkillDef } from "../classes/defs.js";

export interface CombatStats {
  level: number;
  classId: ClassId;
  atk: number;
  def: number;
  maxHp: number;
  critChance: number;
  critMul: number;
}

export function statsFor(classId: ClassId, level: number): CombatStats {
  const c = getClass(classId);
  const lvl = Math.max(1, Math.min(20, level));
  return {
    level: lvl,
    classId,
    atk: c.baseAtk + c.atkPerLevel * (lvl - 1),
    def: c.baseDef + Math.floor((lvl - 1) * 0.6),
    maxHp: c.baseHp + c.hpPerLevel * (lvl - 1),
    critChance: 0.08 + (lvl - 1) * 0.004,
    critMul: 1.5,
  };
}

export function xpToNext(level: number): number {
  return Math.floor(80 + level * level * 35);
}

/**
 * Damage multiplier for hitting something `gap` levels above you (negative: below you).
 * Two levels either way is an even fight; past that, punching up falls off 10% a level
 * and punching down gains 5% a level.
 */
export function levelGapMul(gap: number): number {
  if (gap > 2) return Math.max(0.3, 1 - 0.1 * (gap - 2));
  if (gap < -2) return Math.min(1.5, 1 + 0.05 * (-gap - 2));
  return 1;
}

/** Multiplier on a mob's hit against a player `gap` levels below it (negative: above it). */
export function levelThreatMul(gap: number): number {
  if (gap > 2) return Math.min(2.2, 1 + 0.12 * (gap - 2));
  if (gap < -2) return Math.max(0.5, 1 - 0.08 * (-gap - 2));
  return 1;
}

export function computeDamage(
  attacker: CombatStats,
  defenderDef: number,
  skill: SkillDef,
  rng: () => number = Math.random,
  levelGap = 0
): { damage: number; crit: boolean } {
  if (skill.damageMul <= 0) return { damage: 0, crit: false };
  const raw = attacker.atk * skill.damageMul;
  const mitigated = raw * (100 / (100 + defenderDef * 4)) * levelGapMul(levelGap);
  const crit = rng() < attacker.critChance;
  const damage = Math.max(1, Math.round(mitigated * (crit ? attacker.critMul : 1)));
  return { damage, crit };
}

export function canAffordSkill(
  skill: SkillDef,
  sp: number,
  ep: number,
  now: number,
  lastUsedAt: number
): boolean {
  if (now - lastUsedAt < skill.cooldownMs) return false;
  if (sp < skill.spCost) return false;
  if (ep < skill.epCost) return false;
  return true;
}

export function applyResourceCosts(
  skill: SkillDef,
  sp: number,
  ep: number
): { sp: number; ep: number } {
  return {
    sp: Math.min(MAX_SP, Math.max(0, sp - skill.spCost + (skill.spRestore || 0))),
    ep: Math.min(MAX_EP, Math.max(0, ep - skill.epCost)),
  };
}

/** Passive regen per second */
export const SP_REGEN_PER_SEC = 4;
export const EP_REGEN_PER_SEC = 22;
export const EP_REGEN_DELAY_MS = 1000;
export const HP_REGEN_PER_SEC = 2;
