import * as THREE from "three";

/**
 * Procedural "hand-painted" block textures. Every tile is painted on a canvas once
 * and cached. The look we're going for: saturated base colour, soft painterly
 * blotches, swirl/grain detail, and a chunky bevel so every cube reads as a cube.
 */

export type FaceKind = "top" | "side" | "bottom";

const SIZE = 128;
const cache = new Map<string, THREE.CanvasTexture>();

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function hex(c: string, k = 1, a = 1) {
  const n = parseInt(c.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * k));
  const b = Math.min(255, Math.round((n & 255) * k));
  return `rgba(${r},${g},${b},${a})`;
}

function blotches(ctx: CanvasRenderingContext2D, r: () => number, color: string, count: number, min: number, max: number, alpha = 0.35) {
  for (let i = 0; i < count; i++) {
    const x = r() * SIZE;
    const y = r() * SIZE;
    const rad = min + r() * (max - min);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, hex(color, 1, alpha));
    g.addColorStop(1, hex(color, 1, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
}

function swirls(ctx: CanvasRenderingContext2D, r: () => number, color: string, count: number, alpha = 0.35) {
  ctx.strokeStyle = hex(color, 1, alpha);
  ctx.lineCap = "round";
  for (let i = 0; i < count; i++) {
    const x = 14 + r() * (SIZE - 28);
    const y = 14 + r() * (SIZE - 28);
    const rad = 4 + r() * 6;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(x, y, rad, r() * Math.PI, r() * Math.PI + Math.PI * 1.3);
    ctx.stroke();
  }
}

function bevel(ctx: CanvasRenderingContext2D, strength = 1) {
  const w = 7;
  // highlight top + left
  let g = ctx.createLinearGradient(0, 0, 0, w * 2);
  g.addColorStop(0, `rgba(255,255,240,${0.32 * strength})`);
  g.addColorStop(1, "rgba(255,255,240,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, w * 2);
  g = ctx.createLinearGradient(0, 0, w * 2, 0);
  g.addColorStop(0, `rgba(255,255,240,${0.18 * strength})`);
  g.addColorStop(1, "rgba(255,255,240,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w * 2, SIZE);
  // shade bottom + right
  g = ctx.createLinearGradient(0, SIZE, 0, SIZE - w * 2);
  g.addColorStop(0, `rgba(30,12,20,${0.38 * strength})`);
  g.addColorStop(1, "rgba(30,12,20,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, SIZE - w * 2, SIZE, w * 2);
  g = ctx.createLinearGradient(SIZE, 0, SIZE - w * 2, 0);
  g.addColorStop(0, `rgba(30,12,20,${0.24 * strength})`);
  g.addColorStop(1, "rgba(30,12,20,0)");
  ctx.fillStyle = g;
  ctx.fillRect(SIZE - w * 2, 0, w * 2, SIZE);
  // crisp outline
  ctx.strokeStyle = `rgba(40,20,20,${0.28 * strength})`;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, SIZE - 2, SIZE - 2);
}

function grassTop(ctx: CanvasRenderingContext2D, r: () => number, base = "#5fc23f", light = "#8fe05a", dark = "#3f9a2f") {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, SIZE, SIZE);
  blotches(ctx, r, dark, 10, 14, 30, 0.45);
  blotches(ctx, r, light, 10, 10, 26, 0.5);
  // blade strokes
  for (let i = 0; i < 70; i++) {
    const x = r() * SIZE;
    const y = r() * SIZE;
    ctx.strokeStyle = hex(r() > 0.5 ? light : dark, 1, 0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 2, y - 4, x + (r() - 0.5) * 6, y - 8);
    ctx.stroke();
  }
  swirls(ctx, r, light, 3, 0.45);
}

function dirt(ctx: CanvasRenderingContext2D, r: () => number, base = "#9a6438") {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, SIZE, SIZE);
  blotches(ctx, r, "#6e4224", 12, 10, 26, 0.5);
  blotches(ctx, r, "#b97f4c", 8, 8, 20, 0.45);
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = hex("#5a341c", 1, 0.5);
    ctx.beginPath();
    ctx.ellipse(r() * SIZE, r() * SIZE, 2 + r() * 3, 1.5 + r() * 2, r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  swirls(ctx, r, "#5a341c", 4, 0.4);
}

function grassSide(ctx: CanvasRenderingContext2D, r: () => number, base = "#5fc23f", dark = "#3f9a2f") {
  dirt(ctx, r);
  // grass lip with drips
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(SIZE, 0);
  let x = SIZE;
  ctx.lineTo(SIZE, 30);
  while (x > 0) {
    const w = 10 + r() * 14;
    const depth = 26 + r() * 18;
    ctx.quadraticCurveTo(x - w / 2, depth + 8, x - w, 28 + r() * 6);
    x -= w;
  }
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = hex(dark, 1, 0.8);
  ctx.lineWidth = 3;
  ctx.stroke();
  blotches(ctx, r, "#8fe05a", 5, 6, 14, 0.4);
}

function wood(ctx: CanvasRenderingContext2D, r: () => number, face: FaceKind) {
  if (face === "top" || face === "bottom") {
    ctx.fillStyle = "#d3a265";
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.strokeStyle = "rgba(120,72,36,0.55)";
    for (let i = 1; i < 6; i++) {
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(SIZE / 2 + r() * 3, SIZE / 2 + r() * 3, i * 11, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = "#7a4a26";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, SIZE - 10, SIZE - 10);
    return;
  }
  ctx.fillStyle = "#8a5530";
  ctx.fillRect(0, 0, SIZE, SIZE);
  for (let i = 0; i < 9; i++) {
    const x = r() * SIZE;
    ctx.strokeStyle = hex(r() > 0.5 ? "#5e3519" : "#a86c3e", 1, 0.7);
    ctx.lineWidth = 3 + r() * 3;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 6, 40, x - 6, 80, x + 3, SIZE);
    ctx.stroke();
  }
  swirls(ctx, r, "#4d2a12", 2, 0.45);
}

function planks(ctx: CanvasRenderingContext2D, r: () => number, base = "#c9955a") {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, SIZE, SIZE);
  const rows = 4;
  const h = SIZE / rows;
  for (let i = 0; i < rows; i++) {
    const k = 0.9 + r() * 0.2;
    ctx.fillStyle = hex(base, k);
    ctx.fillRect(0, i * h, SIZE, h);
    ctx.strokeStyle = "rgba(90,50,20,0.35)";
    ctx.lineWidth = 1.5;
    for (let g = 0; g < 3; g++) {
      const y = i * h + 6 + r() * (h - 12);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(40, y + 3, 80, y - 3, SIZE, y + 1);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(70,36,14,0.65)";
    ctx.fillRect(0, i * h + h - 3, SIZE, 3);
    const seam = (i % 2) * 64 + 32;
    ctx.fillRect(seam, i * h, 3, h);
    ctx.fillStyle = "rgba(60,40,30,0.7)";
    ctx.beginPath();
    ctx.arc(seam - 7, i * h + h / 2, 2.2, 0, Math.PI * 2);
    ctx.arc(seam + 10, i * h + h / 2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function stone(ctx: CanvasRenderingContext2D, r: () => number, base: string, crack: string) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, SIZE, SIZE);
  blotches(ctx, r, "#1a1830", 8, 12, 28, 0.18);
  blotches(ctx, r, "#ffffff", 6, 8, 20, 0.12);
  ctx.strokeStyle = crack;
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    let x = r() * SIZE;
    let y = r() * SIZE;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      x += (r() - 0.5) * 30;
      y += (r() - 0.5) * 30;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function cobble(ctx: CanvasRenderingContext2D, r: () => number) {
  ctx.fillStyle = "#6b6f7a";
  ctx.fillRect(0, 0, SIZE, SIZE);
  const cells = [
    [4, 4, 58, 40], [66, 4, 58, 28], [4, 48, 38, 36], [46, 48, 44, 40], [94, 36, 30, 52],
    [4, 88, 54, 36], [62, 92, 62, 32],
  ];
  for (const [x, y, w, h] of cells) {
    const k = 0.92 + r() * 0.2;
    ctx.fillStyle = hex("#a3a8b4", k);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.beginPath();
    ctx.roundRect(x + 3, y + 3, w - 6, 6, 4);
    ctx.fill();
    ctx.fillStyle = "rgba(20,20,40,0.22)";
    ctx.beginPath();
    ctx.roundRect(x + 2, y + h - 6, w - 4, 5, 3);
    ctx.fill();
  }
}

function pathTile(ctx: CanvasRenderingContext2D, r: () => number) {
  ctx.fillStyle = "#e2c48a";
  ctx.fillRect(0, 0, SIZE, SIZE);
  blotches(ctx, r, "#c9a46a", 8, 10, 26, 0.55);
  blotches(ctx, r, "#f6e2b0", 6, 8, 20, 0.6);
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = "rgba(150,110,60,0.45)";
    ctx.beginPath();
    ctx.ellipse(r() * SIZE, r() * SIZE, 2 + r() * 2, 1.5 + r() * 1.5, r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function brick(ctx: CanvasRenderingContext2D, r: () => number, base = "#c46a4a") {
  ctx.fillStyle = "#e9d6bd";
  ctx.fillRect(0, 0, SIZE, SIZE);
  const rows = 5;
  const h = SIZE / rows;
  for (let i = 0; i < rows; i++) {
    const off = (i % 2) * 24;
    for (let x = -off; x < SIZE; x += 48) {
      ctx.fillStyle = hex(base, 0.88 + r() * 0.22);
      ctx.beginPath();
      ctx.roundRect(x + 2, i * h + 2, 44, h - 4, 4);
      ctx.fill();
      ctx.fillStyle = "rgba(255,240,220,0.22)";
      ctx.fillRect(x + 4, i * h + 3, 40, 3);
    }
  }
}

function roof(ctx: CanvasRenderingContext2D, r: () => number, base = "#d9464a") {
  ctx.fillStyle = hex(base, 0.7);
  ctx.fillRect(0, 0, SIZE, SIZE);
  const rows = 4;
  const h = SIZE / rows;
  for (let i = 0; i < rows; i++) {
    const off = (i % 2) * 16;
    for (let x = -off; x < SIZE; x += 32) {
      ctx.fillStyle = hex(base, 0.92 + r() * 0.16);
      ctx.beginPath();
      ctx.moveTo(x + 1, i * h);
      ctx.lineTo(x + 31, i * h);
      ctx.lineTo(x + 31, i * h + h - 8);
      ctx.quadraticCurveTo(x + 16, i * h + h + 2, x + 1, i * h + h - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,230,220,0.3)";
      ctx.fillRect(x + 4, i * h + 2, 24, 3);
    }
  }
}

function leaves(ctx: CanvasRenderingContext2D, r: () => number, base = "#3fae4a", light = "#7fdc5c", dark = "#257a34") {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, SIZE, SIZE);
  for (let i = 0; i < 46; i++) {
    const x = r() * SIZE;
    const y = r() * SIZE;
    const rad = 8 + r() * 10;
    ctx.fillStyle = hex(r() > 0.5 ? dark : base, 1, 0.9);
    ctx.beginPath();
    ctx.arc(x, y + 3, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hex(light, 1, 0.75);
    ctx.beginPath();
    ctx.arc(x - 2, y - 2, rad * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
}

function sand(ctx: CanvasRenderingContext2D, r: () => number) {
  ctx.fillStyle = "#f2d98e";
  ctx.fillRect(0, 0, SIZE, SIZE);
  blotches(ctx, r, "#e0bf6a", 10, 10, 24, 0.5);
  for (let i = 0; i < 80; i++) {
    ctx.fillStyle = r() > 0.5 ? "rgba(255,250,220,0.7)" : "rgba(180,140,70,0.5)";
    ctx.fillRect(r() * SIZE, r() * SIZE, 2, 2);
  }
}

function crystal(ctx: CanvasRenderingContext2D, r: () => number, a: string, b: string) {
  const g = ctx.createLinearGradient(0, 0, SIZE, SIZE);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(r() * SIZE, 0);
    ctx.lineTo(r() * SIZE, SIZE);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.beginPath();
  ctx.moveTo(18, 18);
  ctx.lineTo(54, 18);
  ctx.lineTo(18, 54);
  ctx.closePath();
  ctx.fill();
}

function gold(ctx: CanvasRenderingContext2D) {
  const g = ctx.createLinearGradient(0, 0, 0, SIZE);
  g.addColorStop(0, "#ffe27a");
  g.addColorStop(1, "#e7a52c");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.strokeStyle = "#a8631a";
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, SIZE - 20, SIZE - 20);
  // star glyph
  ctx.fillStyle = "#fff6c8";
  ctx.strokeStyle = "#a8631a";
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? 14 : 32;
    ctx.lineTo(64 + Math.cos(a) * rad, 66 + Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function cloth(ctx: CanvasRenderingContext2D, r: () => number) {
  ctx.fillStyle = "#f4f1ea";
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = "#e45b5b";
  for (let x = 0; x < SIZE; x += 32) ctx.fillRect(x, 0, 16, SIZE);
  blotches(ctx, r, "#ffffff", 5, 10, 20, 0.2);
}

function painter(id: number, face: FaceKind): (ctx: CanvasRenderingContext2D, r: () => number) => void {
  switch (id) {
    case 1:
      return face === "top" ? (c, r) => grassTop(c, r) : face === "side" ? (c, r) => grassSide(c, r) : (c, r) => dirt(c, r);
    case 101: // meadow border grass (slightly yellower)
      return face === "top"
        ? (c, r) => grassTop(c, r, "#7ccc3e", "#b2e866", "#57a52f")
        : face === "side"
          ? (c, r) => grassSide(c, r, "#7ccc3e", "#57a52f")
          : (c, r) => dirt(c, r);
    case 2:
      return (c, r) => dirt(c, r);
    case 3:
      return (c, r) => stone(c, r, "#9aa1ad", "rgba(60,64,80,0.45)");
    case 4:
    case 30:
    case 31:
      return (c, r) => wood(c, r, face);
    case 5:
      return (c, r) => leaves(c, r);
    case 105: // pine
      return (c, r) => leaves(c, r, "#2f9a5a", "#5fd08a", "#1d6b3e");
    case 6:
      return (c, r) => sand(c, r);
    case 7:
      return (c, r) => crystal(c, r, "#9fe3ff", "#5a8cff");
    case 8:
      return face === "bottom" ? (c, r) => planks(c, r) : (c, r) => roof(c, r);
    case 9:
      return (c, r) => planks(c, r);
    case 10:
      return (c, r) => cobble(c, r);
    case 13:
      return (c, r) => pathTile(c, r);
    case 14:
      return (c, r) => brick(c, r);
    case 15:
      return (c) => gold(c);
    case 16:
      return (c, r) => stone(c, r, "#4a4262", "rgba(170,140,255,0.35)");
    case 17:
    case 32:
      return (c, r) => crystal(c, r, "#e0f7ff", "#a78bff");
    case 33: // forge station: an anvil plate on top, a glowing firebox in each side
      return (c, r) => {
        stone(c, r, "#4b4552", "rgba(0,0,0,0.3)");
        if (face === "top") {
          c.fillStyle = "#2a2730";
          c.fillRect(SIZE * 0.16, SIZE * 0.3, SIZE * 0.68, SIZE * 0.4);
          c.fillStyle = "#8d8f9c";
          c.fillRect(SIZE * 0.2, SIZE * 0.34, SIZE * 0.6, SIZE * 0.32);
          c.fillStyle = "#c9ccd8";
          c.fillRect(SIZE * 0.2, SIZE * 0.34, SIZE * 0.6, SIZE * 0.07);
        } else if (face === "side") {
          c.fillStyle = "#1c181d";
          c.fillRect(SIZE * 0.24, SIZE * 0.4, SIZE * 0.52, SIZE * 0.44);
          const g = c.createLinearGradient(0, SIZE * 0.84, 0, SIZE * 0.46);
          g.addColorStop(0, "#fff0a0");
          g.addColorStop(0.45, "#ff9a2e");
          g.addColorStop(1, "rgba(200,50,20,0)");
          c.fillStyle = g;
          c.fillRect(SIZE * 0.29, SIZE * 0.46, SIZE * 0.42, SIZE * 0.38);
          c.fillStyle = "#6f6a78";
          c.fillRect(SIZE * 0.1, SIZE * 0.14, SIZE * 0.8, SIZE * 0.1);
        }
      };
    case 18:
      return (c, r) => leaves(c, r, "#2f8f45", "#5cc26a", "#1c5f2e");
    case 19:
      return (c, r) => cloth(c, r);
    case 20: // snow
      return (c, r) => {
        c.fillStyle = "#f3f8ff";
        c.fillRect(0, 0, SIZE, SIZE);
        blotches(c, r, "#dbe8f8", 9, 12, 28, 0.55);
        for (let i = 0; i < 40; i++) {
          c.fillStyle = "rgba(255,255,255,0.9)";
          c.fillRect(r() * SIZE, r() * SIZE, 2, 2);
        }
      };
    case 21: // ice
      return (c, r) => crystal(c, r, "#e2f6ff", "#86c4f0");
    case 22: // basalt
      return (c, r) => stone(c, r, "#3b3339", "rgba(255,120,60,0.22)");
    case 23: // magma
      return (c, r) => {
        c.fillStyle = "#ff7a1e";
        c.fillRect(0, 0, SIZE, SIZE);
        blotches(c, r, "#ffd24a", 9, 8, 22, 0.8);
        blotches(c, r, "#5a2416", 7, 8, 20, 0.75);
        swirls(c, r, "#fff1a8", 6, 0.5);
      };
    case 24: // ember leaves
      return (c, r) => leaves(c, r, "#d9662a", "#ffb04a", "#9a3a1c");
    case 25: // frosted needles
      return (c, r) => leaves(c, r, "#bfe6ee", "#f4fdff", "#86bccb");
    case 26: // ash ground
      return (c, r) => {
        c.fillStyle = "#70676a";
        c.fillRect(0, 0, SIZE, SIZE);
        blotches(c, r, "#857b7c", 10, 10, 26, 0.5);
        blotches(c, r, "#554c50", 8, 8, 20, 0.45);
        for (let i = 0; i < 50; i++) {
          c.fillStyle = r() > 0.6 ? "rgba(255,150,80,0.5)" : "rgba(40,32,36,0.5)";
          c.fillRect(r() * SIZE, r() * SIZE, 2, 2);
        }
      };
    case 27: // coral: pink knobbly heads with pale polyp dots
      return (c, r) => {
        c.fillStyle = "#ff7f96";
        c.fillRect(0, 0, SIZE, SIZE);
        blotches(c, r, "#ffa3b4", 12, 8, 22, 0.55);
        blotches(c, r, "#e0546f", 8, 6, 16, 0.45);
        for (let i = 0; i < 70; i++) {
          c.fillStyle = r() > 0.5 ? "rgba(255,240,220,0.8)" : "rgba(160,40,70,0.5)";
          c.beginPath();
          c.arc(r() * SIZE, r() * SIZE, 1.5 + r() * 1.5, 0, Math.PI * 2);
          c.fill();
        }
      };
    default:
      return (c, r) => stone(c, r, "#b0a8c0", "rgba(0,0,0,0.2)");
  }
}

const NO_BEVEL = new Set([5, 105, 18, 24, 25]);

export function blockTexture(id: number, face: FaceKind): THREE.CanvasTexture {
  // Faces that look identical share a texture.
  const key = `${id}:${face}`;
  let tex = cache.get(key);
  if (tex) return tex;
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;
  const r = rng(id * 977 + (face === "top" ? 13 : face === "side" ? 29 : 71));
  painter(id, face)(ctx, r);
  bevel(ctx, NO_BEVEL.has(id) ? 0.45 : 1);
  tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  cache.set(key, tex);
  return tex;
}

/** Billboard textures for props. */
export function spriteTexture(kind: "tuft" | "flower" | "flower2" | "glint" | "cloud" | "ring"): THREE.CanvasTexture {
  const key = `sprite:${kind}`;
  let tex = cache.get(key);
  if (tex) return tex;
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;
  const r = rng(kind.length * 131 + 7);
  if (kind === "tuft") {
    for (let i = 0; i < 16; i++) {
      const x = 20 + r() * 88;
      const h = 60 + r() * 60;
      const lean = (r() - 0.5) * 40;
      const g = ctx.createLinearGradient(0, SIZE, 0, SIZE - h);
      g.addColorStop(0, "#2f8a2a");
      g.addColorStop(1, r() > 0.4 ? "#a6ee6a" : "#7fd84e");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - 6, SIZE);
      ctx.quadraticCurveTo(x + lean * 0.4, SIZE - h * 0.5, x + lean, SIZE - h);
      ctx.quadraticCurveTo(x + lean * 0.4 + 4, SIZE - h * 0.5, x + 6, SIZE);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === "flower" || kind === "flower2") {
    const petal = kind === "flower" ? "#ff7eb6" : "#ffd84a";
    ctx.strokeStyle = "#3d9a35";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(64, SIZE);
    ctx.quadraticCurveTo(58, 90, 64, 52);
    ctx.stroke();
    ctx.fillStyle = "#5cbf45";
    ctx.beginPath();
    ctx.ellipse(48, 96, 14, 6, -0.6, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.fillStyle = petal;
      ctx.beginPath();
      ctx.ellipse(64 + Math.cos(a) * 16, 42 + Math.sin(a) * 16, 13, 9, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = kind === "flower" ? "#ffe066" : "#ff8a3d";
    ctx.beginPath();
    ctx.arc(64, 42, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "glint") {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,230,1)");
    g.addColorStop(0.25, "rgba(255,245,190,0.7)");
    g.addColorStop(1, "rgba(255,240,180,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SIZE, SIZE);
  } else if (kind === "cloud") {
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.arc(24 + r() * 80, 56 + r() * 26, 16 + r() * 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(200,220,255,0.35)";
    ctx.fillRect(0, 92, SIZE, 36);
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillRect(0, 96, SIZE, 32);
    ctx.globalCompositeOperation = "source-over";
  } else if (kind === "ring") {
    const g = ctx.createRadialGradient(64, 64, 30, 64, 64, 62);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.55, "rgba(255,255,255,0.9)");
    g.addColorStop(0.75, "rgba(255,255,255,0.35)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SIZE, SIZE);
  }
  tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}
