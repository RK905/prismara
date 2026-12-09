import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ITEMS, mobScale, type ClassId } from "@lumerus/shared";
import { buildMobModel } from "./mobModels";

/**
 * Chibi character builder. Two-heads-tall proportions, a sculpted head with the
 * face painted straight onto it (no floating decal), hair built from lofted
 * tufts, and a soft two-tone cel shader with cool shadows.
 */

/* ---------------------------------------------------------------- palettes */

export const SKIN_TONES = [0xffe6d3, 0xfbd3b6, 0xf0bb92, 0xd49a6c, 0xa56d47, 0x74492f];
export const HAIR_COLORS = [0x2e2733, 0x6e4528, 0xf4c552, 0xf5f1e8, 0xf2709f, 0x5f80f2, 0x9160dc, 0x55bd80, 0xdc4c33, 0xf39240];
export const EYE_COLORS = [0x3f7fe6, 0x8c5c2c, 0x35a868, 0x9160dc, 0xe2942f, 0xdc4a5c];
export const EYE_SHAPES = ["Bright", "Bold", "Gentle"];
export const HAIR_STYLES = ["Spiky", "Bob", "Twin Tails", "Long", "Ponytail", "Swept"];
export const OUTFITS = [
  { name: "Sky", top: 0x5db2ff, trim: 0xffffff, bottom: 0x33416f, shoe: 0xe84c42 },
  { name: "Sunny", top: 0xffd24c, trim: 0xff8a3d, bottom: 0x7c4c2c, shoe: 0xffffff },
  { name: "Rose", top: 0xff82aa, trim: 0xffffff, bottom: 0x7c3d5c, shoe: 0xfff1f5 },
  { name: "Forest", top: 0x5aba6c, trim: 0xf4e7b5, bottom: 0x5c4832, shoe: 0x7c5432 },
  { name: "Night", top: 0x45407a, trim: 0xcbaaff, bottom: 0x282444, shoe: 0x9160dc },
  { name: "Snow", top: 0xf5f2eb, trim: 0x9ca9ba, bottom: 0x5c4db2, shoe: 0x4c7dff },
];

/** eyes = colour + 6 × shape, so the stored appearance stays one number. */
export const eyeColorOf = (eyes: number) => ((eyes % 6) + 6) % 6;
export const eyeShapeOf = (eyes: number) => Math.floor(Math.max(0, eyes) / 6) % 3;

export interface CharacterLook {
  classId: ClassId;
  skin: number;
  hair: number;
  hairColor: number;
  eyes: number;
  outfit: number;
  name?: string;
  title?: string;
  /** Achievement title, drawn under the name. */
  honor?: string;
  /** Equipped weapon item id. Empty string = unarmed; undefined = the class default. */
  weapon?: string;
  /** Equipped armour item ids; empty or missing = nothing worn in that slot. */
  head?: string;
  chest?: string;
  legs?: string;
  tagStyle?: TagStyle;
}

/* ------------------------------------------------------------------ shader */

const LIGHT_DIR = new THREE.Vector3(0.45, 0.8, 0.5).normalize();

const charVert = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vObj;
  varying vec3 vObjN;
  #ifdef DESIGN
  varying vec2 vUv;
  #endif
  void main() {
    #ifdef DESIGN
    vUv = uv;
    #endif
    vObj = position;
    vObjN = normal;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const charFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uShade;
  uniform vec3 uLight;
  uniform float uSpec;
  uniform float uGrad;
  uniform float uWrap;
  // a hit washes the body toward this colour; alpha is how far (unset: no flash)
  uniform vec4 uFlash;
  #ifdef FACE
  uniform sampler2D uFace;
  uniform float uR;
  #endif
  #ifdef DESIGN
  uniform sampler2D uMap;
  varying vec2 vUv;
  #endif
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vObj;
  varying vec3 vObjN;
  void main() {
    // every normalize and pow here is guarded: a NaN pixel is smeared by the bloom pass into a big black box
    vec3 n = dot(vNormal, vNormal) > 1e-8 ? normalize(vNormal) : vec3(0.0, 1.0, 0.0);
    vec3 v = normalize(cameraPosition - vWorld);
    vec3 base = uColor;
    #ifdef DESIGN
    base = texture2D(uMap, vUv).rgb;
    #endif
    // top-to-bottom depth so big shapes (hair) don't read flat
    base *= mix(1.0 - uGrad, 1.0, smoothstep(-0.45, 0.4, vObj.y));
    #ifdef FACE
    // soft shadow the fringe throws across the forehead
    base = mix(base, base * vec3(0.9, 0.74, 0.74), smoothstep(0.18, 0.6, vObj.y / uR) * 0.6);
    if (vObj.z > 0.0) {
      vec4 f = texture2D(uFace, vObj.xy / (2.0 * uR) + 0.5);
      base = mix(base, f.rgb, f.a);
    }
    #endif
    // soft wrapped light: a broad painterly ramp instead of a hard cel edge
    float w = dot(n, normalize(uLight)) * 0.5 + 0.5 + uWrap;
    float lit = smoothstep(0.22, 0.8, w);
    vec3 col = mix(base * uShade, base, lit);
    col += base * 0.08 * max(n.y, 0.0);
    float fres = pow(clamp(1.0 - dot(n, v), 0.0, 1.0), 2.6);
    col += vec3(1.0, 0.96, 0.9) * fres * 0.2 * (0.35 + 0.65 * lit);
    #ifdef HAIR
    // broad silky sheen around the crown, broken into soft strands
    vec3 on = dot(vObjN, vObjN) > 1e-8 ? normalize(vObjN) : vec3(0.0, 1.0, 0.0);
    float az = abs(on.x) + abs(on.z) > 1e-5 ? atan(on.x, on.z) : 0.0;
    float streak = 0.5 + 0.5 * sin(az * 17.0 + sin(az * 5.0) * 2.5);
    float band = smoothstep(0.12, 0.5, on.y) * (1.0 - smoothstep(0.5, 0.92, on.y));
    col += mix(uColor, vec3(1.0), 0.45) * band * (0.35 + 0.65 * streak) * 0.5 * (0.35 + 0.65 * lit);
    #else
    float spec = smoothstep(0.55, 0.95, pow(clamp(dot(n, normalize(normalize(uLight) + v + vec3(0.0, 1e-4, 0.0))), 0.0, 1.0), 18.0));
    col += vec3(1.0) * spec * uSpec * 0.6;
    #endif
    col = mix(col, uFlash.rgb, clamp(uFlash.a, 0.0, 1.0));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const SHADE_SKIN = new THREE.Vector3(0.93, 0.74, 0.72);
const SHADE_COOL = new THREE.Vector3(0.7, 0.66, 0.86);

const matCache = new Map<string, THREE.ShaderMaterial>();

/** Soft-shaded material, cached by colour + flavour. */
export function charMat(color: number, opts: { spec?: number; grad?: number; hair?: boolean } = {}): THREE.ShaderMaterial {
  const key = `${color}:${opts.spec ?? 0}:${opts.grad ?? 0}:${opts.hair ? 1 : 0}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.ShaderMaterial({
      defines: opts.hair ? { HAIR: "" } : {},
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uShade: { value: SKIN_TONES.includes(color) ? SHADE_SKIN : SHADE_COOL },
        uLight: { value: LIGHT_DIR },
        uSpec: { value: opts.spec ?? 0 },
        uGrad: { value: opts.grad ?? 0 },
        uWrap: { value: 0 },
      },
      vertexShader: charVert,
      fragmentShader: charFrag,
    });
    matCache.set(key, m);
  }
  return m;
}

function headMat(skin: number, face: THREE.Texture): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    defines: { FACE: "" },
    uniforms: {
      uColor: { value: new THREE.Color(skin) },
      uShade: { value: SHADE_SKIN },
      uLight: { value: LIGHT_DIR },
      uSpec: { value: 0 },
      uGrad: { value: 0 },
      uWrap: { value: 0.16 },
      uFace: { value: face },
      uR: { value: HEAD_R },
    },
    vertexShader: charVert,
    fragmentShader: charFrag,
  });
  return m;
}

/* -------------------------------------------------------------------- face */

const css = (c: number, k = 1) => {
  const r = Math.min(255, Math.round(((c >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((c >> 8) & 255) * k));
  const b = Math.min(255, Math.round((c & 255) * k));
  return `rgb(${r},${g},${b})`;
};
const lighten = (c: number, t: number) => {
  const r = (c >> 16) & 255;
  const g = (c >> 8) & 255;
  const b = c & 255;
  return `rgb(${Math.round(r + (255 - r) * t)},${Math.round(g + (255 - g) * t)},${Math.round(b + (255 - b) * t)})`;
};

/**
 * Paint the face (transparent background) onto a square canvas that maps to the
 * front of the head: centre = head centre, half-width = head radius.
 */
export function paintFace(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  look: { eyes: number; hairColor?: number },
  closed = false
) {
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.scale(w / 512, h / 512);
  const iris = EYE_COLORS[eyeColorOf(look.eyes)];
  const shape = eyeShapeOf(look.eyes);
  const brow = css(HAIR_COLORS[(look.hairColor ?? 0) % HAIR_COLORS.length], 0.62);
  const LINE = "#33203a";
  const ex = 130;
  const ey = 322;
  const hw = 68;
  const hh = shape === 1 ? 66 : 76;
  // highlights sit on the same screen side in both eyes
  const HX = -1;

  // a whisper of blush
  for (const s of [-1, 1]) {
    const g = ctx.createRadialGradient(256 + s * 178, 398, 0, 256 + s * 178, 398, 40);
    g.addColorStop(0, "rgba(255,130,130,0.3)");
    g.addColorStop(1, "rgba(255,130,130,0)");
    ctx.fillStyle = g;
    ctx.fillRect(256 + s * 178 - 44, 354, 88, 88);
  }

  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(256 + s * ex, ey);
    ctx.scale(s, 1); // local +x points to the outer side of the face for both eyes
    // lid tilt: bold eyes slope down toward the nose, gentle eyes droop outward
    const tilt = shape === 1 ? -0.2 : shape === 2 ? 0.1 : 0;

    if (closed) {
      ctx.strokeStyle = LINE;
      ctx.lineCap = "round";
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(-hw, hh * 0.1);
      ctx.quadraticCurveTo(0, hh * 0.6, hw, hh * 0.05);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    // eye opening: a rounded shape with a flatter top
    const eyePath = () => {
      ctx.beginPath();
      ctx.moveTo(-hw, -hh * 0.35 - tilt * hw);
      ctx.bezierCurveTo(-hw * 0.55, -hh * 0.98 - tilt * hw * 0.4, hw * 0.55, -hh * 0.98 + tilt * hw * 0.4, hw, -hh * 0.35 + tilt * hw);
      ctx.bezierCurveTo(hw * 1.05, hh * 0.55, hw * 0.55, hh, 0, hh);
      ctx.bezierCurveTo(-hw * 0.55, hh, -hw * 1.05, hh * 0.55, -hw, -hh * 0.35 - tilt * hw);
      ctx.closePath();
    };
    eyePath();
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.save();
    eyePath();
    ctx.clip();
    // iris fills most of the eye
    const ig = ctx.createLinearGradient(0, -hh, 0, hh);
    ig.addColorStop(0, css(iris, 0.42));
    ig.addColorStop(0.5, css(iris, 0.95));
    ig.addColorStop(1, lighten(iris, 0.5));
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.ellipse(0, 6, hw * 0.86, hh * 0.98, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = css(iris, 0.34);
    ctx.lineWidth = 6;
    ctx.stroke();
    // pupil
    ctx.fillStyle = css(iris, 0.16);
    ctx.beginPath();
    ctx.ellipse(0, 4, hw * 0.4, hh * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // glow pooled at the bottom of the iris
    const gg = ctx.createRadialGradient(0, hh * 0.72, 0, 0, hh * 0.72, hw * 0.7);
    gg.addColorStop(0, lighten(iris, 0.75));
    gg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = gg;
    ctx.fillRect(-hw, 0, hw * 2, hh);
    ctx.globalAlpha = 1;
    // shadow of the lid across the top
    const lg = ctx.createLinearGradient(0, -hh, 0, -hh * 0.2);
    lg.addColorStop(0, "rgba(30,20,50,0.55)");
    lg.addColorStop(1, "rgba(30,20,50,0)");
    ctx.fillStyle = lg;
    ctx.fillRect(-hw, -hh, hw * 2, hh);
    ctx.restore();

    // highlights
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(s * HX * 20, -hh * 0.3, 19, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-s * HX * 20, hh * 0.5, 8, 0, Math.PI * 2);
    ctx.fill();

    // thick upper lid, heavier toward the outer corner, with a short tail
    ctx.fillStyle = LINE;
    ctx.beginPath();
    ctx.moveTo(-hw - 5, -hh * 0.3 - tilt * hw);
    ctx.bezierCurveTo(-hw * 0.55, -hh * 1.17 - tilt * hw * 0.4, hw * 0.55, -hh * 1.22 + tilt * hw * 0.4, hw + 6, -hh * 0.46 + tilt * hw);
    ctx.lineTo(hw + 20, -hh * 0.3 + tilt * hw);
    ctx.lineTo(hw + 4, -hh * 0.08 + tilt * hw);
    ctx.bezierCurveTo(hw * 0.6, -hh * 0.82 + tilt * hw * 0.4, -hw * 0.55, -hh * 0.84 - tilt * hw * 0.4, -hw - 5, -hh * 0.3 - tilt * hw);
    ctx.closePath();
    ctx.fill();
    // faint lower lid
    ctx.strokeStyle = LINE;
    ctx.lineCap = "round";
    ctx.lineWidth = 3.5;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(hw * 0.2, hh + 1);
    ctx.quadraticCurveTo(hw * 0.75, hh * 0.9, hw * 0.98, hh * 0.45);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // brow: short, thick, tapered
    ctx.fillStyle = brow;
    const by = -hh - 26;
    const bt = shape === 1 ? -0.34 : shape === 2 ? 0.16 : -0.06;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.8, by - bt * hw * 0.8 + 4);
    ctx.quadraticCurveTo(0, by - 20, hw * 0.92, by + bt * hw * 0.92 + 2);
    ctx.quadraticCurveTo(0, by + 6, -hw * 0.8, by - bt * hw * 0.8 + 24);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // mouth: tiny
  ctx.strokeStyle = "#9c4450";
  ctx.lineCap = "round";
  ctx.lineWidth = 5;
  ctx.beginPath();
  if (shape === 1) {
    ctx.moveTo(245, 428);
    ctx.quadraticCurveTo(256, 421, 267, 428);
  } else if (shape === 2) {
    ctx.moveTo(240, 420);
    ctx.quadraticCurveTo(256, 438, 272, 420);
  } else {
    ctx.moveTo(243, 422);
    ctx.quadraticCurveTo(256, 432, 269, 422);
  }
  ctx.stroke();
  ctx.restore();
}

const faceCache = new Map<string, THREE.CanvasTexture>();
function faceTexture(look: CharacterLook, closed = false): THREE.CanvasTexture {
  const key = `${look.eyes}:${look.hairColor}:${closed}`;
  let tex = faceCache.get(key);
  if (tex) return tex;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  paintFace(canvas.getContext("2d")!, 512, 512, look, closed);
  tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  faceCache.set(key, tex);
  return tex;
}

/* ---------------------------------------------------------------- geometry */

const HEAD_R = 0.37;
const HEAD_W = 1.0; // 1 = as wide as it is tall
const HIP_Y = 0.43;

export function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, pos?: [number, number, number]) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(...pos);
  m.castShadow = true;
  parent.add(m);
  return m;
}

/** Bake a transform into a geometry so world normals stay correct in the shader. */
export function baked(geo: THREE.BufferGeometry, t: { p?: [number, number, number]; r?: [number, number, number]; s?: [number, number, number] }) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...(t.p ?? [0, 0, 0])),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...(t.r ?? [0, 0, 0]))),
    new THREE.Vector3(...(t.s ?? [1, 1, 1]))
  );
  geo.applyMatrix4(m);
  geo.computeVertexNormals();
  return geo;
}

let headGeoCache: THREE.BufferGeometry | null = null;
function headGeometry() {
  if (headGeoCache) return headGeoCache;
  const geo = new THREE.SphereGeometry(HEAD_R, 48, 36);
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const d = v.clone().divideScalar(HEAD_R);
    const down = Math.max(0, -d.y);
    // round, not tapered: the lower half stays as wide as the top, with full
    // cheeks low on the face and a shallow, flattened chin
    const cheek = 1 + 0.07 * Math.exp(-((d.y + 0.45) ** 2) / 0.12);
    v.x *= cheek * HEAD_W;
    v.z *= (1 + 0.05 * Math.exp(-((d.y + 0.45) ** 2) / 0.12)) * 0.98;
    v.y *= 0.98 - 0.07 * Math.min(1, down * 1.4);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  headGeoCache = geo;
  return geo;
}

/** Point on the (slightly squashed) head, in head-local space. az 0 = front, el π/2 = top. */
function sph(az: number, el: number, r0 = 1.08) {
  const r = r0 * 1.05;
  const c = Math.cos(el);
  return new THREE.Vector3(Math.sin(az) * c * HEAD_R * r * HEAD_W, Math.sin(el) * HEAD_R * r * 0.98, Math.cos(az) * c * HEAD_R * r * 0.98);
}

type Profile = "spike" | "tail" | "lock";
const PROFILES: Record<Profile, (t: number) => number> = {
  spike: (t) => Math.pow(Math.max(0, 1 - Math.pow(t, 2.4)), 0.85) * (0.7 + 0.3 * Math.min(1, t * 4)),
  tail: (t) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)), 0.6),
  lock: (t) => (1 - t * 0.25) * (t > 0.8 ? Math.sqrt(Math.max(0, (1 - t) / 0.2)) : 1) * (0.6 + 0.4 * Math.min(1, t * 5)),
};

/** A hair tuft: an elliptical cross-section lofted along a curve, flattened against the head. */
function tuft(points: THREE.Vector3[], r0: number, profile: Profile = "spike", flat = 0.5): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 14;
  const sides = 10;
  const pos: number[] = [];
  const idx: number[] = [];
  const T = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const c = curve.getPoint(t);
    curve.getTangent(t, T);
    N.copy(c).normalize();
    N.addScaledVector(T, -N.dot(T));
    if (N.lengthSq() < 1e-4) N.set(0, 0, 1);
    N.normalize();
    B.crossVectors(T, N).normalize();
    const r = r0 * 1.32 * PROFILES[profile](t);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      // diamond-ish section: a ridge down the middle of each lock, thin edges
      const k = 1 - 0.1 * Math.abs(Math.sin(a * 2));
      const bx = Math.cos(a) * r * k;
      const nx = Math.sin(a) * r * flat * k;
      pos.push(c.x + B.x * bx + N.x * nx, c.y + B.y * bx + N.y * nx, c.z + B.z * bx + N.z * nx);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j;
      const b = i * sides + ((j + 1) % sides);
      const c = a + sides;
      const d = b + sides;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function scalp(backDrop = -0.6): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(HEAD_R * 1.15, 40, 28);
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.x *= HEAD_W;
    v.y *= 1.0;
    v.z *= 1.0;
    const d = v.clone().normalize();
    const w = THREE.MathUtils.smoothstep(d.z, -0.3, 0.5);
    const minY = THREE.MathUtils.lerp(backDrop, 0.5, w) * HEAD_R;
    if (v.y < minY) {
      // tuck everything below the hairline inside the head
      const k = 0.8;
      v.set(v.x * k, minY, v.z * k);
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.deleteAttribute("uv");
  geo.computeVertexNormals();
  return geo;
}

const R = HEAD_R;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x * R, y * R, z * R);

function bangs(n: number, spread: number, elEnd: number, sweep: number, r0: number, profile: Profile = "spike") {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    const az = u * spread;
    out.push(
      tuft(
        [
          sph(az * 0.3, 1.3, 1.03),
          sph(az * 0.75 + sweep * 0.25, 0.92, 1.12),
          sph(az + sweep * 0.65, 0.58, 1.13),
          // tips dip between the eyes and at the temples, lift over each eye
          sph(az + sweep, elEnd + 0.3 * Math.sin(Math.PI * Math.abs(u)) - 0.08 * Math.abs(u), 1.1),
        ],
        r0 * R,
        profile,
        0.5
      )
    );
  }
  return out;
}

function backRow(n: number, spread: number, elEnd: number, rEnd: number, r0: number, profile: Profile = "spike") {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1;
    const az = Math.PI + u * spread;
    out.push(tuft([sph(az, 1.2, 1.03), sph(az, 0.6, 1.13), sph(az, 0.05, 1.14), sph(az, elEnd, rEnd)], r0 * R, profile, 0.55));
  }
  return out;
}

function sideLock(s: number, elEnd: number, rEnd: number, r0: number, profile: Profile = "spike") {
  return tuft([sph(s * 0.95, 1.15, 1.04), sph(s * 1.22, 0.62, 1.12), sph(s * 1.3, 0.12, 1.12), sph(s * 1.24, elEnd, rEnd)], r0 * R, profile, 0.5);
}

const hairCache = new Map<number, { hair: THREE.BufferGeometry; accents: THREE.BufferGeometry | null }>();

function hairGeometry(style: number) {
  const s = ((style % 6) + 6) % 6;
  const cached = hairCache.get(s);
  if (cached) return cached;
  const parts: THREE.BufferGeometry[] = [];
  const accents: THREE.BufferGeometry[] = [];
  const ball = (x: number, y: number, z: number, r: number) => {
    const g = new THREE.SphereGeometry(r * R, 14, 10);
    g.deleteAttribute("uv");
    g.translate(x * R, y * R, z * R);
    return g;
  };

  if (s === 0) {
    // Spiky: tousled fringe, flicked-out back, a cowlick on top
    parts.push(scalp(-0.45));
    parts.push(...bangs(5, 0.95, 0.02, 0.1, 0.36));
    parts.push(sideLock(1, -0.42, 1.5, 0.34), sideLock(-1, -0.42, 1.5, 0.34));
    parts.push(...backRow(7, 1.6, -0.5, 1.6, 0.4));
    for (let i = 0; i < 5; i++) {
      const az = Math.PI + (i - 2) * 0.6;
      parts.push(tuft([sph(az, 1.35, 0.95), sph(az, 1.0, 1.22), sph(az, 0.7, 1.62)], 0.34 * R, "spike", 0.6));
    }
    parts.push(tuft([V(0, 0.95, 0.0), V(0.03, 1.3, -0.08), V(0.2, 1.55, 0.02), V(0.42, 1.5, 0.2)], 0.11 * R, "spike", 0.8));
  } else if (s === 1) {
    // Bob: blunt fringe, chin-length sides curling in
    parts.push(scalp(-0.7));
    parts.push(...bangs(7, 1.0, 0.36, 0, 0.27, "lock"));
    for (const sg of [1, -1]) {
      parts.push(tuft([sph(sg * 1.0, 1.1, 1.04), sph(sg * 1.3, 0.5, 1.14), sph(sg * 1.38, -0.2, 1.16), sph(sg * 1.3, -0.72, 1.02)], 0.34 * R, "lock", 0.5));
      parts.push(tuft([sph(sg * 1.7, 1.1, 1.04), sph(sg * 1.85, 0.4, 1.15), sph(sg * 1.9, -0.25, 1.17), sph(sg * 1.85, -0.75, 1.0)], 0.36 * R, "lock", 0.5));
    }
    parts.push(...backRow(7, 1.0, -0.78, 0.98, 0.38, "lock"));
  } else if (s === 2) {
    // Twin tails
    parts.push(scalp(-0.5));
    parts.push(...bangs(5, 0.9, 0.06, -0.08, 0.35));
    parts.push(sideLock(1, -0.45, 1.1, 0.2), sideLock(-1, -0.45, 1.1, 0.2));
    parts.push(...backRow(7, 1.4, -0.4, 1.1, 0.36, "lock"));
    for (const sg of [1, -1]) {
      parts.push(
        tuft([V(sg * 0.9, 0.5, -0.2), V(sg * 1.4, 0.62, -0.3), V(sg * 1.72, 0.1, -0.3), V(sg * 1.7, -0.8, -0.2), V(sg * 1.45, -1.5, -0.1)], 0.46 * R, "tail", 0.8)
      );
      accents.push(ball(sg * 1.02, 0.52, -0.22, 0.2));
    }
  } else if (s === 3) {
    // Long: side-swept fringe, straight curtain to the waist
    parts.push(scalp(-0.9));
    parts.push(...bangs(5, 0.95, 0.04, 0.14, 0.34));
    for (const sg of [1, -1]) {
      parts.push(tuft([sph(sg * 1.0, 1.1, 1.04), sph(sg * 1.28, 0.4, 1.13), V(sg * 1.02, -0.5, 0.42), V(sg * 0.9, -1.35, 0.4)], 0.3 * R, "lock", 0.5));
    }
    for (let i = 0; i < 7; i++) {
      const az = Math.PI + ((i / 6) * 2 - 1) * 1.45;
      const sx = Math.sin(az);
      const cz = Math.cos(az);
      parts.push(tuft([sph(az, 1.15, 1.04), sph(az, 0.35, 1.15), V(sx * 1.12, -0.7, cz * 1.08), V(sx * 1.0, -2.0, cz * 0.95)], 0.42 * R, "lock", 0.5));
    }
  } else if (s === 4) {
    // High ponytail
    parts.push(scalp(-0.45));
    parts.push(...bangs(5, 0.9, 0.04, 0.16, 0.35));
    parts.push(sideLock(1, -0.5, 1.08, 0.18), sideLock(-1, -0.5, 1.08, 0.18));
    parts.push(...backRow(7, 1.4, -0.3, 1.06, 0.36, "lock"));
    parts.push(tuft([V(0, 0.7, -0.75), V(0, 1.15, -1.25), V(0, 0.7, -1.8), V(0, -0.3, -1.85), V(0, -1.15, -1.55)], 0.44 * R, "tail", 0.8));
    accents.push(ball(0, 0.78, -0.86, 0.2));
  } else {
    // Swept: long asymmetric fringe over one eye, short neat back
    parts.push(scalp(-0.5));
    parts.push(...bangs(5, 0.85, -0.02, 0.4, 0.36));
    parts.push(sideLock(1, -0.4, 1.4, 0.32), sideLock(-1, -0.3, 1.36, 0.3));
    parts.push(...backRow(7, 1.5, -0.5, 1.45, 0.38));
    for (let i = 0; i < 3; i++) {
      const az = 0.5 + i * 0.5;
      parts.push(tuft([sph(-0.4, 1.4, 1.0), sph(az * 0.6, 1.2, 1.2), sph(az, 0.95, 1.24)], 0.3 * R, "spike", 0.6));
    }
  }

  const strip = (g: THREE.BufferGeometry) => {
    g.deleteAttribute("uv");
    return g;
  };
  const hair = mergeGeometries(parts.map(strip))!;
  const result = { hair, accents: accents.length ? mergeGeometries(accents)! : null };
  hairCache.set(s, result);
  return result;
}

const STEEL = 0xd4dcea;
const GOLD = 0xffcf4d;
const WOOD = 0x8a5a34;

/* ----------------------------------------------------------- Yule pieces */

const CANDY_RED = 0xe2343f;
const CANDY_WHITE = 0xfff7f0;
const HOLLY = 0x2c8a46;
const HOLLY_DARK = 0x1f6b37;
const BERRY = 0xd8202e;

/** A circular arc in the XY plane, for crooks and bow limbs. */
class ArcXY extends THREE.Curve<THREE.Vector3> {
  constructor(
    private cx: number,
    private cy: number,
    private r: number,
    private a0: number,
    private a1: number
  ) {
    super();
  }
  getPoint(t: number, target = new THREE.Vector3()) {
    const a = this.a0 + (this.a1 - this.a0) * t;
    return target.set(this.cx + Math.cos(a) * this.r, this.cy + Math.sin(a) * this.r, 0);
  }
}

/** A white tube along `path` with two red stripes wound round it: a stick of candy cane. */
function candyTube(path: THREE.Curve<THREE.Vector3>, radius: number, turns: number, segs = 72) {
  const core = new THREE.TubeGeometry(path, segs, radius, 14, false);
  const frames = path.computeFrenetFrames(segs, false);
  const stripes: THREE.BufferGeometry[] = [];
  for (const phase of [0, Math.PI]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = phase + u * turns * Math.PI * 2;
      pts.push(
        path
          .getPointAt(u)
          .addScaledVector(frames.normals[i], Math.cos(a) * radius * 0.84)
          .addScaledVector(frames.binormals[i], Math.sin(a) * radius * 0.84)
      );
    }
    stripes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs * 2, radius * 0.3, 6, false));
  }
  return { core, stripe: mergeGeometries(stripes)! };
}

function addCandy(into: THREE.Object3D, path: THREE.Curve<THREE.Vector3>, radius: number, turns: number) {
  const { core, stripe } = candyTube(path, radius, turns);
  add(into, core, charMat(CANDY_WHITE, { spec: 0.55 }));
  add(into, stripe, charMat(CANDY_RED, { spec: 0.55 }));
}

/** A straight stick with a crook on top, the hook bending toward +X. Origin at the bottom. */
function canePath(length: number, hook: number, curl = 0.25) {
  const path = new THREE.CurvePath<THREE.Vector3>();
  path.add(new THREE.LineCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, length, 0)));
  path.add(new ArcXY(hook, length, hook, Math.PI, -curl));
  return path;
}

/** A smooth tube along `path` whose radius follows `radius(u)`, closed at the far end. */
function taperedTube(path: THREE.Curve<THREE.Vector3>, radius: (u: number) => number, segs: number, radial: number) {
  const frames = path.computeFrenetFrames(segs, false);
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const p = path.getPointAt(u);
    const r = radius(u);
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const n = frames.normals[i].clone().multiplyScalar(Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r);
      pos.push(p.x + n.x, p.y + n.y, p.z + n.z);
    }
  }
  for (let i = 0; i < segs; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j;
      const b = i * radial + ((j + 1) % radial);
      idx.push(a, a + radial, b, b, a + radial, b + radial);
    }
  // cap the tip
  const end = path.getPointAt(1);
  const tipI = pos.length / 3;
  pos.push(end.x, end.y, end.z);
  for (let j = 0; j < radial; j++) idx.push(segs * radial + j, tipI, segs * radial + ((j + 1) % radial));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A small round bell, mouth down, with a clapper. Origin at the loop on top. */
function addBell(into: THREE.Object3D, pos: [number, number, number], size = 1) {
  const g = new THREE.Group();
  g.position.set(...pos);
  g.scale.setScalar(size);
  into.add(g);
  const prof = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.034, -0.006),
    new THREE.Vector2(0.038, -0.018),
    new THREE.Vector2(0.03, -0.03),
    new THREE.Vector2(0.023, -0.044),
    new THREE.Vector2(0.0, -0.05),
  ].map((v) => new THREE.Vector2(v.x * 1.4, v.y * 1.4 - 0.008));
  prof.reverse();
  add(g, new THREE.LatheGeometry(prof, 18), charMat(GOLD, { spec: 0.9 }));
  add(g, baked(new THREE.TorusGeometry(0.03 * 1.4, 0.007, 6, 18), { p: [0, -0.074, 0], r: [Math.PI / 2, 0, 0] }), charMat(0xd99a1e, { spec: 0.6 }));
  add(g, baked(new THREE.TorusGeometry(0.011, 0.005, 6, 12), { p: [0, 0.004, 0] }), charMat(0xd99a1e, { spec: 0.6 }));
  add(g, baked(new THREE.SphereGeometry(0.012, 8, 6), { p: [0, -0.08, 0] }), charMat(0x6a4a1a));
  return g;
}

/** Two holly leaves and three berries, lying in the XY plane facing +Z. */
function addHolly(into: THREE.Object3D, pos: [number, number, number], size = 1, rotZ = 0) {
  const g = new THREE.Group();
  g.position.set(...pos);
  g.rotation.z = rotZ;
  g.scale.setScalar(size);
  into.add(g);
  const leaf = charMat(HOLLY_DARK, { spec: 0.5 });
  for (const s of [-1, 1]) {
    // a pointed leaf with a scalloped edge: an ellipse with three little bumps along each side
    add(g, baked(new THREE.SphereGeometry(0.05, 12, 8), { p: [s * 0.055, 0.006, 0], r: [0, 0, s * 0.35], s: [1.25, 0.5, 0.22] }), leaf);
    for (const k of [0.3, 0.7]) add(g, baked(new THREE.SphereGeometry(0.018, 8, 6), { p: [s * (0.02 + k * 0.08), 0.006 + (k - 0.5) * s * 0.05 + 0.022, 0], s: [1, 1, 0.5] }), leaf);
  }
  const berry = charMat(BERRY, { spec: 0.8 });
  for (const [x, y] of [
    [-0.014, 0.018],
    [0.016, 0.02],
    [0.0, -0.006],
  ])
    add(g, baked(new THREE.SphereGeometry(0.02, 10, 8), { p: [x, y, 0.016] }), berry);
  return g;
}

interface WeaponRig {
  obj: THREE.Group;
  back: THREE.Group;
  hand: THREE.Group;
  armed: boolean;
}

/**
 * Class gear. The weapon is its own group that lives in a holster on the back
 * and jumps to a mount in the hand while attacking.
 */
/** Blade / orb / limb colours per weapon tier, so better gear is visible on the character. */
const WEAPON_TIER: Record<string, { metal: number; glow: number; wood: number }> = {
  common: { metal: 0xeaf2ff, glow: 0xffa23a, wood: 0x8a5a34 },
  uncommon: { metal: 0xbff5c6, glow: 0x7dff9a, wood: 0x5f8a3c },
  rare: { metal: 0x9fd8ff, glow: 0x6fd0ff, wood: 0x5a78c8 },
  epic: { metal: 0xdcb4ff, glow: 0xd58bff, wood: 0x7a4cc0 },
};

function addClassGear(
  torso: THREE.Object3D,
  arms: { L: THREE.Object3D; R: THREE.Object3D },
  classId: ClassId,
  tierName = "common",
  unarmed = false,
  /** The Yulekeeper weapons: the class's weapon done in candy cane. */
  candy = false
): WeaponRig {
  const tier = WEAPON_TIER[tierName] ?? WEAPON_TIER.common;
  const back = new THREE.Group();
  back.position.set(0, 0.24, -0.155);
  torso.add(back);
  const hand = new THREE.Group();
  const obj = new THREE.Group();

  if (classId === "bladewarden") {
    for (const arm of [arms.L, arms.R]) {
      const g = new THREE.SphereGeometry(0.085, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
      add(arm, baked(g, { p: [0, 0.005, 0], s: [1, 0.85, 1] }), charMat(STEEL, { spec: 0.5 }));
    }
    // sword: origin at the grip, blade along +Y
    const blade = new THREE.Shape();
    blade.moveTo(-0.04, 0.05);
    blade.lineTo(0.04, 0.05);
    blade.lineTo(0.045, 0.5);
    blade.lineTo(0, 0.62);
    blade.lineTo(-0.045, 0.5);
    blade.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(blade, { depth: 0.02, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 });
    if (candy) {
      // peppermint steel: a white blade with red bands slanting across both faces, a holly guard,
      // and a little striped crook for a grip
      add(obj, baked(bladeGeo, { p: [0, 0, -0.01] }), charMat(CANDY_WHITE, { spec: 0.75 }));
      for (const y of [0.09, 0.19, 0.29, 0.39]) {
        const band = new THREE.Shape();
        band.moveTo(-0.05, y);
        band.lineTo(0.05, y + 0.045);
        band.lineTo(0.05, y + 0.08);
        band.lineTo(-0.05, y + 0.035);
        band.closePath();
        add(obj, baked(new THREE.ExtrudeGeometry(band, { depth: 0.04, bevelEnabled: false }), { p: [0, 0, -0.02] }), charMat(CANDY_RED, { spec: 0.6 }));
      }
      add(obj, baked(new RoundedBoxGeometry(0.22, 0.05, 0.055, 2, 0.018), { p: [0, 0.045, 0] }), charMat(HOLLY, { spec: 0.3 }));
      addHolly(obj, [0, 0.05, 0.03], 0.9);
      addBell(obj, [0.1, 0.03, 0.0], 0.7);
      const grip = canePath(0.12, 0.04, 0.1);
      const g = new THREE.Group();
      g.position.set(0, 0.03, 0);
      g.rotation.z = Math.PI; // the crook hangs below the fist
      obj.add(g);
      addCandy(g, grip, 0.022, 3);
    } else {
      add(obj, baked(bladeGeo, { p: [0, 0, -0.01] }), charMat(tier.metal, { spec: 0.7 }));
      add(obj, baked(new RoundedBoxGeometry(0.22, 0.05, 0.055, 2, 0.018), { p: [0, 0.045, 0] }), charMat(GOLD, { spec: 0.4 }));
      add(obj, baked(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 10), { p: [0, -0.03, 0] }), charMat(WOOD));
      add(obj, baked(new THREE.SphereGeometry(0.036, 12, 10), { p: [0, -0.1, 0] }), charMat(GOLD, { spec: 0.4 }));
    }
    back.rotation.z = Math.PI - 0.5; // slung blade-down across the back
    back.position.y = 0.44;
    back.position.x = -0.14;
    back.position.z = -0.19;
    arms.R.add(hand);
    hand.position.set(0, -0.29, 0.02);
    hand.rotation.x = Math.PI / 2; // blade points forward out of the fist
  } else if (classId === "embermage") {
    const cape = new THREE.LatheGeometry(
      [new THREE.Vector2(0.2, 0.2), new THREE.Vector2(0.24, 0.19), new THREE.Vector2(0.225, 0.26), new THREE.Vector2(0.16, 0.38), new THREE.Vector2(0.07, 0.435)],
      28
    );
    add(torso, baked(cape, { s: [1, 1, 0.86] }), charMat(0xc8402f));
    // staff: origin at the grip, head along +Y
    if (candy) {
      // a great candy cane; a warm bauble hangs from the crook on a gold thread, with a bow at the neck
      const cane = new THREE.Group();
      cane.position.y = -0.3;
      obj.add(cane);
      addCandy(cane, canePath(0.78, 0.085, 0.35), 0.026, 7);
      add(obj, baked(new THREE.CylinderGeometry(0.0035, 0.0035, 0.1, 4), { p: [0.17, 0.5, 0] }), charMat(GOLD, { spec: 0.6 }));
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 12), new THREE.MeshBasicMaterial({ color: 0xffd36b }));
      orb.position.set(0.17, 0.42, 0);
      obj.add(orb);
      add(obj, baked(new THREE.CylinderGeometry(0.014, 0.018, 0.02, 10), { p: [0.17, 0.475, 0] }), charMat(GOLD, { spec: 0.8 }));
      // ribbon bow tied below the crook
      const ribbon = charMat(HOLLY, { spec: 0.3 });
      for (const sx of [-1, 1]) add(obj, baked(new THREE.SphereGeometry(0.04, 12, 8), { p: [sx * 0.045, 0.43, 0], s: [1.2, 0.7, 0.45] }), ribbon);
      for (const sx of [-1, 1]) add(obj, baked(new THREE.CapsuleGeometry(0.012, 0.07, 4, 8), { p: [sx * 0.02, 0.37, 0], r: [0, 0, sx * 0.35], s: [1.4, 1, 0.5] }), ribbon);
      add(obj, baked(new THREE.SphereGeometry(0.022, 10, 8), { p: [0, 0.43, 0] }), charMat(BERRY, { spec: 0.5 }));
    } else {
      add(obj, baked(new THREE.CylinderGeometry(0.02, 0.024, 0.8, 10), { p: [0, 0.1, 0] }), charMat(WOOD));
      add(obj, baked(new THREE.TorusGeometry(0.065, 0.02, 8, 18, Math.PI * 1.5), { p: [0, 0.55, 0], r: [0, 0, -Math.PI * 0.25] }), charMat(GOLD, { spec: 0.4 }));
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), new THREE.MeshBasicMaterial({ color: tier.glow }));
      orb.position.set(0, 0.55, 0);
      obj.add(orb);
    }
    back.rotation.z = -0.5;
    back.position.y = 0.14;
    arms.R.add(hand);
    hand.position.set(0, -0.29, 0.02);
    hand.rotation.x = 2.4; // staff head leads the hand, so a forward thrust points it at the target
  } else if (classId === "duskblade") {
    const cloth = charMat(0x4b3a7a);
    // a scarf pulled up round the neck with its tail down the back, and a sash at the waist
    add(torso, baked(new THREE.TorusGeometry(0.09, 0.05, 10, 22), { p: [0, 0.425, 0], r: [Math.PI / 2, 0, 0], s: [1.05, 1, 0.95] }), cloth);
    add(torso, baked(new RoundedBoxGeometry(0.075, 0.24, 0.03, 2, 0.012), { p: [-0.06, 0.3, -0.15], r: [0.3, 0, 0.18] }), cloth);
    add(torso, baked(new THREE.TorusGeometry(0.2, 0.026, 8, 30), { p: [0, 0.09, 0], r: [Math.PI / 2, 0, 0], s: [1.1, 1.6, 0.9] }), charMat(0x2c2350));
    // dagger: origin at the grip, a short leaf blade along +Y
    const dagger = (into: THREE.Object3D) => {
      const blade = new THREE.Shape();
      blade.moveTo(-0.032, 0.04);
      blade.lineTo(0.032, 0.04);
      blade.quadraticCurveTo(0.05, 0.2, 0, 0.36);
      blade.quadraticCurveTo(-0.03, 0.2, -0.032, 0.04);
      const geo = new THREE.ExtrudeGeometry(blade, { depth: 0.016, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 });
      if (candy) {
        // peppermint leaf: white with red bands, a holly guard and a striped grip curling into a crook
        add(into, baked(geo, { p: [0, 0, -0.008] }), charMat(CANDY_WHITE, { spec: 0.75 }));
        for (const [y, w] of [
          [0.08, 0.038],
          [0.16, 0.036],
          [0.24, 0.026],
        ]) {
          const band = new THREE.Shape();
          band.moveTo(-w, y);
          band.lineTo(w, y + 0.03);
          band.lineTo(w, y + 0.055);
          band.lineTo(-w, y + 0.025);
          band.closePath();
          add(into, baked(new THREE.ExtrudeGeometry(band, { depth: 0.032, bevelEnabled: false }), { p: [0, 0, -0.016] }), charMat(CANDY_RED, { spec: 0.6 }));
        }
        add(into, baked(new RoundedBoxGeometry(0.13, 0.035, 0.045, 2, 0.012), { p: [0, 0.035, 0] }), charMat(HOLLY, { spec: 0.3 }));
        addHolly(into, [0, 0.04, 0.025], 0.65);
        const g = new THREE.Group();
        g.position.set(0, 0.02, 0);
        g.rotation.z = Math.PI;
        into.add(g);
        addCandy(g, canePath(0.09, 0.03, 0.1), 0.019, 2.5);
      } else {
        add(into, baked(geo, { p: [0, 0, -0.008] }), charMat(tier.metal, { spec: 0.75 }));
        add(into, baked(new RoundedBoxGeometry(0.13, 0.035, 0.045, 2, 0.012), { p: [0, 0.035, 0] }), charMat(tier.glow, { spec: 0.5 }));
        add(into, baked(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 10), { p: [0, -0.03, 0] }), charMat(0x2c2350));
        add(into, baked(new THREE.SphereGeometry(0.028, 10, 8), { p: [0, -0.085, 0] }), charMat(tier.glow, { spec: 0.5 }));
      }
    };
    dagger(obj);
    // its twin stays sheathed across the small of the back
    if (!unarmed) {
      const twin = new THREE.Group();
      twin.position.set(0.1, 0.1, -0.185);
      twin.rotation.z = -Math.PI / 2 - 0.25;
      twin.scale.setScalar(1.05);
      torso.add(twin);
      dagger(twin);
    }
    back.rotation.z = Math.PI / 2 + 0.25;
    back.position.set(-0.1, 0.13, -0.185);
    arms.R.add(hand);
    hand.position.set(0, -0.29, 0.02);
    hand.rotation.x = Math.PI / 2;
  } else {
    add(torso, baked(new THREE.TorusGeometry(0.085, 0.042, 10, 22), { p: [0, 0.415, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.9] }), charMat(0x3fae6a));
    add(torso, baked(new RoundedBoxGeometry(0.07, 0.2, 0.03, 2, 0.012), { p: [0.07, 0.3, -0.135], r: [0.25, 0, -0.2] }), charMat(0x3fae6a));
    const quiver = new THREE.Group();
    quiver.position.set(0.02, 0.26, -0.16);
    quiver.rotation.z = 0.5;
    torso.add(quiver);
    add(quiver, baked(new THREE.CylinderGeometry(0.05, 0.042, 0.3, 12), {}), charMat(0x9a6a3c));
    for (const dx of [-0.02, 0.015, 0.04]) {
      add(quiver, baked(new THREE.ConeGeometry(0.018, 0.06, 6), { p: [dx, 0.18, 0] }), charMat(0xf4f1e8));
    }
    // bow: grip at the origin, limbs along Z, belly toward -Y (forward when the arm is raised)
    const bend = (g: THREE.BufferGeometry) => g.rotateZ(Math.PI * 0.1).rotateY(Math.PI / 2).rotateX(Math.PI).translate(0, 0.24, 0);
    if (candy) {
      // two candy limbs, each ending in a little crook, bound at a holly grip with a bell
      const limb = candyTube(new ArcXY(0, 0, 0.3, 0, Math.PI * 0.8), 0.021, 6);
      add(obj, bend(limb.core), charMat(CANDY_WHITE, { spec: 0.55 }));
      add(obj, bend(limb.stripe), charMat(CANDY_RED, { spec: 0.55 }));
      for (const [a, dir] of [
        [0, 1],
        [Math.PI * 0.8, -1],
      ] as const) {
        // a small curl at each tip, turning outward
        const tip = new THREE.Vector2(Math.cos(a) * 0.3, Math.sin(a) * 0.3);
        const out = new THREE.Vector2(Math.cos(a), Math.sin(a));
        const c = tip.clone().addScaledVector(out, 0.035);
        const start = Math.atan2(tip.y - c.y, tip.x - c.x);
        const curl = candyTube(new ArcXY(c.x, c.y, 0.035, start, start + dir * Math.PI * 1.1), 0.017, 1, 24);
        add(obj, bend(curl.core), charMat(CANDY_WHITE, { spec: 0.55 }));
        add(obj, bend(curl.stripe), charMat(CANDY_RED, { spec: 0.55 }));
      }
      add(obj, baked(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 12), { p: [0, -0.06, 0], r: [Math.PI / 2, 0, 0] }), charMat(HOLLY, { spec: 0.2 }));
      addHolly(obj, [0, -0.09, 0], 0.75, 0).rotation.x = Math.PI / 2;
      addBell(obj, [0, -0.08, 0.05], 0.7);
    } else {
      const arc = new THREE.TorusGeometry(0.3, 0.018, 8, 24, Math.PI * 0.8);
      add(obj, baked(bend(arc), {}), charMat(tier.wood));
    }
    add(obj, baked(new THREE.CylinderGeometry(0.004, 0.004, 0.56, 4), { r: [Math.PI / 2, 0, 0], p: [0, 0.062, 0] }), charMat(0xf4f1e8));
    back.rotation.set(0, Math.PI / 2, -0.5);
    back.position.set(-0.04, 0.3, -0.19);
    arms.L.add(hand);
    hand.position.set(0, -0.29, 0);
  }
  // chibi proportions want oversized, readable weapons
  // (a little smaller while slung on the back so they don't dwarf the body)
  obj.userData.handScale = classId === "bladewarden" ? 1.5 : classId === "embermage" ? 1.3 : 1.4;
  obj.userData.backScale = classId === "bladewarden" ? 1.05 : 1.1;
  obj.scale.setScalar(obj.userData.backScale);
  obj.visible = !unarmed;
  back.add(obj);
  return { obj, back, hand, armed: false };
}

function setArmed(w: WeaponRig, armed: boolean) {
  if (w.armed === armed) return;
  w.armed = armed;
  (armed ? w.hand : w.back).add(w.obj);
  w.obj.scale.setScalar(armed ? w.obj.userData.handScale : w.obj.userData.backScale);
}

/* ------------------------------------------------------------------ armour */

type HeadKind = "cap" | "hood" | "helm";
type ChestKind = "vest" | "tunic" | "mail";
type LegKind = "pants" | "greaves";
interface GearLook {
  kind: HeadKind | ChestKind | LegKind;
  main: number;
  trim: number;
  gem?: number;
  /** What sits on top of a helm. */
  crest?: "fin" | "horns" | "wings";
  metal?: boolean;
  /** The Santa suit: fur trim, a black belt, and a floppy hat with a bobble. */
  santa?: boolean;
  /** The Yulekeeper set: pine green and holly red, with gold bells. */
  yule?: boolean;
}

const LEATHER = 0x9a6238;
const GEAR_LOOKS: Record<string, GearLook> = {
  leather_cap: { kind: "cap", main: LEATHER, trim: 0x6a4124 },
  meadow_hood: { kind: "hood", main: 0x5fae5a, trim: 0xe8d27a },
  hunter_hat: { kind: "cap", main: 0x3a3550, trim: 0xffc23f, gem: 0xffc23f },
  prism_helm: { kind: "helm", main: 0xa9b4d2, trim: GOLD, gem: 0x8f7bff, crest: "fin", metal: true },
  ember_helm: { kind: "helm", main: 0x54434a, trim: 0xff8a3c, gem: 0xff5a2a, crest: "horns", metal: true },
  frost_helm: { kind: "helm", main: 0x8fc0e2, trim: 0xffffff, gem: 0x4ab8ff, crest: "wings", metal: true },
  cloth_vest: { kind: "vest", main: 0xb89466, trim: 0x7a5a38 },
  meadow_tunic: { kind: "tunic", main: 0x5fae5a, trim: 0xe8d27a },
  ember_mail: { kind: "mail", main: 0x54434a, trim: 0xff8a3c, gem: 0xff5a2a, metal: true },
  frost_mail: { kind: "mail", main: 0x8fc0e2, trim: 0xffffff, gem: 0x4ab8ff, metal: true },
  traveler_pants: { kind: "pants", main: 0x6b5a48, trim: 0x4a3d30 },
  meadow_greaves: { kind: "greaves", main: 0x7a9a52, trim: 0xe8d27a },
  prism_greaves: { kind: "greaves", main: 0xa9b4d2, trim: GOLD, metal: true },
  ember_greaves: { kind: "greaves", main: 0x54434a, trim: 0xff8a3c, metal: true },
  frost_greaves: { kind: "greaves", main: 0x8fc0e2, trim: 0xffffff, metal: true },
  // cash shop outfits: not items, drawn in place of whatever armour is equipped
  santa_hat: { kind: "cap", main: 0xd62f3a, trim: 0xfffaf2, santa: true },
  santa_coat: { kind: "tunic", main: 0xd62f3a, trim: 0xfffaf2, santa: true },
  santa_pants: { kind: "pants", main: 0xd62f3a, trim: 0xfffaf2, santa: true },
  // the Yulekeeper set, earned from Nan Holly: green first, red second, gold bells, and no white fur
  yule_cap: { kind: "cap", main: HOLLY, trim: 0xc92c3a, yule: true },
  yule_tunic: { kind: "tunic", main: HOLLY, trim: 0xc92c3a, yule: true },
  yule_leggings: { kind: "pants", main: HOLLY, trim: 0xc92c3a, yule: true },
};
const RARITY_TINT: Record<string, number> = { common: 0xb9b3a6, uncommon: 0x6fbf6a, rare: 0x5aa0ff, epic: 0xb07bff, legendary: 0xffb84a };

/** How an item is drawn when worn. Anything without its own look gets the plain piece for its slot, tinted by rarity. */
function gearLook(id: string | undefined, slot: "head" | "chest" | "legs"): GearLook | null {
  if (!id) return null;
  const known = GEAR_LOOKS[id];
  if (known) return known;
  const item = ITEMS[id];
  if (!item || item.slot !== slot) return null;
  const main = RARITY_TINT[item.rarity] ?? RARITY_TINT.common;
  return { kind: slot === "head" ? "cap" : slot === "chest" ? "vest" : "pants", main, trim: 0x4a3d30 };
}

const HAT_R = HEAD_R * 1.33;
/** Where each kind of headgear stops, as a height on the head: the crown line, and how far down the back and sides it reaches. */
const HAT_EDGE: Record<HeadKind, { brow: number; nape: number }> = {
  cap: { brow: 0.42, nape: 0.42 },
  hood: { brow: 0.5, nape: -0.95 },
  helm: { brow: 0.45, nape: -0.35 },
};

/** True for a point (in head radii) that the headgear covers. The face stays open below the brow. */
function underHat(kind: HeadKind, x: number, y: number, z: number) {
  const e = HAT_EDGE[kind];
  if (y >= e.brow) return true;
  if (y < e.nape) return false;
  // the back and sides: everything behind a line a little in front of the ears
  return z < 0.35 - Math.abs(x) * 0.15;
}

const tuckedCache = new Map<string, THREE.BufferGeometry>();
/** The hair with everything under the hat pressed flat against the head, so nothing pokes through. */
function tuckedHair(style: number, kind: HeadKind, hair: THREE.BufferGeometry) {
  const key = `${((style % 6) + 6) % 6}:${kind}`;
  let geo = tuckedCache.get(key);
  if (geo) return geo;
  geo = hair.clone();
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const max = HAT_R * 0.93;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    if (!underHat(kind, v.x / HEAD_R, v.y / HEAD_R, v.z / HEAD_R)) continue;
    const len = v.length();
    if (len > max) v.multiplyScalar(max / len);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  tuckedCache.set(key, geo);
  return geo;
}

const shellCache = new Map<HeadKind, THREE.BufferGeometry>();
/** The body of a hat: a sphere around the head with the uncovered part cut away. */
function hatShell(kind: HeadKind) {
  let geo = shellCache.get(kind);
  if (geo) return geo;
  const full = new THREE.SphereGeometry(HAT_R, 48, 32).toNonIndexed();
  const pos = full.getAttribute("position") as THREE.BufferAttribute;
  const keep: number[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    const m = a.clone().add(b).add(c).divideScalar(3 * HEAD_R);
    if (!underHat(kind, m.x, m.y, m.z)) continue;
    for (const v of [a, b, c]) keep.push(v.x * HEAD_W, v.y, v.z);
  }
  const cut = new THREE.BufferGeometry();
  cut.setAttribute("position", new THREE.Float32BufferAttribute(keep, 3));
  const shell = mergeVertices(cut);
  shell.computeVertexNormals();
  shellCache.set(kind, shell);
  return shell;
}

/** A ring lying flat around the head at a given height (in head radii), following the hat's curve. */
function hatBand(y: number, tube: number, arc = Math.PI * 2, from = 0) {
  const r = Math.sqrt(Math.max(0.01, HAT_R * HAT_R - (y * HEAD_R) ** 2));
  const g = new THREE.TorusGeometry(r, tube, 8, 40, arc);
  return baked(g, { r: [Math.PI / 2, 0, 0] }).rotateY(from).translate(0, y * HEAD_R, 0);
}

function addHeadGear(head: THREE.Object3D, look: GearLook) {
  const kind = look.kind as HeadKind;
  const main = charMat(look.main, { spec: look.metal ? 0.35 : 0.08 });
  main.side = THREE.DoubleSide;
  const trim = charMat(look.trim, { spec: look.metal ? 0.5 : 0.1 });
  const R0 = HEAD_R;
  add(head, hatShell(kind), main);
  if (look.santa) {
    // thick fur brim, and a soft cone that flops over to one side with a bobble on the end
    add(head, hatBand(0.44, 0.075), trim);
    add(head, baked(new THREE.ConeGeometry(HAT_R * 0.78, 0.5, 20), { p: [0.1, HAT_R * 1.0, -0.02], r: [0, 0, -0.5] }), main);
    add(head, baked(new THREE.ConeGeometry(0.15, 0.36, 16), { p: [0.36, HAT_R * 1.05, -0.03], r: [0, 0, -1.85] }), main);
    add(head, baked(new THREE.SphereGeometry(0.095, 16, 12), { p: [0.55, HAT_R * 0.88, -0.03] }), trim);
  } else if (look.yule) {
    // a knitted red band, a green point that sweeps back off the crown with a bell on the end,
    // and a sprig of holly tucked in at the side
    add(head, hatBand(0.44, 0.045), trim);
    for (let i = 0; i < 18; i++) {
      // ribbing on the band
      const a = (i / 18) * Math.PI * 2;
      const r = Math.sqrt(HAT_R * HAT_R - (0.44 * HEAD_R) ** 2) + 0.037;
      add(head, baked(new THREE.CapsuleGeometry(0.01, 0.04, 3, 6), { p: [Math.sin(a) * r, 0.44 * HEAD_R, Math.cos(a) * r] }), trim);
    }
    const tip = new THREE.CubicBezierCurve3(
      new THREE.Vector3(0, HAT_R * 0.75, -0.02),
      new THREE.Vector3(0, HAT_R * 1.3, -0.05),
      new THREE.Vector3(0, HAT_R * 1.35, -0.26),
      new THREE.Vector3(0, HAT_R * 1.02, -0.42)
    );
    add(head, taperedTube(tip, (u) => 0.03 + 0.19 * Math.pow(1 - u, 1.15), 24, 20), main);
    const end = tip.getPoint(1);
    addBell(head, [end.x, end.y - 0.02, end.z], 1.25);
    addHolly(head, [HAT_R * 0.55, 0.47 * HEAD_R, HAT_R * 0.78], 1.15, 0.25).rotation.y = 0.6;
  } else if (kind === "cap") {
    add(head, hatBand(0.44, 0.03), trim);
    // short stiff peak over the brow
    add(head, baked(new THREE.SphereGeometry(R0, 24, 12), { p: [0, 0.44 * R0, 1.08 * R0], s: [0.86, 0.1, 0.62] }), main);
    add(head, baked(new THREE.SphereGeometry(R0, 20, 10), { p: [0, 0.4 * R0, 1.1 * R0], s: [0.9, 0.05, 0.66] }), trim);
    add(head, baked(new THREE.SphereGeometry(0.05, 12, 10), { p: [0, HAT_R * 0.99, 0], s: [1, 0.6, 1] }), trim);
    // stitched panel seams
    for (const ry of [0, Math.PI / 3, -Math.PI / 3]) {
      add(head, baked(new THREE.TorusGeometry(HAT_R + 0.002, 0.008, 6, 28, Math.PI * 0.74), { r: [0, 0, Math.PI * 0.13] }).rotateY(ry), trim);
    }
  } else if (kind === "hood") {
    // rolled rim around the face opening, and a soft point hanging off the back
    add(head, hatBand(0.52, 0.045, Math.PI * 0.86, Math.PI * 0.07), trim);
    for (const s of [-1, 1]) {
      add(head, baked(new THREE.CapsuleGeometry(0.03, 0.5, 6, 12), { p: [s * HAT_R * 0.97, -0.22 * R0, 0.33 * R0], r: [0.06, 0, s * 0.04] }), trim);
    }
    add(head, baked(new THREE.ConeGeometry(0.2, 0.46, 18), { p: [0, 0.72 * R0, -1.2 * R0], r: [-2.05, 0, 0] }), main);
    add(head, baked(new THREE.SphereGeometry(0.05, 12, 10), { p: [0, 0.42 * R0, -1.78 * R0] }), trim);
    // clasp at the throat
    add(head, baked(new THREE.SphereGeometry(0.055, 12, 10), { p: [0, -0.98 * R0, 0.62 * R0], s: [1, 1, 0.6] }), trim);
  } else {
    add(head, hatBand(0.47, 0.04), trim);
    // cheek guards and a nose bar
    for (const s of [-1, 1]) {
      add(head, baked(new THREE.SphereGeometry(0.15, 16, 12), { p: [s * HAT_R * 0.9, -0.22 * R0, 0.42 * R0], s: [0.3, 1.25, 0.8] }), main);
    }
    if (look.gem) {
      const gem = baked(new THREE.OctahedronGeometry(0.075), { p: [0, 0.62 * R0, HAT_R * 0.95], s: [0.8, 1.15, 0.5] });
      add(head, gem, charMat(look.gem, { spec: 0.9 }));
    }
    if (look.crest === "horns") {
      for (const s of [-1, 1]) {
        add(head, baked(new THREE.ConeGeometry(0.085, 0.42, 14), { p: [s * 1.2 * R0, 1.0 * R0, 0], r: [0, 0, -s * 0.95] }), charMat(0xf3e6cf, { spec: 0.3 }));
        add(head, baked(new THREE.TorusGeometry(0.085, 0.022, 8, 16), { p: [s * 0.98 * R0, 0.84 * R0, 0], r: [Math.PI / 2, -s * 0.95, 0] }), trim);
      }
      add(head, hatBand(1.05, 0.03, Math.PI * 2), trim);
    } else if (look.crest === "wings") {
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const g = new THREE.ConeGeometry(0.07, 0.42 - i * 0.08, 4);
          add(head, baked(g, { p: [s * (1.22 + i * 0.02) * R0, (0.75 - i * 0.24) * R0, (-0.25 - i * 0.2) * R0], r: [-0.9 - i * 0.25, 0, -s * 0.25], s: [0.35, 1, 1] }), trim);
        }
        add(head, baked(new THREE.SphereGeometry(0.07, 12, 10), { p: [s * HAT_R, 0.3 * R0, 0.05 * R0], s: [0.5, 1, 1] }), charMat(look.gem ?? look.trim, { spec: 0.9 }));
      }
    } else {
      // a fin running front to back over the crown
      const fin = new THREE.TorusGeometry(HAT_R + 0.03, 0.05, 8, 28, Math.PI * 0.8);
      add(head, baked(fin, { r: [0, Math.PI / 2, 0], s: [0.5, 1.06, 1] }).rotateX(-Math.PI * 0.12), trim);
    }
  }
}

/** Armour over the shirt. Returns the pieces that cover the shirt's painted area, so a tailored design can show instead. */
function addChestGear(torso: THREE.Object3D, arms: THREE.Object3D[], look: GearLook): THREE.Mesh[] {
  const kind = look.kind as ChestKind;
  const main = charMat(look.main, { spec: look.metal ? 0.55 : 0.06 });
  const trim = charMat(look.trim, { spec: look.metal ? 0.5 : 0.1 });
  const cover: THREE.Mesh[] = [];
  const grow = kind === "mail" ? 1.1 : 1.07;
  const hem = kind === "tunic" ? -0.07 : kind === "mail" ? 0.0 : 0.075;
  const hemR = kind === "tunic" ? 0.232 : 0.203;
  const body = new THREE.LatheGeometry(
    [
      new THREE.Vector2(hemR * grow, hem),
      new THREE.Vector2(0.2 * grow, 0.08),
      new THREE.Vector2(0.176 * grow, 0.19),
      new THREE.Vector2(0.15 * grow, 0.3),
      new THREE.Vector2(0.118 * grow, 0.39),
      new THREE.Vector2(0.075, 0.432),
    ],
    36,
    // a vest hangs open down the front
    kind === "vest" ? 0.42 : 0,
    kind === "vest" ? Math.PI * 2 - 0.84 : Math.PI * 2
  );
  main.side = THREE.DoubleSide; // open at the hem and down a vest's front
  // the Yulekeeper tunic is a touch deeper, so the shirt's waist band can't show through at the front
  const depth = look.yule ? 0.97 : 0.9;
  cover.push(add(torso, baked(body, { s: [1.1, 1, depth] }), main));
  if (kind === "vest") {
    // bound edges down the opening, and a pocket
    for (const s of [-1, 1]) {
      const a = s * 0.42;
      cover.push(add(torso, baked(new THREE.CapsuleGeometry(0.016, 0.3, 4, 8), { p: [Math.sin(a) * 0.19 * 1.1, 0.22, Math.cos(a) * 0.19 * 0.9], r: [-0.2, 0, s * 0.1] }), trim));
    }
    cover.push(add(torso, baked(new THREE.TorusGeometry(0.2 * grow, 0.014, 6, 32, Math.PI * 2 - 0.84), { p: [0, 0.08, 0], r: [Math.PI / 2, 0, Math.PI / 2 + 0.42], s: [1.1, 1, 0.9] }), trim));
  } else {
    // belt and buckle
    cover.push(add(torso, baked(new THREE.TorusGeometry(0.2 * grow, 0.02, 8, 36), { p: [0, 0.085, 0], r: [Math.PI / 2, 0, 0], s: [1.1, 1.5, 0.9] }), charMat(look.santa ? 0x1d1a22 : look.yule ? look.trim : kind === "tunic" ? 0x6a4124 : 0x3d3a4a)));
    cover.push(add(torso, baked(new THREE.BoxGeometry(0.07, 0.06, 0.03), { p: [0, 0.085, 0.2 * grow * 0.9 + 0.012] }), look.santa || look.yule ? charMat(GOLD, { spec: 0.9 }) : kind === "tunic" ? trim : charMat(look.gem ?? look.trim, { spec: 0.9 })));
    if (look.santa) {
      // fur down the front, and a fat fur hem and collar
      cover.push(add(torso, baked(new THREE.CapsuleGeometry(0.028, 0.3, 6, 10), { p: [0, 0.2, 0.172], r: [-0.26, 0, 0] }), trim));
      cover.push(add(torso, baked(new THREE.TorusGeometry(hemR * grow, 0.034, 8, 36), { p: [0, hem, 0], r: [Math.PI / 2, 0, 0], s: [1.1, 1, 0.9] }), trim));
      cover.push(add(torso, baked(new THREE.TorusGeometry(0.085, 0.034, 8, 24), { p: [0, 0.41, 0], r: [Math.PI / 2, 0, 0] }), trim));
    } else if (kind === "tunic") cover.push(add(torso, baked(new THREE.TorusGeometry(hemR * grow, 0.016, 6, 36), { p: [0, hem, 0], r: [Math.PI / 2, 0, 0], s: [1.1, 1, 0.9] }), trim));
  }
  if (look.yule) {
    // a red collar, three gold bells down the front, and the sash's tails hanging at the hip
    cover.push(add(torso, baked(new THREE.TorusGeometry(0.085, 0.026, 8, 24), { p: [0, 0.41, 0], r: [Math.PI / 2, 0, 0] }), trim));
    for (const [y, r] of [
      [0.33, 0.14],
      [0.25, 0.162],
      [0.17, 0.18],
    ])
      addBell(torso, [0, y + 0.03, r * grow * depth + 0.014], 0.62).rotation.x = -0.2;
    for (const s of [-1, 1])
      cover.push(add(torso, baked(new THREE.CapsuleGeometry(0.022, 0.09, 4, 8), { p: [0.11 + s * 0.022, 0.02, 0.17], r: [0.2, 0, s * 0.18], s: [1.3, 1, 0.5] }), trim));
  } else if (kind === "tunic" && !look.santa) {
    // laced collar
    cover.push(add(torso, baked(new THREE.ConeGeometry(0.06, 0.13, 3), { p: [0, 0.34, 0.132], r: [Math.PI + 0.32, 0, 0], s: [1, 1, 0.3] }), trim));
  }
  if (kind === "mail") {
    // breastplate ridge, an emblem, and pauldrons that ride on the arms
    cover.push(add(torso, baked(new THREE.SphereGeometry(0.15, 20, 14), { p: [0, 0.25, 0.075], s: [1.08, 0.9, 0.72] }), main));
    cover.push(add(torso, baked(new THREE.OctahedronGeometry(0.05), { p: [0, 0.27, 0.185], s: [0.9, 1.2, 0.4] }), charMat(look.gem ?? look.trim, { spec: 0.9 })));
    for (const arm of arms) {
      add(arm, baked(new THREE.SphereGeometry(0.105, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), { p: [0, 0.01, 0], s: [1.1, 0.95, 1.2] }), main);
      add(arm, baked(new THREE.TorusGeometry(0.098, 0.016, 8, 20), { p: [0, -0.02, 0], r: [Math.PI / 2, 0, 0], s: [1.1, 1, 1.2] }), trim);
    }
  } else {
    for (const arm of arms) {
      if (look.santa || look.yule) {
        // sleeves to the wrist: fur cuffs on the Santa coat, a slim red cuff on the Yulekeeper tunic
        // (the Yulekeeper sleeve is a little fuller, so the shirt's own sleeve band stays hidden under it)
        add(arm, baked(new THREE.SphereGeometry(look.yule ? 0.088 : 0.074, 16, 12), {}), main);
        add(arm, baked(look.yule ? new THREE.CylinderGeometry(0.088, 0.104, 0.2, 18) : new THREE.CylinderGeometry(0.07, 0.09, 0.2, 18), { p: [0, -0.09, 0] }), main);
        add(arm, baked(new THREE.TorusGeometry(look.yule ? 0.1 : 0.084, look.santa ? 0.03 : 0.018, 8, 18), { p: [0, -0.195, 0], r: [Math.PI / 2, 0, 0] }), trim);
      } else add(arm, baked(new THREE.TorusGeometry(0.07, 0.02, 8, 18), { p: [0, 0.0, 0], r: [Math.PI / 2, 0, 0] }), kind === "vest" ? trim : main);
    }
  }
  return cover;
}

function addLegGear(leg: THREE.Object3D, look: GearLook) {
  const main = charMat(look.main, { spec: look.metal ? 0.55 : 0.06 });
  const trim = charMat(look.trim, { spec: look.metal ? 0.5 : 0.1 });
  if (look.kind === "pants") {
    // full-length legs tucked into the shoe
    add(leg, baked(new THREE.CylinderGeometry(0.104, 0.128, 0.18, 20), { p: [0, -0.055, 0] }), main);
    add(leg, baked(new THREE.CylinderGeometry(0.09, 0.1, 0.2, 18), { p: [0, -0.2, 0] }), main);
    add(leg, baked(new THREE.TorusGeometry(0.094, look.santa ? 0.03 : 0.016, 8, 18), { p: [0, -0.285, 0.005], r: [Math.PI / 2, 0, 0] }), look.yule ? charMat(GOLD, { spec: 0.8 }) : trim);
    if (look.yule) {
      // red stripes up to the knee, and a bell at each ankle
      for (const y of [-0.13, -0.185, -0.24]) {
        const r = 0.096 + (-0.1 - y) * 0.05; // just proud of the shin, which widens toward the ankle
        add(leg, baked(new THREE.CylinderGeometry(r - 0.0006, r + 0.0006, 0.026, 18), { p: [0, y, 0] }), trim);
      }
      addBell(leg, [0, -0.27, 0.1], 0.75);
    }
    return;
  }
  // greaves: padded thigh, a shin plate and a knee cap
  add(leg, baked(new THREE.CylinderGeometry(0.104, 0.128, 0.18, 20), { p: [0, -0.055, 0] }), charMat(look.metal ? 0x3d3a4a : look.trim));
  add(leg, baked(new THREE.CylinderGeometry(0.1, 0.108, 0.19, 18), { p: [0, -0.205, 0] }), main);
  add(leg, baked(new THREE.SphereGeometry(0.06, 14, 10), { p: [0, -0.145, 0.08], s: [1, 0.9, 0.55] }), main);
  add(leg, baked(new THREE.TorusGeometry(0.106, 0.018, 8, 18), { p: [0, -0.295, 0.005], r: [Math.PI / 2, 0, 0] }), trim);
  add(leg, baked(new THREE.TorusGeometry(0.102, 0.014, 8, 18), { p: [0, -0.115, 0], r: [Math.PI / 2, 0, 0] }), trim);
}

export function createCharacterMesh(opts: CharacterLook): THREE.Group {
  const root = new THREE.Group();
  root.name = "character";
  const skinC = SKIN_TONES[((opts.skin % SKIN_TONES.length) + SKIN_TONES.length) % SKIN_TONES.length];
  const hairC = HAIR_COLORS[((opts.hairColor % HAIR_COLORS.length) + HAIR_COLORS.length) % HAIR_COLORS.length];
  const outfit = OUTFITS[((opts.outfit % OUTFITS.length) + OUTFITS.length) % OUTFITS.length];
  const skin = charMat(skinC);
  const top = charMat(outfit.top);
  const trim = charMat(outfit.trim);
  const bottom = charMat(outfit.bottom);
  const shoe = charMat(outfit.shoe);

  const headLook = gearLook(opts.head, "head");
  const chestLook = gearLook(opts.chest, "chest");
  const legLook = gearLook(opts.legs, "legs");

  const rig = new THREE.Group();
  root.add(rig);

  /* legs: short, sturdy, planted apart */
  const hips = new THREE.Group();
  hips.position.y = HIP_Y;
  rig.add(hips);
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.108, 0, 0);
    hips.add(leg);
    const lg = new THREE.Group();
    lg.rotation.z = s * 0.13;
    lg.scale.set(1.16, 1, 1.16);
    leg.add(lg);
    add(lg, baked(new THREE.CylinderGeometry(0.098, 0.122, 0.17, 20), { p: [0, -0.055, 0] }), bottom);
    add(lg, baked(new THREE.CylinderGeometry(0.072, 0.084, 0.2, 18), { p: [0, -0.2, 0] }), skin);
    // big rounded shoe with a flat sole
    const sg = new THREE.SphereGeometry(0.128, 24, 16);
    const sp = sg.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < sp.count; i++) {
      const y = Math.max(-0.055, sp.getY(i) * 0.82);
      sp.setXYZ(i, sp.getX(i) * 0.95, y, sp.getZ(i) * 1.4);
    }
    add(lg, baked(sg, { p: [0, -0.345, 0.05] }), shoe);
    add(lg, baked(new THREE.CylinderGeometry(0.124, 0.124, 0.026, 24), { p: [0, -0.402, 0.05], s: [0.96, 1, 1.42] }), charMat(0xffffff));
    add(lg, baked(new THREE.TorusGeometry(0.08, 0.022, 8, 18), { p: [0, -0.285, 0.005], r: [Math.PI / 2, 0, 0] }), trim);
    if (legLook) addLegGear(lg, legLook);
    legs.push(leg);
  }

  /* torso: a short bell that flares at the hem */
  const torso = new THREE.Group();
  torso.position.y = HIP_Y;
  rig.add(torso);
  add(torso, baked(new THREE.SphereGeometry(0.175, 22, 16), { p: [0, -0.015, 0], s: [1.12, 0.6, 0.92] }), bottom);
  const shirt = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, -0.005),
      new THREE.Vector2(0.17, -0.008),
      new THREE.Vector2(0.203, 0.012),
      new THREE.Vector2(0.2, 0.07),
      new THREE.Vector2(0.176, 0.19),
      new THREE.Vector2(0.15, 0.3),
      new THREE.Vector2(0.118, 0.385),
      new THREE.Vector2(0.06, 0.43),
      new THREE.Vector2(0.0, 0.435),
    ],
    36,
    // start the sweep at the back, so a painted design has its seam behind and the chest in the middle
    Math.PI
  );
  // map the design by height, hem at the bottom of the image and collar at the top, so none of it hides under the caps
  {
    const pos = shirt.getAttribute("position") as THREE.BufferAttribute;
    const uv = shirt.getAttribute("uv") as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setY(i, Math.min(1, Math.max(0, (pos.getY(i) + 0.008) / 0.443)));
  }
  const shirtMesh = add(torso, baked(shirt, { s: [1.1, 1, 0.9] }), top);
  const sleeves: THREE.Mesh[] = [];
  add(torso, baked(new THREE.TorusGeometry(0.196, 0.018, 8, 36), { p: [0, 0.02, 0], r: [Math.PI / 2, 0, 0], s: [1.1, 1, 0.9] }), trim);
  add(torso, baked(new THREE.TorusGeometry(0.068, 0.022, 8, 20), { p: [0, 0.418, 0], r: [Math.PI / 2, 0, 0] }), trim);
  add(torso, baked(new THREE.CylinderGeometry(0.05, 0.055, 0.08, 14), { p: [0, 0.455, 0] }), skin);

  /* arms: held out from the body, widening down to big mitten fists */
  const arms: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.168, 0.35, 0);
    arm.scale.setScalar(1.2);
    arm.rotation.z = s * 0.44;
    arm.userData.restZ = s * 0.44;
    arm.rotation.order = "YXZ"; // lets an attack yaw a raised arm toward the target
    torso.add(arm);
    sleeves.push(add(arm, baked(new THREE.SphereGeometry(0.068, 16, 12), {}), top));
    sleeves.push(add(arm, baked(new THREE.CylinderGeometry(0.064, 0.086, 0.12, 18), { p: [0, -0.055, 0] }), top));
    add(arm, baked(new THREE.TorusGeometry(0.082, 0.015, 8, 18), { p: [0, -0.115, 0], r: [Math.PI / 2, 0, 0] }), trim);
    add(arm, baked(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 14), { p: [0, -0.17, 0] }), skin);
    add(arm, baked(new THREE.SphereGeometry(0.076, 18, 14), { p: [0, -0.275, 0.008], s: [1, 1.05, 1.05] }), skin);
    arms.push(arm);
  }

  const chestCover = chestLook ? addChestGear(torso, arms, chestLook) : [];

  const weapon = addClassGear(torso, { L: arms[0], R: arms[1] }, opts.classId, ITEMS[opts.weapon ?? ""]?.rarity, opts.weapon === "", !!opts.weapon?.startsWith("yule_"));

  /* head */
  const head = new THREE.Group();
  head.position.set(0, 0.48 + HEAD_R * 0.86, 0);
  torso.add(head);
  const faceMat = headMat(skinC, faceTexture(opts));
  add(head, headGeometry(), faceMat);
  for (const s of [-1, 1]) {
    add(head, baked(new THREE.SphereGeometry(0.07, 14, 10), { p: [s * 0.375, -0.07, -0.01], s: [0.45, 1, 0.8] }), skin);
  }
  const { hair, accents } = hairGeometry(opts.hair);
  add(head, headLook ? tuckedHair(opts.hair, headLook.kind as HeadKind, hair) : hair, charMat(hairC, { grad: 0.3, hair: true }));
  // hair ties sit where a hood or helm goes; a cap leaves them showing
  if (accents && (!headLook || headLook.kind === "cap")) add(head, accents, charMat(outfit.top, { spec: 0.3 }));
  if (headLook) addHeadGear(head, headLook);

  // contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.3, 20),
    new THREE.MeshBasicMaterial({ color: 0x1a1428, transparent: true, opacity: 0.26, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  if (opts.name) {
    const tag = makeNameTag(opts.name, { style: opts.tagStyle ?? "player", title: opts.title, honor: opts.honor });
    tag.position.y = opts.title ? 1.92 : 1.8;
    root.add(tag);
  }

  root.userData.parts = { rig, torso, armL: arms[0], armR: arms[1], legL: legs[0], legR: legs[1], head };
  root.userData.shirt = { mesh: shirtMesh, sleeves, stock: top, cover: chestCover };
  root.userData.weapon = weapon;
  root.userData.classId = opts.classId;
  root.userData.face = { mat: faceMat, open: faceTexture(opts), closed: faceTexture(opts, true), seed: Math.random() * 4 };
  return root;
}

/* --------------------------------------------------------------- animation */

/**
 * Dress a character in a painted shirt, or pass null to put the stock one back.
 * The texture wraps once around the torso; the sleeves take a single matching colour.
 */
export function setShirtDesign(root: THREE.Object3D, tex: THREE.Texture | null, sleeve = 0xffffff) {
  const shirt = root.userData.shirt as { mesh: THREE.Mesh; sleeves: THREE.Mesh[]; stock: THREE.Material; cover?: THREE.Mesh[] } | undefined;
  if (!shirt) return;
  // a tailored design is worn to be seen: it shows in place of the chest armour's body
  for (const c of shirt.cover ?? []) c.visible = !tex;
  const old = shirt.mesh.material as THREE.ShaderMaterial;
  if (old !== shirt.stock) old.dispose();
  if (!tex) {
    shirt.mesh.material = shirt.stock;
    for (const s of shirt.sleeves) s.material = shirt.stock;
    return;
  }
  shirt.mesh.material = new THREE.ShaderMaterial({
    defines: { DESIGN: "" },
    uniforms: {
      uColor: { value: new THREE.Color(0xffffff) },
      uShade: { value: SHADE_COOL },
      uLight: { value: LIGHT_DIR },
      uSpec: { value: 0 },
      uGrad: { value: 0 },
      uWrap: { value: 0 },
      uMap: { value: tex },
    },
    vertexShader: charVert,
    fragmentShader: charFrag,
  });
  for (const s of shirt.sleeves) s.material = charMat(sleeve);
}

export type AttackStyle = "slash" | "spin" | "smash" | "guard" | "dash" | "roll" | "cast" | "burst" | "shoot";

const SKILL_STYLE: Record<string, AttackStyle> = {
  bw_slash: "slash",
  bw_cleave: "spin",
  bw_guard: "guard",
  bw_smash: "smash",
  bw_dash: "dash",
  em_bolt: "cast",
  em_nova: "burst",
  em_beam: "cast",
  em_ward: "burst",
  em_blink: "dash",
  pf_shot: "shoot",
  pf_volley: "shoot",
  pf_pierce: "shoot",
  pf_trap: "smash",
  pf_roll: "roll",
  db_fang: "slash",
  db_flurry: "spin",
  db_veil: "guard",
  db_throw: "cast",
  db_step: "dash",
};
const STYLE_DUR: Record<AttackStyle, number> = {
  slash: 0.4,
  spin: 0.5,
  smash: 0.62,
  guard: 0.7,
  dash: 0.35,
  roll: 0.45,
  cast: 0.48,
  burst: 0.65,
  shoot: 0.5,
};
const CLASS_DEFAULT: Record<ClassId, AttackStyle> = { bladewarden: "slash", embermage: "cast", pathfinder: "shoot", duskblade: "slash" };

export function attackStyleFor(skillId: string, classId: ClassId): AttackStyle {
  return SKILL_STYLE[skillId] ?? CLASS_DEFAULT[classId];
}

/** Start an attack animation. `t` is the same clock passed to animateCharacter. Returns the style used. */
export function triggerAttack(root: THREE.Group, skillId: string, t: number): AttackStyle {
  const style = attackStyleFor(skillId, (root.userData.classId ?? "bladewarden") as ClassId);
  const prev = root.userData.attack as { style: AttackStyle; combo: number; t0: number } | undefined;
  // alternate the basic slash direction for a simple combo feel
  const combo = prev && prev.style === style && t - prev.t0 < 1.2 ? prev.combo + 1 : 0;
  root.userData.attack = { style, t0: t, dur: STYLE_DUR[style], combo };
  root.userData.armedUntil = t + STYLE_DUR[style] + 3;
  return style;
}

/** Piecewise eased interpolation over keyframes [time, value]. */
function key(u: number, ...k: [number, number][]) {
  if (u <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (u <= k[i][0]) {
      const x = (u - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
      const e = x * x * (3 - 2 * x);
      return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * e;
    }
  }
  return k[k.length - 1][1];
}

export function animateCharacter(root: THREE.Group, anim: number, t: number) {
  const p = root.userData.parts as
    | { rig: THREE.Group; torso: THREE.Group; armL: THREE.Group; armR: THREE.Group; legL: THREE.Group; legR: THREE.Group; head: THREE.Group }
    | undefined;
  if (!p) return;

  // blink
  const face = root.userData.face as { mat: THREE.ShaderMaterial; open: THREE.Texture; closed: THREE.Texture; seed: number } | undefined;
  if (face) face.mat.uniforms.uFace.value = (t + face.seed) % 3.6 < 0.13 || anim === 4 ? face.closed : face.open;

  const weapon = root.userData.weapon as WeaponRig | undefined;
  p.rig.rotation.set(0, 0, 0);
  if (anim === 4) {
    p.rig.rotation.x = -Math.PI / 2;
    p.rig.position.y = 0.2;
    if (weapon) setArmed(weapon, false);
    return;
  }

  const run = anim === 1;
  const hurt = anim === 3;
  const stride = Math.sin(t * 11);
  const breathe = Math.sin(t * 2.2);
  const armed = (root.userData.armedUntil ?? 0) > t;
  if (weapon) setArmed(weapon, armed);

  p.legL.rotation.x = run ? -stride * 0.85 : 0;
  p.legR.rotation.x = run ? stride * 0.85 : 0;
  p.legL.rotation.z = p.legR.rotation.z = 0;
  p.torso.rotation.set(run ? 0.14 : hurt ? -0.25 : 0, run ? stride * 0.08 : 0, 0);
  p.torso.position.y = HIP_Y + (run ? 0 : breathe * 0.006);
  const restL = p.armL.userData.restZ as number;
  const restR = p.armR.userData.restZ as number;
  // combat stance: weapon arm held ready in front instead of dangling
  const readyR = armed && weapon?.hand.parent === p.armR ? -0.75 : 0;
  const readyL = armed && weapon?.hand.parent === p.armL ? -0.6 : 0;
  p.armL.rotation.set(readyL || (run ? stride * 0.9 : breathe * 0.04), 0, restL + (run ? -0.05 : breathe * 0.02));
  p.armR.rotation.set(readyR || (run ? -stride * 0.9 : -breathe * 0.04), 0, restR - (run ? -0.05 : breathe * 0.02));
  p.head.rotation.set(run ? -0.08 : hurt ? 0.25 : 0, 0, run ? 0 : Math.sin(t * 1.1) * 0.035);
  p.rig.position.y = run ? Math.abs(Math.cos(t * 11)) * 0.05 : 0;
  if (anim === 5) {
    // performing: sway in time, arms up as if playing
    const beat = Math.sin(t * 5);
    p.torso.rotation.set(0.05, 0, beat * 0.09);
    p.head.rotation.set(-0.08, 0, -beat * 0.12);
    p.armL.rotation.set(-1.15 + beat * 0.25, 0, restL + 0.35);
    p.armR.rotation.set(-1.15 - beat * 0.25, 0, restR - 0.35);
    p.rig.position.y = Math.abs(Math.sin(t * 5)) * 0.035;
    if (weapon) setArmed(weapon, false);
  }

  if (anim === 6) {
    // fishing: both hands out in front on the rod, weight settled, watching the float
    const tug = root.userData.fishBite ? Math.sin(t * 30) * 0.06 - 0.18 : 0;
    p.torso.rotation.set(0.07 - tug * 0.4, 0, 0);
    p.head.rotation.set(0.1, 0, 0);
    p.armR.rotation.set(-1.2 + tug + breathe * 0.025, 0, restR - 0.36);
    p.armL.rotation.set(-1.0 + tug + breathe * 0.025, 0, restL + 0.4);
    if (weapon) setArmed(weapon, false);
  }

  const a = root.userData.attack as { style: AttackStyle; t0: number; dur: number; combo: number } | undefined;
  if (!a) return;
  const u = (t - a.t0) / a.dur;
  if (u < 0 || u >= 1) {
    root.userData.attack = undefined;
    return;
  }
  const R = p.armR.rotation;
  const L = p.armL.rotation;
  const T = p.torso.rotation;
  const flip = a.combo % 2 ? -1 : 1;

  switch (a.style) {
    case "slash": {
      // wind up over the shoulder, cut diagonally across the body, follow through
      R.x = key(u, [0, -0.8], [0.22, -2.9], [0.5, -0.9], [0.72, 0.15], [1, -0.75]);
      R.z = restR + key(u, [0, 0], [0.22, 0.55 * flip], [0.6, -0.7 * flip], [1, 0]);
      T.y = key(u, [0, 0], [0.22, -0.55 * flip], [0.6, 0.75 * flip], [1, 0]);
      T.x = key(u, [0, 0], [0.22, -0.12], [0.55, 0.3], [1, 0]);
      L.x = key(u, [0, 0], [0.3, 0.5], [1, 0]);
      p.rig.position.y += key(u, [0, 0], [0.3, 0.06], [0.55, 0], [1, 0]);
      break;
    }
    case "spin": {
      p.rig.rotation.y = key(u, [0, 0], [0.12, -0.5], [0.8, Math.PI * 2 + 0.2], [1, Math.PI * 2]);
      R.x = -1.45;
      R.z = restR + key(u, [0, 0], [0.15, 1.1], [0.85, 1.1], [1, 0]);
      L.z = restL - key(u, [0, 0], [0.15, 0.9], [0.85, 0.9], [1, 0]);
      T.x = 0.12;
      break;
    }
    case "smash": {
      R.x = L.x = key(u, [0, 0], [0.38, -3.0], [0.55, -0.9], [0.8, -0.7], [1, 0]);
      R.z = restR - 0.25;
      L.z = restL + 0.25;
      T.x = key(u, [0, 0], [0.38, -0.3], [0.55, 0.5], [0.8, 0.45], [1, 0]);
      p.rig.position.y = key(u, [0, 0], [0.36, 0.42], [0.55, -0.04], [1, 0]);
      p.legL.rotation.x = p.legR.rotation.x = key(u, [0, 0], [0.36, 0.7], [0.55, -0.2], [1, 0]);
      break;
    }
    case "guard": {
      const hold = key(u, [0, 0], [0.15, 1], [0.8, 1], [1, 0]);
      L.x = -1.5 * hold;
      L.z = restL + 0.9 * hold;
      R.x = -0.9 * hold;
      T.y = 0.4 * hold;
      p.rig.position.y = -0.05 * hold;
      p.legL.rotation.z = -0.25 * hold;
      p.legR.rotation.z = 0.25 * hold;
      break;
    }
    case "dash": {
      const lean = key(u, [0, 0], [0.2, 1], [0.7, 1], [1, 0]);
      T.x = 0.75 * lean;
      R.x = L.x = 1.1 * lean;
      p.head.rotation.x = -0.5 * lean;
      p.legL.rotation.x = -0.9 * lean;
      p.legR.rotation.x = 0.7 * lean;
      break;
    }
    case "roll": {
      p.rig.rotation.x = key(u, [0, 0], [0.85, Math.PI * 2], [1, Math.PI * 2]);
      p.rig.position.y = 0.35 * Math.sin(Math.min(1, u / 0.85) * Math.PI);
      T.x = 0.6;
      R.x = L.x = -1.2;
      p.legL.rotation.x = p.legR.rotation.x = -1.3;
      break;
    }
    case "cast": {
      // draw the staff back, then thrust it at the target
      R.x = key(u, [0, -0.75], [0.3, -0.25], [0.5, -1.35], [0.75, -1.25], [1, -0.75]);
      R.z = restR + key(u, [0, 0], [0.3, 0.5], [0.5, -0.25], [1, 0]);
      L.x = key(u, [0, 0], [0.3, -0.4], [0.5, 0.5], [1, 0]);
      T.y = key(u, [0, 0], [0.3, -0.5], [0.5, 0.35], [1, 0]);
      T.x = key(u, [0, 0], [0.3, -0.18], [0.5, 0.22], [1, 0]);
      break;
    }
    case "burst": {
      const up = key(u, [0, 0], [0.35, 1], [0.7, 1], [1, 0]);
      R.x = -2.9 * up;
      L.x = -2.9 * up;
      R.z = restR + 0.35 * up;
      L.z = restL - 0.35 * up;
      T.x = -0.15 * up;
      p.head.rotation.x = -0.3 * up;
      p.rig.position.y = key(u, [0, 0], [0.35, 0.2], [0.7, 0.24], [1, 0]);
      break;
    }
    case "shoot": {
      // side-on stance, bow arm out, draw hand pulls back then snaps forward
      const aim = key(u, [0, 0], [0.18, 1], [0.8, 1], [1, 0]);
      T.y = 0.75 * aim;
      L.y = R.y = -0.75 * aim; // cancel the body turn so the bow still points at the target
      p.head.rotation.y = -0.7 * aim;
      L.x = -1.57 * aim + (1 - aim) * readyL;
      L.z = restL + 0.2 * aim;
      R.x = -1.45 * aim;
      R.z = restR + key(u, [0, 0], [0.2, 0.2], [0.55, 1.15], [0.62, 0.1], [1, 0]);
      break;
    }
  }
}

/* --------------------------------------------------------------- name tags */

export type TagStyle = "self" | "player" | "npc" | "mob" | "boss" | "portal";

const TAG_COLORS: Record<TagStyle, { fill: string; stroke: string }> = {
  self: { fill: "#fff8e6", stroke: "#2b1a3c" },
  player: { fill: "#c9f2ff", stroke: "#162a44" },
  npc: { fill: "#ffe36b", stroke: "#3b2410" },
  mob: { fill: "#ffffff", stroke: "#3a1630" },
  boss: { fill: "#ffd0ff", stroke: "#2a0f3a" },
  portal: { fill: "#e6f8ff", stroke: "#123a5a" },
};

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Floating name label. Outlined text (no box) reads cleaner over a busy world.
 * Mob tags carry a small HP bar; call sprite.userData.setHp(0..1) to update.
 */
/** Name tags and labels live on their own layer, so photo mode can hide them all at once. */
export const TAG_LAYER = 1;

export function makeNameTag(
  name: string,
  opts: { style: TagStyle; title?: string; honor?: string; level?: number; hpBar?: boolean }
): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d")!;
  const colors = TAG_COLORS[opts.style];
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const draw = (hp: number) => {
    ctx.clearRect(0, 0, 512, 160);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    // guild above the name, achievement title below it
    let y = opts.title ? 62 : opts.honor ? 58 : 80;
    if (opts.title) {
      ctx.font = `800 30px "M PLUS Rounded 1c", Nunito, sans-serif`;
      ctx.lineWidth = 8;
      ctx.strokeStyle = colors.stroke;
      ctx.strokeText(`<${opts.title}>`, 256, 24);
      ctx.fillStyle = "#fff4c2";
      ctx.fillText(`<${opts.title}>`, 256, 24);
    }
    const label = opts.level != null ? `Lv.${opts.level} ${name}` : name;
    ctx.font = `800 ${opts.style === "boss" ? 46 : 40}px "M PLUS Rounded 1c", Nunito, sans-serif`;
    ctx.lineWidth = 10;
    ctx.strokeStyle = colors.stroke;
    ctx.strokeText(label, 256, y);
    ctx.fillStyle = colors.fill;
    ctx.fillText(label, 256, y);
    if (opts.honor) {
      const hy = y + 40;
      ctx.font = `800 28px "M PLUS Rounded 1c", Nunito, sans-serif`;
      const text = `✦ ${opts.honor} ✦`;
      ctx.lineWidth = 8;
      ctx.strokeStyle = "#3a1d5c";
      ctx.strokeText(text, 256, hy);
      const g = ctx.createLinearGradient(0, hy - 14, 0, hy + 14);
      g.addColorStop(0, "#fff2a8");
      g.addColorStop(1, "#ffb347");
      ctx.fillStyle = g;
      ctx.fillText(text, 256, hy);
    }
    if (opts.hpBar) {
      y += 42;
      const w = opts.style === "boss" ? 300 : 200;
      const x = 256 - w / 2;
      ctx.fillStyle = colors.stroke;
      roundRect(ctx, x - 5, y - 11, w + 10, 22, 11);
      ctx.fill();
      ctx.fillStyle = "#5a2034";
      roundRect(ctx, x, y - 6, w, 12, 6);
      ctx.fill();
      if (hp > 0) {
        const g = ctx.createLinearGradient(0, y - 6, 0, y + 6);
        g.addColorStop(0, "#ff9aa8");
        g.addColorStop(1, "#ff3d5e");
        ctx.fillStyle = g;
        roundRect(ctx, x, y - 6, Math.max(12, w * hp), 12, 6);
        ctx.fill();
      }
    }
    tex.needsUpdate = true;
  };
  draw(1);

  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false }));
  sprite.layers.set(TAG_LAYER);
  sprite.renderOrder = 10;
  const scale = opts.style === "boss" ? 3.4 : 2.6;
  sprite.scale.set(scale, scale * (160 / 512), 1);
  sprite.userData.setHp = (f: number) => draw(Math.max(0, Math.min(1, f)));
  return sprite;
}

/* -------------------------------------------------------------------- mobs */

/** A simple four-legged mount, facing +z, sized to carry a chibi rider. */
export function createMountMesh(color: number, accent: number, model?: "reindeer"): THREE.Group {
  if (model === "reindeer") return createReindeerMesh(color, accent);
  const root = new THREE.Group();
  const main = charMat(color, { spec: 0.3 });
  const light = charMat(accent, { spec: 0.3 });
  const dark = charMat(0x3a2a2a, { spec: 0.2 });
  const part = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, r = 0.08) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    root.add(m);
    return m;
  };
  part(0.56, 0.44, 1.0, main, 0, 0.5, 0, 0.16); // body
  part(0.4, 0.2, 0.7, light, 0, 0.32, 0.02, 0.08); // belly
  const head = part(0.46, 0.4, 0.44, main, 0, 0.74, 0.6, 0.14);
  part(0.22, 0.16, 0.24, light, 0, 0.66, 0.86, 0.06); // snout
  part(0.08, 0.07, 0.06, dark, 0, 0.7, 0.99, 0.02); // nose
  for (const sx of [-1, 1]) {
    const ear = part(0.14, 0.24, 0.1, main, sx * 0.15, 1.02, 0.56, 0.04);
    ear.rotation.z = -sx * 0.25;
    part(0.06, 0.06, 0.03, dark, sx * 0.12, 0.8, 0.83, 0.02); // eye
  }
  const legs: THREE.Mesh[] = [];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) legs.push(part(0.15, 0.34, 0.15, sz > 0 ? main : dark, sx * 0.19, 0.17, sz * 0.34, 0.05));
  const tail = part(0.2, 0.2, 0.5, main, 0, 0.66, -0.68, 0.09);
  tail.rotation.x = -0.6;
  const tip = part(0.18, 0.18, 0.22, light, 0, 0.84, -0.9, 0.08);
  tip.rotation.x = -0.6;
  root.userData.legs = legs;
  root.userData.tail = [tail, tip];
  root.userData.head = head;
  return root;
}

/** A red-nosed reindeer in a jingle harness. Same rig as the plain mount, so it trots with the same code. */
function createReindeerMesh(color: number, accent: number): THREE.Group {
  const root = new THREE.Group();
  const main = charMat(color, { spec: 0.25 });
  const light = charMat(accent, { spec: 0.25 });
  const dark = charMat(0x3a2a2a, { spec: 0.2 });
  const antler = charMat(0xe9d8b4, { spec: 0.3 });
  const red = charMat(0xd62f3a, { spec: 0.3 });
  const gold = charMat(GOLD, { spec: 0.9 });
  const part = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, r = 0.08, parent: THREE.Object3D = root) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2)), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  part(0.5, 0.42, 0.98, main, 0, 0.56, 0, 0.16); // body
  part(0.36, 0.18, 0.66, light, 0, 0.39, 0.02, 0.08); // belly
  part(0.3, 0.3, 0.3, light, 0, 0.6, 0.42, 0.12); // chest ruff
  const neck = part(0.24, 0.4, 0.24, main, 0, 0.84, 0.46, 0.1);
  neck.rotation.x = 0.35;
  // head and everything on it move together
  const head = new THREE.Group();
  head.position.set(0, 1.06, 0.6);
  root.add(head);
  part(0.34, 0.3, 0.36, main, 0, 0, 0, 0.12, head);
  part(0.22, 0.18, 0.26, light, 0, -0.05, 0.26, 0.07, head); // muzzle
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
  nose.position.set(0, -0.01, 0.41);
  head.add(nose);
  for (const sx of [-1, 1]) {
    part(0.05, 0.06, 0.03, dark, sx * 0.12, 0.05, 0.18, 0.02, head); // eye
    const ear = part(0.16, 0.08, 0.08, main, sx * 0.24, 0.1, -0.08, 0.03, head);
    ear.rotation.z = sx * 0.4;
    // antler: a beam with two tines
    const beam = part(0.05, 0.36, 0.05, antler, sx * 0.13, 0.32, -0.08, 0.02, head);
    beam.rotation.z = -sx * 0.35;
    const t1 = part(0.045, 0.2, 0.045, antler, sx * 0.24, 0.4, -0.02, 0.02, head);
    t1.rotation.z = -sx * 1.0;
    const t2 = part(0.045, 0.18, 0.045, antler, sx * 0.17, 0.5, -0.12, 0.02, head);
    t2.rotation.x = -0.6;
    t2.rotation.z = -sx * 0.2;
  }
  // harness: a red collar with bells, and a red saddle blanket trimmed in gold
  part(0.32, 0.08, 0.32, red, 0, 0.74, 0.44, 0.03).rotation.x = 0.35;
  for (const sx of [-1, 0, 1]) {
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), gold);
    bell.position.set(sx * 0.13, 0.66, 0.6 - Math.abs(sx) * 0.05);
    root.add(bell);
  }
  part(0.56, 0.06, 0.52, red, 0, 0.79, -0.04, 0.03);
  part(0.58, 0.03, 0.08, gold, 0, 0.79, 0.2, 0.01);
  part(0.58, 0.03, 0.08, gold, 0, 0.79, -0.28, 0.01);
  const legs: THREE.Mesh[] = [];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const leg = part(0.13, 0.42, 0.13, main, sx * 0.17, 0.17, sz * 0.34, 0.05);
      part(0.14, 0.1, 0.14, dark, 0, -0.17, 0, 0.03, leg); // hoof
      legs.push(leg);
    }
  const tail = part(0.14, 0.14, 0.16, light, 0, 0.72, -0.52, 0.06);
  root.userData.legs = legs;
  root.userData.tail = [tail];
  root.userData.head = head;
  root.userData.legY = 0.21;
  return root;
}

/** Trot cycle for a mount; `moving` 0..1. */
export function animateMount(root: THREE.Group, moving: number, t: number) {
  const legs = root.userData.legs as THREE.Mesh[];
  legs.forEach((leg, i) => {
    const phase = i === 0 || i === 3 ? 0 : Math.PI;
    leg.rotation.x = Math.sin(t * 13 + phase) * 0.7 * moving;
    leg.position.y = (root.userData.legY ?? 0.17) + Math.max(0, Math.sin(t * 13 + phase)) * 0.06 * moving;
  });
  for (const part of root.userData.tail as THREE.Mesh[]) part.rotation.y = Math.sin(t * (3 + moving * 6)) * 0.35;
  (root.userData.head as THREE.Mesh).rotation.x = Math.sin(t * 13) * 0.06 * moving;
}

export type MobFace = "default" | "jolly" | "icing" | "ember" | "eyes" | "glow" | "grump";

/** A mob's painted face, on a plane facing +Z. */
export function mobFace(style: MobFace, eye: string, size = 0.52) {
  const faceCanvas = document.createElement("canvas");
  faceCanvas.width = faceCanvas.height = 128;
  const ctx = faceCanvas.getContext("2d")!;
  ctx.lineCap = "round";
  if (style === "ember") {
    // glowing coals for eyes under a heavy scowl, and a crack of fire for a mouth
    for (const [x, s] of [
      [38, 1],
      [90, -1],
    ]) {
      const g = ctx.createRadialGradient(x, 62, 2, x, 62, 18);
      g.addColorStop(0, "#fff3b0");
      g.addColorStop(0.45, "#ffb03a");
      g.addColorStop(1, "rgba(255,80,20,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, 62, 18, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffe48a";
      ctx.beginPath();
      ctx.ellipse(x, 63, 8, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#120e14";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(x - 16 * s, 40);
      ctx.lineTo(x + 14 * s, 50);
      ctx.stroke();
    }
    ctx.strokeStyle = "#ff8a3c";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(44, 96);
    for (let i = 1; i <= 6; i++) ctx.lineTo(44 + i * 7, i % 2 ? 90 : 97);
    ctx.stroke();
  } else if (style === "icing") {
    // piped icing: round eyes, cross little brows, and a wobbly frown
    for (const [x, s] of [
      [40, 1],
      [88, -1],
    ]) {
      ctx.fillStyle = "#fffaf2";
      ctx.beginPath();
      ctx.arc(x, 62, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3a2218";
      ctx.beginPath();
      ctx.arc(x + 2 * s, 64, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fffaf2";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x - 14 * s, 38);
      ctx.lineTo(x + 10 * s, 46);
      ctx.stroke();
    }
    ctx.strokeStyle = "#fffaf2";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(46, 98);
    ctx.quadraticCurveTo(64, 84, 82, 98);
    ctx.stroke();
  } else if (style === "glow") {
    // two glowing slits under a heavy brow
    for (const x of [38, 90]) {
      const g = ctx.createRadialGradient(x, 62, 2, x, 62, 20);
      g.addColorStop(0, "#fffbe0");
      g.addColorStop(0.4, eye);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, 62, 20, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (const x of [38, 90]) {
      ctx.fillStyle = eye;
      ctx.beginPath();
      ctx.ellipse(x, 60, 11, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(x - 3, 54, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (style === "grump") {
      // brows knitted down toward the nose
      ctx.strokeStyle = eye;
      ctx.lineWidth = 8;
      for (const s of [1, -1]) {
        ctx.beginPath();
        ctx.moveTo(64 - 44 * s, 36);
        ctx.lineTo(64 - 14 * s, 46);
        ctx.stroke();
      }
    }
    ctx.fillStyle = style === "jolly" ? "rgba(255,190,200,0.8)" : "rgba(255,120,140,0.55)";
    ctx.beginPath();
    ctx.ellipse(20, 82, 10, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(108, 82, 10, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (style === "jolly") {
      // a big open grin
      ctx.fillStyle = "#33203a";
      ctx.beginPath();
      ctx.moveTo(48, 76);
      ctx.quadraticCurveTo(64, 104, 80, 76);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ff8aa0";
      ctx.beginPath();
      ctx.ellipse(64, 89, 7, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === "grump") {
      ctx.strokeStyle = eye;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(64, 96, 12, Math.PI + 0.5, -0.5);
      ctx.stroke();
    } else if (style !== "eyes") {
      ctx.strokeStyle = "#33203a";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(64, 78, 9, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(faceCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
}

/** A wavy line of piped icing from `a` to `b`, lying on a surface that faces +Z. */
function icingLine(a: THREE.Vector3, b: THREE.Vector3, waves: number, amp = 0.018) {
  const dir = b.clone().sub(a);
  const side = new THREE.Vector3(-dir.y, dir.x, 0).normalize();
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= waves * 6; i++) {
    const u = i / (waves * 6);
    pts.push(a.clone().addScaledVector(dir, u).addScaledVector(side, Math.sin(u * waves * Math.PI * 2) * amp));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), waves * 12, 0.014, 6, false);
}

/** The Gingerbrute: a stomping gingerbread man, centred on its middle, about one unit tall. */
function gingerbreadBody(): THREE.Group {
  const body = new THREE.Group();
  const dough = charMat(0xc47a3e, { spec: 0.15 });
  const icing = charMat(0xfffaf2, { spec: 0.3 });
  const c = body;
  // pillowy cookie: flat front to back
  add(c, baked(new THREE.SphereGeometry(0.24, 24, 16), { p: [0, 0.31, 0], s: [1, 0.95, 0.45] }), dough);
  add(c, baked(new RoundedBoxGeometry(0.46, 0.44, 0.2, 4, 0.09), { p: [0, -0.04, 0] }), dough);
  const limbs: [number, number, number, number, "arm" | "leg"][] = [
    // x, y, z-rotation, length: arms swinging out low like a brawler's, legs planted wide
    [-0.3, 0.06, -1.05, 0.2, "arm"],
    [0.3, 0.06, 1.05, 0.2, "arm"],
    [-0.14, -0.33, -0.2, 0.16, "leg"],
    [0.14, -0.33, 0.2, 0.16, "leg"],
  ];
  // icing zigzags across each wrist and ankle, piped on the front face
  const icingZ = 0.088;
  for (const [x, y, rz, len, kind] of limbs) {
    add(c, baked(new THREE.CapsuleGeometry(0.095, len, 6, 14), { p: [x, y, 0], r: [0, 0, rz], s: [1, 1, 0.9] }), dough);
    const axis = new THREE.Vector3(-Math.sin(rz), Math.cos(rz), 0);
    // point the axis toward the hand or foot
    if (kind === "arm" ? axis.x * x < 0 : axis.y > 0) axis.negate();
    const w = new THREE.Vector3(x, y, icingZ).addScaledVector(axis, len / 2 + 0.01);
    const across = new THREE.Vector3(-axis.y, axis.x, 0).multiplyScalar(0.085);
    add(c, icingLine(w.clone().sub(across), w.clone().add(across), 3), icing);
  }
  add(c, baked(new THREE.TorusGeometry(0.205, 0.013, 6, 40), { p: [0, 0.31, 0.06], s: [1, 0.95, 1] }), icing);
  [0xe0404a, 0x3fae6a, 0xe0404a].forEach((col, i) => {
    add(c, baked(new THREE.SphereGeometry(0.042, 12, 10), { p: [0, 0.1 - i * 0.12, 0.105], s: [1, 0.9, 0.7] }), charMat(col, { spec: 0.7 }));
  });
  const face = mobFace("icing", "", 0.36);
  face.position.set(0, 0.3, 0.11);
  c.add(face);
  return body;
}

/** A loop of gold tinsel, ragged with little foil spikes, for wrapping round a body. */
function tinselLoop(radius: number, tube: number, y: number, tilt: THREE.Euler, color: number) {
  const g = new THREE.Group();
  g.position.y = y;
  g.rotation.copy(tilt);
  add(g, baked(new THREE.TorusGeometry(radius, tube, 8, 48), { r: [Math.PI / 2, 0, 0] }), charMat(color, { spec: 0.9 }));
  const spikes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    const k = (i * 2654435761) % 1000 / 1000;
    const out = new THREE.Vector3(Math.cos(a), (k - 0.5) * 1.4, Math.sin(a)).normalize();
    const p = new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius).addScaledVector(out, tube * 0.9);
    const sp = new THREE.OctahedronGeometry(tube * 0.75, 0);
    sp.scale(0.45, 1.6, 0.45);
    sp.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), out));
    sp.translate(p.x, p.y, p.z);
    spikes.push(sp);
  }
  add(g, mergeGeometries(spikes)!, charMat(color, { spec: 1 }));
  return g;
}

/** A string of fairy lights that twinkle on their own. */
function fairyLights(radius: number, y: number, tilt: THREE.Euler) {
  const g = new THREE.Group();
  g.position.y = y;
  g.rotation.copy(tilt);
  add(g, baked(new THREE.TorusGeometry(radius, 0.008, 6, 48), { r: [Math.PI / 2, 0, 0] }), charMat(0x1f5a32));
  const colors = [0xff4a5a, 0xffd23f, 0x4ad0ff, 0x6dff8a];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.2;
    const mat = new THREE.MeshBasicMaterial({ color: colors[i % 4] });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), mat);
    bulb.scale.set(0.85, 1.2, 0.85);
    bulb.position.set(Math.cos(a) * radius, -0.025, Math.sin(a) * radius);
    const base = new THREE.Color(colors[i % 4]);
    const dim = base.clone().multiplyScalar(0.35);
    bulb.onBeforeRender = () => {
      const on = Math.sin(performance.now() / 260 + i * 2.1) > -0.2;
      mat.color.copy(on ? base : dim);
    };
    g.add(bulb);
  }
  return g;
}

/** The Christmas mobs' extras, added to the standard cube body. */
function dressYuleMob(type: string, body: THREE.Object3D) {
  if (type === "jolly_slime") {
    // a cap of snow dripping over the edges, and a tiny green hat with a white bobble
    const snow = charMat(0xf6fbff, { spec: 0.35 });
    add(body, new RoundedBoxGeometry(0.8, 0.11, 0.8, 3, 0.05).translate(0, 0.31, 0), snow);
    // x, z, length of each drip, round the four sides
    const drips: [number, number, number][] = [
      [-0.24, 0.39, 0.06],
      [0.06, 0.4, 0.1],
      [0.28, 0.39, 0.05],
      [0.39, -0.12, 0.08],
      [0.39, 0.2, 0.05],
      [-0.39, 0.0, 0.07],
      [-0.1, -0.39, 0.09],
    ];
    for (const [x, z, len] of drips) add(body, baked(new THREE.CapsuleGeometry(0.035, len, 4, 8), { p: [x, 0.27 - len / 2, z] }), snow);
    const hat = new THREE.Group();
    hat.position.set(0.12, 0.38, -0.04);
    hat.rotation.z = -0.35;
    hat.scale.setScalar(1.3);
    body.add(hat);
    add(hat, baked(new THREE.ConeGeometry(0.13, 0.3, 18), { p: [0, 0.15, 0] }), charMat(HOLLY, { spec: 0.15 }));
    add(hat, baked(new THREE.TorusGeometry(0.125, 0.035, 8, 20), { p: [0, 0.01, 0], r: [Math.PI / 2, 0, 0] }), snow);
    add(hat, baked(new THREE.SphereGeometry(0.05, 12, 10), { p: [0, 0.31, 0] }), snow);
  } else if (type === "tinsel_mite") {
    // a prism mite done up for the season: gold tinsel round its shell, red round the hem, lights below
    const belt = new THREE.Group();
    belt.position.z = -0.08;
    belt.scale.set(1, 1, 1.15);
    body.add(belt);
    belt.add(tinselLoop(0.3, 0.035, 0.08, new THREE.Euler(0, 0, 0.12), 0xffcf4d));
    belt.add(fairyLights(0.31, 0.0, new THREE.Euler(0, 0, -0.06)));
  } else if (type === "coalheart") {
    // soot-black and lumpy, with embers glowing in the cracks, fists like coal scuttles,
    // and a sack of stolen presents slung over its shoulder
    const soot = charMat(0x1f1a22, { spec: 0.25 });
    const lumps: [number, number, number, number][] = [
      [0.3, 0.3, 0.2, 0.12],
      [-0.33, 0.25, 0.1, 0.1],
      [0.36, -0.15, -0.2, 0.11],
      [-0.2, 0.33, -0.25, 0.1],
    ];
    for (const [x, y, z, r] of lumps) add(body, baked(new THREE.DodecahedronGeometry(r, 0), { p: [x, y, z] }), soot);
    const ember = new THREE.MeshBasicMaterial({ color: 0xff7a2a });
    const cracks: [number, number, number, number, number][] = [
      [-0.2, -0.16, 0.38, 0.5, 0.16],
      [0.22, 0.2, 0.38, -0.7, 0.12],
      [0.25, -0.2, 0.38, 0.3, 0.1],
      [0.38, 0.05, 0.1, 1.1, 0.18],
      [-0.38, -0.1, -0.05, -0.9, 0.15],
    ];
    for (const [x, y, z, rot, len] of cracks) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.018, 0.018), ember);
      m.position.set(x, y, z);
      if (Math.abs(x) > 0.37) m.rotation.set(rot, Math.PI / 2, 0);
      else m.rotation.z = rot;
      body.add(m);
    }
    // one arm hangs at its side, the other is raised over the shoulder holding the sack
    const fist = charMat(0x2c2530, { spec: 0.3 });
    add(body, baked(new THREE.CapsuleGeometry(0.1, 0.14, 6, 12), { p: [-0.44, -0.08, 0.04], r: [0, 0, -0.25] }), soot);
    add(body, baked(new THREE.SphereGeometry(0.12, 14, 10), { p: [-0.48, -0.24, 0.06] }), fist);
    add(body, baked(new THREE.CapsuleGeometry(0.1, 0.14, 6, 12), { p: [0.42, 0.24, -0.1], r: [-0.7, 0, -0.35] }), soot);
    add(body, baked(new THREE.SphereGeometry(0.12, 14, 10), { p: [0.36, 0.4, -0.28] }), fist);
    const sack = new THREE.Group();
    sack.position.set(0.18, 0.28, -0.46);
    sack.rotation.z = -0.35;
    body.add(sack);
    add(sack, baked(new THREE.SphereGeometry(0.3, 20, 16), { s: [1, 1.05, 0.85] }), charMat(0xb3895a, { spec: 0.05 }));
    add(sack, baked(new THREE.TorusGeometry(0.11, 0.035, 8, 18), { p: [0, 0.27, 0], r: [Math.PI / 2, 0, 0] }), charMat(0x7a5634));
    const gifts: [number, number, number, number, number][] = [
      [-0.08, 0.36, 0.02, 0xe0404a, 0.3],
      [0.09, 0.38, -0.03, 0x3fae6a, -0.4],
      [0.0, 0.44, 0.05, 0xffcf4d, 0.1],
    ];
    for (const [x, y, z, col, rot] of gifts) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.set(0.2, rot, rot * 0.5);
      sack.add(g);
      add(g, new RoundedBoxGeometry(0.13, 0.13, 0.13, 2, 0.02), charMat(col, { spec: 0.3 }));
      const ribbon = charMat(col === 0xffcf4d ? 0xe0404a : 0xffcf4d, { spec: 0.6 });
      add(g, new THREE.BoxGeometry(0.135, 0.135, 0.03), ribbon);
      add(g, new THREE.BoxGeometry(0.03, 0.135, 0.135), ribbon);
    }
  }
}

export function createMobMesh(type: string, isBoss: boolean, isElite: boolean): THREE.Group {
  const root = new THREE.Group();
  // the size comes from shared: the server's collision follows the model
  const scale = mobScale(type, isBoss, isElite);
  const model = buildMobModel(type);
  let body: THREE.Object3D;
  let half: number;
  let top: number;
  if (model) {
    body = model.body;
    dressYuleMob(type, body);
    // stand it on the ground: the model is built round its own middle, so measure its feet
    const box = new THREE.Box3().setFromObject(body);
    half = -box.min.y + (model.hover ?? 0);
    top = box.max.y;
    root.userData.rig = model.rig;
    root.userData.tagY = (half + top) * scale + (isBoss ? 0.95 : 0.55);
  } else {
    // the slimes, and the Christmas mobs built on them, are the classic cube
    let color = 0x7fe0a4;
    let eye = "#33203a";
    const looks: Record<string, number> = { jolly_slime: 0xe2343f, gingerbrute: 0xc47a3e, coalheart: 0x2a2430 };
    if (looks[type] !== undefined) color = looks[type];
    if (isBoss) {
      color = 0x9d6dff;
      eye = "#ffd56a";
    }
    // the Gingerbrute is a cookie, not a cube: it stands a unit tall and stomps on its own legs
    const ginger = type === "gingerbrute";
    body = ginger ? gingerbreadBody() : new THREE.Mesh(new RoundedBoxGeometry(0.74, 0.66, 0.74, 5, 0.16), charMat(color, { spec: type === "coalheart" ? 0.15 : 0.35 }));
    half = ginger ? 0.49 : 0.33;
    top = half;
    // where the name tag floats, for models that are not the usual cube
    if (ginger) root.userData.tagY = 1.55;
    if (type === "coalheart") root.userData.tagY = 1.9 * (isElite ? 1.25 : 1);
    dressYuleMob(type, body);
    if (!ginger) {
      const face = mobFace(type === "coalheart" ? "ember" : type === "jolly_slime" ? "jolly" : "default", eye);
      face.position.set(0, 0.02, 0.375);
      body.add(face);
    }
  }
  body.castShadow = true;
  body.position.y = half * scale;
  body.scale.setScalar(scale);
  root.add(body);
  root.userData.body = body;
  root.userData.bodyY = half * scale;
  root.userData.bodyScale = scale;

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42 * scale, 20),
    new THREE.MeshBasicMaterial({ color: 0x1a1428, transparent: true, opacity: 0.3, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  if (isBoss && type !== "glass_seraph") {
    // a crown on the head, or on top of the body for the ones without one
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.26, 5), charMat(0xffe08a, { spec: 0.5 }));
    const head = model?.rig.head;
    crown.position.y = head ? 0.27 : top + 0.12;
    (head ?? body).add(crown);
  }
  return root;
}

/**
 * Wash a mob's body toward a colour (alpha 0 clears it). Body materials are shared between every
 * mob of a colour, so the first flash gives this mob its own copies; the shader program is shared still.
 */
export function setMobFlash(root: THREE.Object3D, r: number, g: number, b: number, a: number) {
  let mats = root.userData.flashMats as THREE.ShaderMaterial[] | undefined;
  if (!mats) {
    if (a <= 0) return;
    const list: THREE.ShaderMaterial[] = [];
    mats = list;
    const own = new Map<THREE.Material, THREE.ShaderMaterial>();
    (root.userData.body as THREE.Object3D | undefined)?.traverse((o) => {
      const mesh = o as THREE.Mesh;
      const m = mesh.material as THREE.ShaderMaterial | undefined;
      if (!mesh.isMesh || !m || !(m as THREE.ShaderMaterial).isShaderMaterial || !m.uniforms?.uColor) return;
      let mine = own.get(m);
      if (!mine) {
        mine = m.clone();
        // shared values stay shared: the light direction is one object every material points at
        mine.uniforms.uLight = m.uniforms.uLight;
        mine.uniforms.uFlash = { value: new THREE.Vector4() };
        own.set(m, mine);
        list.push(mine);
      }
      mesh.material = mine;
    });
    root.userData.flashMats = mats;
  }
  for (const m of mats) (m.uniforms.uFlash.value as THREE.Vector4).set(r, g, b, a);
}

/** Free the materials setMobFlash made for this mob. */
export function disposeMobFlash(root: THREE.Object3D) {
  for (const m of (root.userData.flashMats as THREE.ShaderMaterial[] | undefined) ?? []) m.dispose();
  root.userData.flashMats = undefined;
}
