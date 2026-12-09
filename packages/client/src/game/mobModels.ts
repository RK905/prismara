import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { add, baked, charMat, mobFace, type MobFace } from "./characters";

/**
 * One model per monster family, built in "slime units": a plain cube slime is 0.74 wide and
 * 0.66 tall, and every model keeps roughly that footprint, because the server's collision
 * radius is the slime's scaled by `mobScale`. Models face +Z. The body is centred on its own
 * origin; `createMobMesh` measures it and stands it on the ground.
 *
 * Moving parts sit on pivot groups listed in the rig, which `animateMobRig` swings each frame.
 */

export type Gait = "hop" | "walk" | "scuttle" | "float";

export interface MobRig {
  gait: Gait;
  /** Legs swing about their pivot. Each carries userData.phase (radians) and userData.axis ("x" forward-back, "y" for bug legs). */
  legs: THREE.Object3D[];
  /** Arms swing against the legs when walking and come down hard on an attack. */
  arms: THREE.Object3D[];
  /** Wings flap about z; userData.side is -1 (left) or 1 (right). */
  wings: THREE.Object3D[];
  /** Tails and antennae sway. */
  sway: THREE.Object3D[];
  /** Orbiting sparks and shards turn about y at userData.speed. */
  spin: THREE.Object3D[];
  /** Flames flicker in height. */
  flicker: THREE.Object3D[];
  /** Snaps forward on a bite. */
  head?: THREE.Object3D;
}

export interface MobModel {
  body: THREE.Group;
  rig: MobRig;
  /** Extra height the body floats above the ground, in slime units. */
  hover?: number;
}

const rig = (gait: Gait): MobRig => ({ gait, legs: [], arms: [], wings: [], sway: [], spin: [], flicker: [] });

/** A pivot group under `parent`, for a part that moves. */
function pivot(parent: THREE.Object3D, p: [number, number, number], data: Record<string, unknown> = {}) {
  const g = new THREE.Group();
  g.position.set(...p);
  Object.assign(g.userData, data);
  parent.add(g);
  return g;
}

/** A painted face on a plane facing +Z. */
function face(parent: THREE.Object3D, style: MobFace, eye: string, size: number, p: [number, number, number]) {
  const f = mobFace(style, eye, size);
  f.position.set(...p);
  parent.add(f);
  return f;
}

const glow = (color: number, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });

/* ------------------------------------------------------------------ sprout */

/** Meadow Sprout: a round green bulb on two root feet, two leaves and a bud on top. */
function sprout(): MobModel {
  const body = new THREE.Group();
  const r = rig("walk");
  const skin = charMat(0x62cf85, { spec: 0.25 });
  const leaf = charMat(0x3faa5e, { spec: 0.2 });
  const root = charMat(0x8a6a44, { spec: 0.1 });
  add(body, baked(new THREE.SphereGeometry(0.32, 28, 20), { s: [1, 0.92, 0.95] }), skin);
  add(body, baked(new THREE.SphereGeometry(0.2, 20, 14), { p: [0, -0.1, 0.17], s: [1, 0.8, 0.5] }), charMat(0xb8efc4, { spec: 0.2 }));
  face(body, "default", "#24351f", 0.4, [0, 0.02, 0.305]);
  // stem, two leaves and a pink bud
  add(body, baked(new THREE.CylinderGeometry(0.025, 0.035, 0.16, 8), { p: [0, 0.34, 0] }), leaf);
  for (const s of [-1, 1]) {
    const l = pivot(body, [0, 0.38, 0], { side: s });
    add(l, baked(new THREE.SphereGeometry(0.15, 16, 10), { p: [s * 0.14, 0.04, 0], r: [0, 0, s * 0.5], s: [1, 0.22, 0.55] }), leaf);
    r.wings.push(l);
  }
  add(body, baked(new THREE.SphereGeometry(0.07, 14, 10), { p: [0, 0.45, 0], s: [1, 1.25, 1] }), charMat(0xff8fb8, { spec: 0.4 }));
  for (const s of [-1, 1]) {
    const leg = pivot(body, [s * 0.13, -0.22, 0], { phase: s > 0 ? 0 : Math.PI, axis: "x" });
    add(leg, baked(new THREE.CapsuleGeometry(0.065, 0.06, 6, 10), { p: [0, -0.08, 0] }), root);
    add(leg, baked(new THREE.SphereGeometry(0.08, 12, 8), { p: [0, -0.15, 0.03], s: [1, 0.55, 1.3] }), root);
    r.legs.push(leg);
  }
  return { body, rig: r };
}

/* -------------------------------------------------------------------- mite */

/** Prism Mite: a round crystal-backed beetle on six thin legs, with feelers. */
function mite(color: number): MobModel {
  const body = new THREE.Group();
  const r = rig("scuttle");
  const shell = charMat(color, { spec: 0.6 });
  const dark = charMat(new THREE.Color(color).multiplyScalar(0.55).getHex(), { spec: 0.3 });
  add(body, baked(new THREE.SphereGeometry(0.3, 28, 20), { p: [0, 0, -0.08], s: [1, 0.72, 1.15] }), shell);
  const head = pivot(body, [0, 0.0, 0.24]);
  r.head = head;
  add(head, baked(new THREE.SphereGeometry(0.19, 22, 16), { p: [0, 0.02, 0.04] }), shell);
  face(head, "default", "#1d2448", 0.3, [0, 0.03, 0.225]);
  for (const s of [-1, 1]) {
    const a = pivot(head, [s * 0.08, 0.17, 0.06], { phase: s });
    add(a, baked(new THREE.CylinderGeometry(0.012, 0.016, 0.2, 6), { p: [s * 0.03, 0.09, 0.02], r: [0.35, 0, -s * 0.35] }), dark);
    add(a, baked(new THREE.SphereGeometry(0.035, 10, 8), { p: [s * 0.065, 0.19, 0.06] }), charMat(0xe9e0ff, { spec: 0.9 }));
    r.sway.push(a);
  }
  // crystals growing out of its back
  const crystal = charMat(0xd9ccff, { spec: 1 });
  for (const [x, z, h, tilt] of [
    [0, -0.08, 0.2, 0],
    [-0.13, -0.16, 0.13, -0.4],
    [0.13, -0.16, 0.13, 0.4],
    [0, -0.28, 0.11, 0],
  ] as const)
    add(body, baked(new THREE.OctahedronGeometry(0.1, 0), { p: [x, 0.2 + h * 0.4, z], r: [z < -0.2 ? -0.4 : 0, 0, tilt], s: [0.7, h * 10, 0.7] }), crystal);
  for (const z of [0.12, -0.04, -0.2]) {
    for (const s of [-1, 1]) {
      const leg = pivot(body, [s * 0.22, -0.06, z], { phase: (s > 0 ? 0 : Math.PI) + z * 8, axis: "y" });
      add(leg, baked(new THREE.CapsuleGeometry(0.03, 0.18, 4, 8), { p: [s * 0.1, -0.06, 0], r: [0, 0, s * 1.0] }), dark);
      add(leg, baked(new THREE.CapsuleGeometry(0.028, 0.08, 4, 8), { p: [s * 0.2, -0.15, 0], r: [0, 0, s * 0.25] }), dark);
      r.legs.push(leg);
    }
  }
  return { body, rig: r };
}

/* ------------------------------------------------------------------ crawler */

/** Ash Crawler: a low, plated centipede with embers glowing between its segments, and mandibles. */
function crawler(): MobModel {
  const body = new THREE.Group();
  const r = rig("scuttle");
  const plate = charMat(0x8a7f84, { spec: 0.3 });
  const under = charMat(0x5a5156, { spec: 0.15 });
  const ember = glow(0xff7a2a);
  const segs: [number, number][] = [
    [0.16, 0.44],
    [-0.08, 0.5],
    [-0.3, 0.42],
    [-0.47, 0.3],
  ];
  segs.forEach(([z, w], i) => {
    add(body, new RoundedBoxGeometry(w, 0.26 - i * 0.02, 0.26, 4, 0.1).translate(0, 0, z), plate);
    add(body, new RoundedBoxGeometry(w * 0.7, 0.05, 0.2, 2, 0.02).translate(0, 0.14 - i * 0.01, z), under);
    if (i > 0) add(body, new THREE.BoxGeometry(w * 0.8, 0.2, 0.03).translate(0, 0, z + 0.13), ember);
    for (const s of [-1, 1]) {
      if (i === 3) continue;
      const leg = pivot(body, [s * w * 0.45, -0.06, z], { phase: i * 1.3 + (s > 0 ? 0 : Math.PI), axis: "y" });
      add(leg, baked(new THREE.CapsuleGeometry(0.035, 0.14, 4, 8), { p: [s * 0.08, -0.05, 0], r: [0, 0, s * 1.1] }), under);
      add(leg, baked(new THREE.ConeGeometry(0.035, 0.12, 6), { p: [s * 0.15, -0.12, 0], r: [Math.PI, 0, -s * 0.3] }), under);
      r.legs.push(leg);
    }
  });
  const head = pivot(body, [0, 0.03, 0.32]);
  r.head = head;
  add(head, baked(new THREE.SphereGeometry(0.2, 20, 14), { s: [1.1, 0.8, 0.85] }), plate);
  face(head, "ember", "", 0.3, [0, 0.02, 0.17]);
  for (const s of [-1, 1])
    add(head, baked(new THREE.ConeGeometry(0.04, 0.2, 8), { p: [s * 0.1, -0.08, 0.2], r: [Math.PI / 2, 0, s * 0.5] }), charMat(0x3a3236, { spec: 0.5 }));
  const tail = pivot(body, [0, 0.02, -0.58]);
  add(tail, baked(new THREE.ConeGeometry(0.08, 0.2, 8), { p: [0, 0.04, -0.06], r: [-Math.PI / 2 - 0.5, 0, 0] }), plate);
  r.sway.push(tail);
  return { body, rig: r };
}

/* -------------------------------------------------------------------- wisp */

/** Ember Wisp: a floating ball of fire with a face, licking flames on top and sparks circling it. */
function wisp(): MobModel {
  const body = new THREE.Group();
  const r = rig("float");
  add(body, new THREE.SphereGeometry(0.27, 28, 20), charMat(0xff9a3d, { spec: 0.4 }));
  add(body, new THREE.SphereGeometry(0.3, 24, 16), glow(0xff6a1f, 0.16));
  face(body, "default", "#5a1a08", 0.36, [0, -0.02, 0.27]);
  const flames: [number, number, number, number, number][] = [
    [0, 0.18, -0.02, 0.22, 0.56],
    [-0.15, 0.13, -0.04, 0.12, 0.32],
    [0.15, 0.13, -0.04, 0.12, 0.32],
    [0, 0.14, -0.17, 0.14, 0.38],
    [-0.08, 0.12, 0.1, 0.08, 0.2],
    [0.09, 0.12, 0.1, 0.08, 0.2],
  ];
  flames.forEach(([x, y, z, rad, h], i) => {
    const f = pivot(body, [x, y, z], { phase: i * 1.7 });
    add(f, baked(new THREE.ConeGeometry(rad, h, 16), { p: [0, h / 2 - 0.02, 0] }), glow(i === 0 ? 0xffc04a : 0xff7a2a, 0.92));
    add(f, baked(new THREE.ConeGeometry(rad * 0.55, h * 0.65, 12), { p: [0, h * 0.32, 0] }), glow(0xfff0a0));
    r.flicker.push(f);
  });
  const orbit = pivot(body, [0, -0.05, 0], { speed: 1.8 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    add(orbit, new THREE.OctahedronGeometry(0.045, 0), glow(0xffd56a), [Math.cos(a) * 0.45, Math.sin(a * 2) * 0.1, Math.sin(a) * 0.45]);
  }
  r.spin.push(orbit);
  return { body, rig: r, hover: 0.35 };
}

/* -------------------------------------------------------------------- hare */

/** Frost Hare: a round white rabbit with long frost-tipped ears, a puff of a tail and big feet. */
function hare(): MobModel {
  const body = new THREE.Group();
  const r = rig("hop");
  const fur = charMat(0xf4f8ff, { spec: 0.15 });
  const frost = charMat(0xa9dcff, { spec: 0.5 });
  add(body, baked(new THREE.SphereGeometry(0.3, 28, 20), { p: [0, -0.04, -0.06], s: [1, 0.92, 1.1] }), fur);
  const head = pivot(body, [0, 0.2, 0.18]);
  r.head = head;
  add(head, baked(new THREE.SphereGeometry(0.22, 26, 18), { s: [1.05, 0.95, 0.95] }), fur);
  face(head, "default", "#2a3a5a", 0.32, [0, -0.01, 0.205]);
  add(head, baked(new THREE.SphereGeometry(0.035, 10, 8), { p: [0, -0.06, 0.21] }), charMat(0xff9ab4, { spec: 0.4 }));
  for (const s of [-1, 1]) {
    const ear = pivot(head, [s * 0.09, 0.17, -0.02], { phase: s });
    add(ear, baked(new THREE.CapsuleGeometry(0.06, 0.26, 6, 12), { p: [s * 0.02, 0.17, -0.02], r: [-0.2, 0, -s * 0.18], s: [1, 1, 0.55] }), fur);
    add(ear, baked(new THREE.CapsuleGeometry(0.032, 0.2, 6, 10), { p: [s * 0.02, 0.17, 0.01], r: [-0.2, 0, -s * 0.18], s: [1, 1, 0.4] }), charMat(0xffc8d8, { spec: 0.1 }));
    add(ear, baked(new THREE.SphereGeometry(0.06, 12, 10), { p: [s * 0.07, 0.34, -0.06], s: [1, 1, 0.55] }), frost);
    r.sway.push(ear);
  }
  add(body, new THREE.SphereGeometry(0.1, 14, 10).translate(0, 0.02, -0.4), charMat(0xffffff, { spec: 0.1 }));
  for (const s of [-1, 1]) {
    add(body, baked(new THREE.CapsuleGeometry(0.07, 0.16, 6, 10), { p: [s * 0.17, -0.3, 0], r: [Math.PI / 2, 0, 0] }), fur);
    add(body, baked(new THREE.SphereGeometry(0.06, 12, 8), { p: [s * 0.09, -0.27, 0.24] }), fur);
  }
  return { body, rig: r };
}

/* ---------------------------------------------------------------- shardling */

/** Ice Shardling: a faceted ice crystal with a face, a point beneath it and shards circling. */
function shardling(): MobModel {
  const body = new THREE.Group();
  const r = rig("float");
  const ice = charMat(0x9fdcff, { spec: 1 });
  const pale = charMat(0xe4f6ff, { spec: 1 });
  add(body, baked(new THREE.IcosahedronGeometry(0.3, 0), { s: [1, 1.1, 0.9] }), ice);
  add(body, baked(new THREE.ConeGeometry(0.16, 0.34, 6), { p: [0, -0.38, 0], r: [Math.PI, 0, 0] }), ice);
  add(body, baked(new THREE.ConeGeometry(0.12, 0.3, 6), { p: [0, 0.38, -0.02] }), pale);
  for (const s of [-1, 1]) add(body, baked(new THREE.ConeGeometry(0.07, 0.22, 5), { p: [s * 0.22, 0.27, -0.04], r: [0, 0, -s * 0.6] }), pale);
  face(body, "default", "#1e3c6a", 0.34, [0, 0.0, 0.26]);
  const orbit = pivot(body, [0, 0, 0], { speed: 1.2 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    add(orbit, baked(new THREE.OctahedronGeometry(0.07, 0), { p: [Math.cos(a) * 0.48, (i % 2) * 0.12 - 0.04, Math.sin(a) * 0.48], s: [0.6, 1.5, 0.6] }), pale);
  }
  r.spin.push(orbit);
  return { body, rig: r, hover: 0.25 };
}

/* --------------------------------------------------------------- quadrupeds */

/** Snow Stalker: a frost wolf with a mane of ice spikes and a bushy tail. */
function stalker(): MobModel {
  const body = new THREE.Group();
  const r = rig("walk");
  const fur = charMat(0xdbe6f6, { spec: 0.15 });
  const shade = charMat(0x8fa2c4, { spec: 0.15 });
  const ice = charMat(0xa9dcff, { spec: 0.9 });
  add(body, baked(new THREE.CapsuleGeometry(0.2, 0.34, 8, 16), { p: [0, 0.02, -0.04], r: [Math.PI / 2, 0, 0] }), fur);
  add(body, baked(new THREE.CapsuleGeometry(0.12, 0.3, 6, 12), { p: [0, 0.18, -0.06], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.6] }), shade);
  add(body, baked(new THREE.SphereGeometry(0.21, 18, 14), { p: [0, 0.08, 0.22] }), fur);
  for (const [x, y, z, rz] of [
    [0, 0.3, 0.18, 0],
    [-0.13, 0.25, 0.16, 0.6],
    [0.13, 0.25, 0.16, -0.6],
    [0, 0.27, 0.02, 0],
  ] as const)
    add(body, baked(new THREE.ConeGeometry(0.05, 0.18, 5), { p: [x, y, z], r: [-0.5, 0, rz] }), ice);
  const head = pivot(body, [0, 0.2, 0.36]);
  r.head = head;
  add(head, new RoundedBoxGeometry(0.3, 0.26, 0.26, 4, 0.1), fur);
  add(head, new RoundedBoxGeometry(0.16, 0.12, 0.16, 3, 0.05).translate(0, -0.06, 0.17), fur);
  add(head, new THREE.SphereGeometry(0.035, 10, 8).translate(0, -0.03, 0.26), charMat(0x23202c, { spec: 0.6 }));
  face(head, "eyes", "#1e3c6a", 0.26, [0, 0.03, 0.135]);
  for (const s of [-1, 1]) add(head, baked(new THREE.ConeGeometry(0.06, 0.14, 4), { p: [s * 0.09, 0.18, -0.03], r: [0, Math.PI / 4, s * -0.2] }), shade);
  for (const [x, z, ph] of [
    [-0.12, 0.2, 0],
    [0.12, 0.2, Math.PI],
    [-0.12, -0.24, Math.PI],
    [0.12, -0.24, 0],
  ] as const) {
    const leg = pivot(body, [x, -0.08, z], { phase: ph, axis: "x" });
    add(leg, baked(new THREE.CapsuleGeometry(0.06, 0.16, 6, 10), { p: [0, -0.1, 0] }), fur);
    add(leg, baked(new THREE.SphereGeometry(0.065, 10, 8), { p: [0, -0.19, 0.02], s: [1, 0.6, 1.2] }), shade);
    r.legs.push(leg);
  }
  const tail = pivot(body, [0, 0.1, -0.3]);
  add(tail, baked(new THREE.CapsuleGeometry(0.08, 0.2, 6, 10), { p: [0, 0.08, -0.12], r: [-0.9, 0, 0] }), fur);
  add(tail, baked(new THREE.SphereGeometry(0.07, 10, 8), { p: [0, 0.17, -0.22] }), ice);
  r.sway.push(tail);
  return { body, rig: r };
}

/** Cinder Drake: a squat little dragon with horns, bat wings, a belly plate and a spiked tail. */
function drake(): MobModel {
  const body = new THREE.Group();
  const r = rig("walk");
  const scale = charMat(0xe8502a, { spec: 0.35 });
  const belly = charMat(0xffc27a, { spec: 0.2 });
  const horn = charMat(0x3a2a2a, { spec: 0.5 });
  const membrane = new THREE.MeshBasicMaterial({ color: 0x9c2f1c, side: THREE.DoubleSide });
  add(body, baked(new THREE.SphereGeometry(0.28, 26, 18), { p: [0, 0, -0.04], s: [1, 0.88, 1.25] }), scale);
  add(body, baked(new THREE.SphereGeometry(0.2, 18, 14), { p: [0, -0.07, 0.12], s: [1, 0.85, 0.9] }), belly);
  add(body, baked(new THREE.CapsuleGeometry(0.12, 0.14, 6, 10), { p: [0, 0.18, 0.22], r: [0.7, 0, 0] }), scale);
  const head = pivot(body, [0, 0.33, 0.34]);
  r.head = head;
  add(head, new RoundedBoxGeometry(0.3, 0.24, 0.28, 4, 0.1), scale);
  add(head, new RoundedBoxGeometry(0.2, 0.12, 0.16, 3, 0.05).translate(0, -0.05, 0.18), scale);
  for (const s of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.02, 8, 6).translate(s * 0.05, -0.02, 0.26), horn);
    add(head, baked(new THREE.ConeGeometry(0.045, 0.2, 8), { p: [s * 0.1, 0.16, -0.08], r: [-0.8, 0, -s * 0.3] }), horn);
  }
  face(head, "eyes", "#2a0f08", 0.26, [0, 0.04, 0.142]);
  // spines down the back
  for (let i = 0; i < 4; i++) add(body, baked(new THREE.ConeGeometry(0.04, 0.1, 5), { p: [0, 0.24 - i * 0.02, 0.06 - i * 0.12], r: [-0.4, 0, 0] }), horn);
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.lineTo(0.18, 0.3);
  wingShape.lineTo(0.42, 0.22);
  wingShape.quadraticCurveTo(0.34, 0.12, 0.38, 0.02);
  wingShape.quadraticCurveTo(0.26, 0.02, 0.24, -0.06);
  wingShape.quadraticCurveTo(0.14, 0.0, 0, 0);
  for (const s of [-1, 1]) {
    const w = pivot(body, [s * 0.16, 0.18, -0.04], { side: s });
    const g = new THREE.ShapeGeometry(wingShape);
    g.rotateX(-Math.PI / 2);
    g.rotateZ(0.5);
    if (s < 0) g.scale(-1, 1, 1);
    add(w, g, membrane);
    add(w, baked(new THREE.CapsuleGeometry(0.022, 0.3, 4, 8), { p: [s * 0.15, 0.1, 0.05], r: [0, -s * 0.4, -s * 1.0] }), horn);
    r.wings.push(w);
  }
  for (const [x, z, ph] of [
    [-0.14, 0.14, 0],
    [0.14, 0.14, Math.PI],
    [-0.15, -0.2, Math.PI],
    [0.15, -0.2, 0],
  ] as const) {
    const leg = pivot(body, [x, -0.14, z], { phase: ph, axis: "x" });
    add(leg, baked(new THREE.CapsuleGeometry(0.07, 0.08, 6, 10), { p: [0, -0.08, 0] }), scale);
    add(leg, baked(new THREE.SphereGeometry(0.07, 10, 8), { p: [0, -0.15, 0.03], s: [1, 0.55, 1.3] }), horn);
    r.legs.push(leg);
  }
  const tail = pivot(body, [0, 0.0, -0.36]);
  add(tail, baked(new THREE.ConeGeometry(0.11, 0.42, 10), { p: [0, -0.02, -0.18], r: [-Math.PI / 2 - 0.15, 0, 0] }), scale);
  add(tail, baked(new THREE.OctahedronGeometry(0.06, 0), { p: [0, -0.06, -0.4], s: [0.4, 1, 1.4] }), horn);
  r.sway.push(tail);
  return { body, rig: r };
}

/* ------------------------------------------------------------------- golems */

interface GolemLook {
  stone: number;
  dark: number;
  /** Glowing cracks and core; omit for none. */
  glow?: number;
  face: MobFace;
  eye: string;
  /** Crystals on the shoulders and back. */
  crystal?: number;
  horns?: number;
  tusks?: boolean;
  /** A crystal for a head instead of a block. */
  crystalHead?: boolean;
  /** Furry and soft rather than rock: rounded edges, a belly patch. */
  fur?: number;
}

/** A big two-legged bruiser: a broad torso, a head sunk between its shoulders, heavy fists. */
function golem(look: GolemLook): MobModel {
  const body = new THREE.Group();
  const r = rig("walk");
  const stone = charMat(look.stone, { spec: look.fur ? 0.15 : 0.3 });
  const dark = charMat(look.dark, { spec: 0.25 });
  add(body, new RoundedBoxGeometry(0.72, 0.56, 0.5, 4, look.fur ? 0.2 : 0.1).translate(0, 0.04, 0), stone);
  if (look.fur) add(body, baked(new THREE.SphereGeometry(0.24, 18, 14), { p: [0, -0.02, 0.17], s: [1, 0.9, 0.45] }), charMat(look.fur, { spec: 0.1 }));
  add(body, new RoundedBoxGeometry(0.62, 0.08, 0.44, 2, 0.03).translate(0, -0.2, 0.02), dark); // belt or ledge
  if (!look.fur) for (const s of [-1, 1]) add(body, baked(new THREE.DodecahedronGeometry(0.17, 0), { p: [s * 0.32, 0.3, -0.02] }), stone);
  const head = pivot(body, [0, 0.36, 0.08]);
  r.head = head;
  if (look.crystalHead) {
    head.position.y += 0.08;
    add(head, baked(new THREE.OctahedronGeometry(0.24, 0), { s: [1, 1.3, 0.9] }), charMat(0xa77cff, { spec: 1 }));
    add(head, baked(new THREE.SphereGeometry(0.055, 12, 10), { p: [0, 0.02, 0.15], s: [1.6, 0.8, 0.6] }), glow(look.glow ?? 0xffe08a));
  } else {
    add(head, new RoundedBoxGeometry(0.36, 0.3, 0.3, 4, look.fur ? 0.12 : 0.08), stone);
    face(head, look.face, look.eye, 0.32, [0, 0.0, 0.155]);
  }
  if (look.horns !== undefined)
    for (const s of [-1, 1]) add(head, baked(new THREE.ConeGeometry(0.05, 0.22, 8), { p: [s * 0.17, 0.18, -0.02], r: [0, 0, -s * 0.6] }), charMat(look.horns, { spec: 0.5 }));
  if (look.tusks) for (const s of [-1, 1]) add(head, baked(new THREE.ConeGeometry(0.03, 0.1, 8), { p: [s * 0.09, -0.12, 0.16], r: [0.3, 0, 0] }), charMat(0xfff6e0, { spec: 0.4 }));
  if (look.glow !== undefined && !look.crystalHead) {
    const g = glow(look.glow);
    add(body, new THREE.SphereGeometry(0.08, 14, 10).translate(0, 0.08, 0.235), g);
    for (const [x, y, rot, len] of [
      [-0.16, 0.14, 0.6, 0.16],
      [0.18, 0.02, -0.5, 0.18],
      [-0.12, -0.08, -0.3, 0.14],
      [0.08, 0.2, 0.2, 0.1],
    ] as const)
      add(body, new THREE.BoxGeometry(len, 0.02, 0.02).rotateZ(rot).translate(x, y, 0.252), g);
  }
  if (look.crystal !== undefined) {
    const c = charMat(look.crystal, { spec: 1 });
    for (const [x, y, z, rx, rz, h] of [
      [-0.32, 0.44, -0.02, 0, 0.5, 0.22],
      [0.32, 0.44, -0.02, 0, -0.5, 0.22],
      [0, 0.3, -0.26, -0.9, 0, 0.24],
      [-0.16, 0.3, -0.24, -0.7, 0.4, 0.18],
      [0.16, 0.3, -0.24, -0.7, -0.4, 0.18],
    ] as const)
      add(body, baked(new THREE.OctahedronGeometry(0.09, 0), { p: [x, y, z], r: [rx, 0, rz], s: [0.75, h * 10, 0.75] }), c);
  }
  for (const s of [-1, 1]) {
    const arm = pivot(body, [s * 0.45, 0.22, 0], { phase: s > 0 ? Math.PI : 0 });
    add(arm, baked(new THREE.CapsuleGeometry(0.1, 0.18, 6, 10), { p: [0, -0.14, 0] }), look.fur ? stone : dark);
    if (look.fur) add(arm, new THREE.SphereGeometry(0.15, 16, 12).translate(0, -0.36, 0.02), stone);
    else add(arm, baked(new THREE.DodecahedronGeometry(0.17, 0), { p: [0, -0.36, 0.02] }), stone);
    r.arms.push(arm);
  }
  for (const s of [-1, 1]) {
    const leg = pivot(body, [s * 0.17, -0.22, 0], { phase: s > 0 ? 0 : Math.PI, axis: "x" });
    add(leg, new RoundedBoxGeometry(0.2, 0.2, 0.22, 3, 0.06).translate(0, -0.1, 0), dark);
    add(leg, new RoundedBoxGeometry(0.22, 0.08, 0.28, 2, 0.03).translate(0, -0.2, 0.03), stone);
    r.legs.push(leg);
  }
  return { body, rig: r };
}

/* -------------------------------------------------------------------- robed */

/** Glass Acolyte: a floating robe of frosted glass with a hood, a dark face and a crystal in its hands. */
function robed(opts: { cloth: number; trim: number; crystal: number; eye: number }): MobModel {
  const body = new THREE.Group();
  const r = rig("float");
  const cloth = charMat(opts.cloth, { spec: 0.35 });
  const trim = charMat(opts.trim, { spec: 0.7 });
  add(body, new THREE.CylinderGeometry(0.17, 0.36, 0.62, 20, 1).translate(0, -0.12, 0), cloth);
  add(body, new THREE.TorusGeometry(0.35, 0.025, 6, 32).rotateX(Math.PI / 2).translate(0, -0.42, 0), trim);
  add(body, baked(new THREE.SphereGeometry(0.27, 20, 14), { p: [0, 0.16, 0], s: [1.1, 0.5, 1] }), cloth); // mantle
  add(body, baked(new THREE.SphereGeometry(0.21, 22, 16), { p: [0, 0.33, -0.02], s: [1, 1, 1] }), cloth); // hood
  add(body, baked(new THREE.ConeGeometry(0.17, 0.3, 18), { p: [0, 0.52, -0.08], r: [-0.45, 0, 0] }), cloth); // its point, folded back
  add(body, baked(new THREE.TorusGeometry(0.14, 0.02, 6, 28), { p: [0, 0.32, 0.17], s: [1, 1.2, 1] }), trim);
  add(body, baked(new THREE.CircleGeometry(0.14, 24), { p: [0, 0.32, 0.18], s: [1, 1.2, 1] }), new THREE.MeshBasicMaterial({ color: 0x1c1830 }));
  const eyes = glow(opts.eye);
  for (const s of [-1, 1]) add(body, baked(new THREE.SphereGeometry(0.03, 10, 8), { p: [s * 0.05, 0.34, 0.19], s: [1, 1.4, 0.5] }), eyes);
  for (const s of [-1, 1]) {
    const arm = pivot(body, [s * 0.2, 0.12, 0.08], { phase: 0 });
    add(arm, baked(new THREE.CylinderGeometry(0.06, 0.09, 0.2, 10), { p: [-s * 0.05, -0.08, 0.06], r: [-1.0, 0, s * 0.4] }), cloth);
    r.arms.push(arm);
  }
  const held = pivot(body, [0, 0.03, 0.26], { speed: 1.5 });
  add(held, baked(new THREE.OctahedronGeometry(0.08, 0), { s: [0.8, 1.4, 0.8] }), charMat(opts.crystal, { spec: 1 }));
  add(held, new THREE.SphereGeometry(0.12, 12, 10), glow(opts.crystal, 0.3));
  r.spin.push(held);
  return { body, rig: r, hover: 0.12 };
}

/** The Glass Seraph: the acolyte's robe in white and gold, with a halo and fans of glass wings. */
function seraph(): MobModel {
  const m = robed({ cloth: 0xf4f8ff, trim: 0xffd56a, crystal: 0xbfe6ff, eye: 0xffe08a });
  const gold = glow(0xffdf8a);
  add(m.body, new THREE.TorusGeometry(0.2, 0.025, 8, 40).rotateX(Math.PI / 2).translate(0, 0.62, -0.04), gold);
  const pane = new THREE.MeshBasicMaterial({ color: 0xa8dcff, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false });
  for (const side of [-1, 1]) {
    const w = pivot(m.body, [side * 0.16, 0.22, -0.16], { side });
    for (let i = 0; i < 3; i++)
      add(w, baked(new THREE.OctahedronGeometry(0.2, 0), { p: [side * (0.28 + i * 0.18), 0.1 - i * 0.12, -0.08], r: [0, 0, -side * (0.5 + i * 0.42)], s: [0.45, 1.6 - i * 0.28, 0.12] }), pane);
    m.rig.wings.push(w);
  }
  return m;
}

/* ------------------------------------------------------------------ catalog */

/**
 * The model for a mob type, or undefined for the ones still drawn as the classic cube (the
 * slimes, the Coalheart, which are cubes on purpose) or built elsewhere (the Gingerbrute).
 */
export function buildMobModel(type: string): MobModel | undefined {
  switch (type) {
    case "meadow_sprout":
      return sprout();
    case "prism_mite":
      return mite(0x7ea6ff);
    case "tinsel_mite":
      return mite(0x93b6ff);
    case "ash_crawler":
      return crawler();
    case "ember_wisp":
      return wisp();
    case "frost_hare":
      return hare();
    case "ice_shardling":
      return shardling();
    case "snow_stalker":
      return stalker();
    case "cinder_drake":
      return drake();
    case "sunveil_brute":
      return golem({ stone: 0xe8914a, dark: 0x8a5a32, fur: 0xffd2a0, face: "grump", eye: "#33203a", tusks: true, horns: 0xfff0d6 });
    case "magma_golem":
      return golem({ stone: 0x4a3c40, dark: 0x2e2428, glow: 0xff6a1f, face: "ember", eye: "" });
    case "frost_colossus":
      return golem({ stone: 0xbfe2ff, dark: 0x7fa8d8, crystal: 0xe4f6ff, face: "grump", eye: "#1e3c6a" });
    case "prism_sentinel":
      return golem({ stone: 0xd6c4ff, dark: 0x8a74c8, crystal: 0xf0e8ff, crystalHead: true, glow: 0xffe08a, face: "default", eye: "" });
    case "hollow_warden":
      return golem({ stone: 0x8a62e8, dark: 0x4a3488, crystal: 0xd9ccff, glow: 0xffd56a, face: "glow", eye: "#ffd56a" });
    case "forge_tyrant":
      return golem({ stone: 0x3a2e32, dark: 0x22191c, glow: 0xff8a2a, face: "ember", eye: "", horns: 0x1a1416 });
    case "glass_acolyte":
      return robed({ cloth: 0xdcefff, trim: 0x9fc8ff, crystal: 0xbfe6ff, eye: 0x7fd8ff });
    case "glass_seraph":
      return seraph();
  }
  return undefined;
}

/* ---------------------------------------------------------------- animation */

/**
 * Swing a mob's parts. `moving` eases 0..1 with its speed; `attack` runs 0..1 through a strike
 * and is 0 otherwise.
 */
export function animateMobRig(rigs: MobRig, t: number, moving: number, attack: number) {
  const fast = rigs.gait === "scuttle" ? 16 : 9;
  const stride = Math.sin(t * fast);
  for (const leg of rigs.legs) {
    const ph = (leg.userData.phase as number) ?? 0;
    const swing = Math.sin(t * fast + ph) * moving;
    if (leg.userData.axis === "y") leg.rotation.y = swing * 0.45;
    else leg.rotation.x = swing * 0.6;
  }
  const strike = attack > 0 ? Math.sin(attack * Math.PI) : 0;
  for (const arm of rigs.arms) {
    const ph = (arm.userData.phase as number) ?? 0;
    // a walk swings them against the legs; a strike lifts both and brings them down
    arm.rotation.x = Math.sin(t * fast + ph) * 0.45 * moving * (1 - strike) - strike * (attack < 0.5 ? 2.4 : 1.2);
  }
  for (const w of rigs.wings) {
    const side = (w.userData.side as number) ?? 1;
    w.rotation.z = side * (Math.sin(t * (moving > 0.2 ? 12 : 4)) * (0.25 + moving * 0.35) + 0.1);
  }
  for (const s of rigs.sway) s.rotation.y = Math.sin(t * 3 + ((s.userData.phase as number) ?? 0)) * 0.3;
  for (const s of rigs.spin) s.rotation.y = t * ((s.userData.speed as number) ?? 1);
  for (const f of rigs.flicker) {
    const ph = (f.userData.phase as number) ?? 0;
    f.scale.set(1 - Math.sin(t * 11 + ph) * 0.08, 1 + Math.sin(t * 9 + ph) * 0.18 + strike * 0.5, 1 - Math.sin(t * 11 + ph) * 0.08);
  }
  if (rigs.head) rigs.head.rotation.x = strike * 0.5 + (rigs.gait === "walk" ? stride * 0.03 * moving : 0);
}
