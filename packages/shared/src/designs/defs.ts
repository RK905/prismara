/**
 * Player-made outfits. A design is a small PNG painted in game onto a fixed template; there is
 * no mesh upload and no file picker. Designs are private: only their owner's client ever loads
 * one, so nothing a player paints is shown to anyone else until a review queue exists.
 */
export type DesignSlot = "shirt";

export interface DesignTemplate {
  slot: DesignSlot;
  name: string;
  /** Exact pixel size a saved design must have. */
  width: number;
  height: number;
}

/** The shirt wraps once around the body: the chest is the middle of the image, the back seam its edges. */
export const DESIGN_TEMPLATES: Record<DesignSlot, DesignTemplate> = {
  shirt: { slot: "shirt", name: "Shirt", width: 256, height: 128 },
};

/** No template may ever exceed this, whatever is added later. */
export const DESIGN_MAX_DIMENSION = 512;
export const DESIGN_MAX_BYTES = 200 * 1024;
export const DESIGN_SLOTS_PER_CHARACTER = 6;
export const DESIGN_NAME_MAX = 24;
/** Shortest time between two saves by one account. */
export const DESIGN_SAVE_COOLDOWN_MS = 2000;

export type DesignStatus = "private";

export interface DesignInfo {
  id: string;
  slot: DesignSlot;
  name: string;
  status: DesignStatus;
  bytes: number;
  updatedAt: number;
}

/** Why a design name can't be used, or null. */
export function designNameBlocker(raw: string): string | null {
  const name = String(raw ?? "").trim();
  if (name.length < 1) return "Give the design a name";
  if (name.length > DESIGN_NAME_MAX) return `A name can be at most ${DESIGN_NAME_MAX} characters`;
  if (!/^[A-Za-z0-9][A-Za-z0-9 '-]*$/.test(name)) return "Use letters, numbers, spaces, ' and -";
  return null;
}
