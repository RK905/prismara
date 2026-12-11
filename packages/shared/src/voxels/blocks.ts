export interface BlockDef {
  id: number;
  name: string;
  solid: boolean;
  color: [number, number, number];
  /** Atlas face index 0..n */
  face: number;
  transparent?: boolean;
  furniture?: boolean;
}

export const BLOCKS: Record<number, BlockDef> = {
  0: { id: 0, name: "air", solid: false, color: [0, 0, 0], face: 0 },
  1: { id: 1, name: "grass", solid: true, color: [0.35, 0.72, 0.35], face: 1 },
  2: { id: 2, name: "dirt", solid: true, color: [0.55, 0.38, 0.22], face: 2 },
  3: { id: 3, name: "stone", solid: true, color: [0.55, 0.55, 0.58], face: 3 },
  4: { id: 4, name: "wood", solid: true, color: [0.62, 0.42, 0.24], face: 4 },
  5: { id: 5, name: "leaves", solid: true, color: [0.25, 0.6, 0.3], face: 5, transparent: true },
  6: { id: 6, name: "sand", solid: true, color: [0.9, 0.82, 0.55], face: 6 },
  7: { id: 7, name: "crystal", solid: true, color: [0.55, 0.75, 1.0], face: 7 },
  8: { id: 8, name: "roof", solid: true, color: [0.75, 0.28, 0.28], face: 8 },
  9: { id: 9, name: "plank", solid: true, color: [0.78, 0.62, 0.4], face: 9 },
  10: { id: 10, name: "cobble", solid: true, color: [0.45, 0.45, 0.48], face: 10 },
  11: { id: 11, name: "flower", solid: false, color: [1, 0.45, 0.7], face: 11 },
  12: { id: 12, name: "water", solid: false, color: [0.25, 0.45, 0.9], face: 12, transparent: true },
  13: { id: 13, name: "path", solid: true, color: [0.7, 0.6, 0.4], face: 13 },
  14: { id: 14, name: "brick", solid: true, color: [0.7, 0.45, 0.35], face: 14 },
  15: { id: 15, name: "gold", solid: true, color: [0.95, 0.8, 0.25], face: 15 },
  16: { id: 16, name: "dark_stone", solid: true, color: [0.25, 0.22, 0.3], face: 16 },
  17: { id: 17, name: "prism_glow", solid: true, color: [0.7, 0.9, 1], face: 17 },
  18: { id: 18, name: "hedge", solid: true, color: [0.2, 0.5, 0.25], face: 18 },
  19: { id: 19, name: "cloth", solid: true, color: [0.9, 0.9, 0.95], face: 19 },
  20: { id: 20, name: "snow", solid: true, color: [0.93, 0.96, 1], face: 20 },
  21: { id: 21, name: "ice", solid: true, color: [0.62, 0.84, 0.98], face: 21 },
  22: { id: 22, name: "basalt", solid: true, color: [0.24, 0.2, 0.22], face: 22 },
  23: { id: 23, name: "magma", solid: true, color: [1, 0.48, 0.14], face: 23 },
  24: { id: 24, name: "ember_leaves", solid: true, color: [0.9, 0.42, 0.16], face: 24, transparent: true },
  25: { id: 25, name: "frost_leaves", solid: true, color: [0.72, 0.9, 0.95], face: 25, transparent: true },
  26: { id: 26, name: "ash", solid: true, color: [0.42, 0.38, 0.38], face: 26 },
  27: { id: 27, name: "coral", solid: true, color: [1, 0.5, 0.6], face: 27 },
  30: { id: 30, name: "chair", solid: true, color: [0.55, 0.35, 0.2], face: 4, furniture: true },
  31: { id: 31, name: "table", solid: true, color: [0.6, 0.4, 0.22], face: 4, furniture: true },
  32: { id: 32, name: "lamp", solid: true, color: [1, 0.95, 0.7], face: 17, furniture: true },
  33: { id: 33, name: "forge_station", solid: true, color: [0.3, 0.27, 0.32], face: 33, furniture: true },
};

export function isSolid(id: number): boolean {
  return BLOCKS[id]?.solid ?? false;
}
