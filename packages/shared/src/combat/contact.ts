/**
 * Bodies bumping into each other: players and mobs block one another, and walking into a hostile
 * mob hurts. The server decides; the client predicts with the same numbers so nothing rubber-bands.
 */

/** How big a mob's model is drawn, relative to a plain cube slime. Collision follows the model. */
export function mobScale(type: string, isBoss: boolean, isElite: boolean): number {
  const scales: Record<string, number> = {
    sunveil_brute: 1.55,
    ember_wisp: 0.9,
    ash_crawler: 1.1,
    magma_golem: 1.45,
    cinder_drake: 1.7,
    frost_hare: 0.95,
    ice_shardling: 1.15,
    snow_stalker: 1.4,
    frost_colossus: 1.8,
    glass_acolyte: 1.25,
    prism_sentinel: 1.5,
    jolly_slime: 1,
    gingerbrute: 1.15,
    tinsel_mite: 1.05,
    coalheart: 1.55,
  };
  let scale = scales[type] ?? 1;
  if (type === "hollow_warden" || isBoss) scale = type === "glass_seraph" ? 2.6 : 2.2;
  if (isElite) scale *= 1.25;
  return scale;
}

/** Radius of a mob's body on the ground. A cube slime is 0.74 wide; a little under half keeps corners soft. */
export function mobRadius(type: string, isBoss: boolean, isElite: boolean): number {
  return 0.34 * mobScale(type, isBoss, isElite);
}

/** A player's body against mobs. Slightly wider than the wall radius so a touch reads as a touch. */
export const PLAYER_BODY_RADIUS = 0.35;
/** Bodies further apart than this in height (jumping over, a ledge) do not block each other. */
export const BODY_BLOCK_HEIGHT = 1.4;
/** Extra reach beyond touching that still counts as contact for damage. */
export const CONTACT_REACH = 0.18;
/** Contact damage as a share of the mob's attack. Elites and bosses add their multipliers on top. */
export const CONTACT_DAMAGE_MUL = 0.55;
export const CONTACT_ELITE_MUL = 1.5;
export const CONTACT_BOSS_MUL = 1.3;
/** After a bump the player cannot be bumped again for this long. */
export const CONTACT_INVULN_MS = 900;
/** How far a bump throws the player, and over how long. */
export const KNOCKBACK_DISTANCE = 1.8;
export const KNOCKBACK_MS = 280;
/** How far a hit pushes a mob back, and how long it staggers (no chasing, no swinging). */
export const MOB_HIT_PUSH = 0.28;
export const MOB_CRIT_PUSH = 0.55;
export const MOB_STAGGER_MS = 220;

/** Where `px, pz` ends up when pushed out of a body at `bx, bz` that it may not get closer to than `minD`. */
export function pushOutOf(px: number, pz: number, bx: number, bz: number, minD: number, fromX: number, fromZ: number): { x: number; z: number } {
  const dx = px - bx;
  const dz = pz - bz;
  const d = Math.hypot(dx, dz);
  if (d >= minD) return { x: px, z: pz };
  // already inside before this step: let it move as long as it is not moving further in
  const before = Math.hypot(fromX - bx, fromZ - bz);
  if (before < minD && d >= before) return { x: px, z: pz };
  if (d < 1e-4) {
    // dead centre: push back the way it came
    const fx = fromX - bx;
    const fz = fromZ - bz;
    const fl = Math.hypot(fx, fz) || 1;
    return { x: bx + (fx / fl) * minD, z: bz + (fz / fl) * minD };
  }
  // onto the edge of the circle: moving at it at an angle slides round it
  const out = before < minD ? before : minD;
  return { x: bx + (dx / d) * out, z: bz + (dz / d) * out };
}
