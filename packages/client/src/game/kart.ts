import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  DRIFT_CHARGE_MS,
  RACE_ITEMS,
  SPIN_SPEED,
  WISP_DELAY_MS,
  nearestOnPath,
  trackHeading,
  type KartStats,
  type RaceItemId,
  type RaceStatus,
  type TrackLayout,
} from "@lumerus/shared";
import { charMat } from "./characters";

/** One colour per grid slot, so every kart on the track can be told apart. */
export const KART_COLORS = [0xff5d73, 0x4aa8ff, 0xffc93f, 0x6fe08a, 0xb78bff, 0xff9a4d, 0x4fd6c8, 0xf27ad0];
export const kartColorCss = (slot: number) => `#${KART_COLORS[slot % KART_COLORS.length].toString(16).padStart(6, "0")}`;

/* ------------------------------------------------------------------ models */

/**
 * A kart or the Prism Roadster, facing +z, with the seat at the origin's height so a rider
 * standing at the root sits down into it. Wheels, the exhaust flame and the drift sparks are
 * kept on userData for animateVehicle.
 */
export function createVehicleMesh(color: number, accent: number, kind: "kart" | "car"): THREE.Group {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const main = charMat(color, { spec: 0.75 });
  const trim = charMat(accent, { spec: 0.6 });
  const dark = charMat(0x2c2a38, { spec: 0.25 });
  const metal = charMat(0xc9d1e0, { spec: 0.95 });
  const part = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, r = 0.06, parent: THREE.Object3D = body) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2)), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const car = kind === "car";
  let gem: THREE.Mesh | null = null;
  const len = car ? 1.9 : 1.6;
  const wide = car ? 1.0 : 0.92;
  // floor pan, nose, side pods and a seat back: together they hide the rider's legs
  part(wide * 0.82, 0.12, len, dark, 0, 0.2, 0, 0.05);
  part(wide * 0.7, car ? 0.34 : 0.26, len * 0.4, main, 0, car ? 0.38 : 0.36, len * 0.3, 0.12); // nose
  part(wide * 0.5, 0.1, len * 0.16, trim, 0, car ? 0.57 : 0.5, len * 0.3, 0.04); // stripe on the nose
  for (const sx of [-1, 1]) part(0.2, car ? 0.4 : 0.3, len * 0.5, main, sx * wide * 0.38, car ? 0.42 : 0.38, -len * 0.06, 0.09); // side pods
  part(wide * 0.62, car ? 0.6 : 0.5, 0.16, main, 0, car ? 0.56 : 0.5, -len * 0.3, 0.07); // seat back
  part(wide * 0.5, 0.26, 0.3, dark, 0, 0.36, -len * 0.42, 0.08); // engine
  // steering wheel on a short column
  const column = part(0.05, 0.05, 0.26, dark, 0, 0.6, len * 0.14, 0.02);
  column.rotation.x = -0.9;
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 8, 18), dark);
  wheelRim.position.set(0, 0.7, len * 0.08);
  wheelRim.rotation.x = -0.9 + Math.PI / 2;
  body.add(wheelRim);
  if (car) {
    // the roadster: a low windscreen, headlamps, a boot and a gold bumper
    const glass = new THREE.Mesh(new RoundedBoxGeometry(wide * 0.66, 0.26, 0.05, 3, 0.02), new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.55 }));
    glass.position.set(0, 0.72, len * 0.17);
    glass.rotation.x = -0.35;
    body.add(glass);
    for (const sx of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
      lamp.position.set(sx * wide * 0.26, 0.42, len * 0.5);
      body.add(lamp);
    }
    part(wide * 0.74, 0.3, len * 0.22, main, 0, 0.4, -len * 0.4, 0.1);
    part(wide * 0.86, 0.09, 0.1, trim, 0, 0.26, len * 0.52, 0.04);
    part(wide * 0.86, 0.09, 0.1, trim, 0, 0.26, -len * 0.52, 0.04);
    for (const sx of [-1, 1]) part(0.26, 0.1, 0.46, trim, sx * wide * 0.44, 0.44, len * 0.3, 0.04); // front wings
    // the prism it is named for: a cut gem turning on the bonnet, and a tail fin
    gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), new THREE.MeshBasicMaterial({ color: 0x9be7ff }));
    gem.position.set(0, 0.74, len * 0.36);
    gem.scale.y = 1.35;
    body.add(gem);
    part(0.06, 0.3, 0.34, trim, 0, 0.7, -len * 0.42, 0.03);
  } else {
    // the kart: a front bumper and a little spoiler
    part(wide * 0.9, 0.1, 0.12, trim, 0, 0.24, len * 0.52, 0.04);
    for (const sx of [-1, 1]) part(0.05, 0.24, 0.05, dark, sx * wide * 0.26, 0.72, -len * 0.44, 0.02);
    part(wide * 0.78, 0.05, 0.24, trim, 0, 0.86, -len * 0.44, 0.02);
  }
  // exhausts, and the flame they throw while boosting
  const flames: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 10), metal);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(sx * 0.16, 0.36, -len * 0.5 - 0.08);
    body.add(pipe);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.62, 10), new THREE.MeshBasicMaterial({ color: 0xffb23f, transparent: true, opacity: 0.9, depthWrite: false }));
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(sx * 0.16, 0.36, -len * 0.5 - 0.5);
    flame.visible = false;
    body.add(flame);
    flames.push(flame);
  }
  // wheels: a tyre and a hub each; the front pair turn with the steering
  const wheels: THREE.Object3D[] = [];
  const front: THREE.Object3D[] = [];
  const sparks: THREE.Mesh[] = [];
  const tyre = new THREE.CylinderGeometry(0.23, 0.23, 0.2, 16);
  const hub = new THREE.CylinderGeometry(0.11, 0.11, 0.22, 10);
  for (const sz of [1, -1])
    for (const sx of [-1, 1]) {
      const steer = new THREE.Group();
      steer.position.set(sx * (wide * 0.5 + 0.04), 0.23, sz * len * 0.33);
      const spin = new THREE.Group();
      const t = new THREE.Mesh(tyre, dark);
      t.rotation.z = Math.PI / 2;
      t.castShadow = true;
      const h = new THREE.Mesh(hub, sz > 0 ? trim : metal);
      h.rotation.z = Math.PI / 2;
      spin.add(t, h);
      // a spoke block so the turning shows
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.3, 0.07), metal);
      spin.add(spoke);
      steer.add(spin);
      root.add(steer);
      wheels.push(spin);
      if (sz > 0) front.push(steer);
      else {
        const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), new THREE.MeshBasicMaterial({ color: 0x7ad8ff, transparent: true, opacity: 0.95, depthWrite: false }));
        spark.position.set(sx * (wide * 0.5 + 0.1), 0.1, sz * len * 0.33 - 0.2);
        spark.visible = false;
        root.add(spark);
        sparks.push(spark);
      }
    }
  root.userData.vehicle = { body, wheels, front, flames, sparks, gem, roll: 0 };
  return root;
}

export interface VehicleLook {
  /** Blocks moved since the last frame, signed. */
  moved: number;
  steer: number;
  /** -1, 0, 1 while drifting. */
  drift: number;
  /** 0..1 how charged the drift is. */
  charge: number;
  boosting: boolean;
}

/** Roll the wheels, turn the front pair, lean into a drift, and light the exhausts. */
export function animateVehicle(root: THREE.Group, look: VehicleLook, t: number, dt: number) {
  const v = root.userData.vehicle as { body: THREE.Group; wheels: THREE.Object3D[]; front: THREE.Object3D[]; flames: THREE.Mesh[]; sparks: THREE.Mesh[]; gem: THREE.Mesh | null; roll: number } | undefined;
  if (!v) return;
  if (v.gem) {
    v.gem.rotation.y = t * 1.8;
    (v.gem.material as THREE.MeshBasicMaterial).color.setHSL((t * 0.12) % 1, 0.75, 0.78);
  }
  v.roll += look.moved / 0.23;
  for (const w of v.wheels) w.rotation.x = v.roll;
  const k = Math.min(1, dt * 12);
  for (const f of v.front) f.rotation.y += (look.steer * 0.45 - f.rotation.y) * k;
  // the body rocks on its springs: into the turn, and a shiver at speed
  const lean = -look.steer * 0.05 - look.drift * 0.1;
  v.body.rotation.z += (lean - v.body.rotation.z) * k;
  v.body.position.y = Math.abs(look.moved) > 0.001 ? Math.sin(t * 38) * 0.008 : 0;
  for (const f of v.flames) {
    f.visible = look.boosting;
    if (look.boosting) {
      const s = 0.8 + Math.sin(t * 46 + f.position.x * 9) * 0.25;
      f.scale.set(s, s * 1.2, s);
      (f.material as THREE.MeshBasicMaterial).color.setHex(Math.sin(t * 30) > 0 ? 0xffb23f : 0xfff1a8);
    }
  }
  for (const s of v.sparks) {
    s.visible = look.drift !== 0;
    if (!s.visible) continue;
    const full = look.charge >= 1;
    (s.material as THREE.MeshBasicMaterial).color.setHex(full ? 0xffa53f : 0x7ad8ff);
    const size = (full ? 1.3 : 0.6 + look.charge * 0.5) * (0.8 + Math.abs(Math.sin(t * 40 + s.position.x * 5)) * 0.5);
    s.scale.setScalar(size);
    s.rotation.set(t * 9, t * 13, 0);
  }
}

/** Sit a character down at the wheel: legs out in front under the nose, hands on the wheel, turning with it. */
export function poseDriver(root: THREE.Group, steer: number) {
  const p = root.userData.parts as { rig: THREE.Group; torso: THREE.Group; armL: THREE.Group; armR: THREE.Group; legL: THREE.Group; legR: THREE.Group } | undefined;
  if (!p) return;
  p.rig.position.y = 0;
  p.rig.rotation.set(0, 0, 0);
  p.legL.rotation.set(-1.45, 0, 0.1);
  p.legR.rotation.set(-1.45, 0, -0.1);
  p.torso.rotation.set(0.06, 0, 0);
  p.armL.rotation.x = -1.05 + steer * 0.3;
  p.armR.rotation.x = -1.05 - steer * 0.3;
}

/* ---------------------------------------------------------------- driving */

export interface KartInput {
  /** 1 flat out, -1 brake and reverse. */
  throttle: number;
  /** -1 left, 1 right. */
  steer: number;
  drift: boolean;
}

export interface KartEnv {
  stats: KartStats;
  grip: number;
  onRoad: (x: number, z: number) => boolean;
  /** Something a kart cannot be in: a block, water, a drop. */
  blocked: (x: number, z: number) => boolean;
  boosting: boolean;
  spun: boolean;
  /** On the grid before the lights, or over the line: the kart will not drive. */
  held: boolean;
}

const RADIUS = 0.45;

/**
 * The local player's kart. It runs on this machine at the frame rate; the server only checks
 * that where it says it is could have been reached.
 */
export class KartDriver {
  x = 0;
  z = 0;
  /** Where the nose points; 0 faces +z. */
  heading = 0;
  /** Where the kart is actually travelling, which lags the nose in a drift and on ice. */
  course = 0;
  speed = 0;
  drift = 0;
  driftMs = 0;
  steer = 0;
  /** Set for one frame when a drift that was held long enough is let go. */
  driftBoost = false;
  /** Blocks moved in the last update, signed. */
  moved = 0;
  private wasDrift = false;

  place(x: number, z: number, heading: number) {
    this.x = x;
    this.z = z;
    this.heading = this.course = heading;
    this.speed = 0;
    this.drift = 0;
    this.driftMs = 0;
  }

  get charge() {
    return Math.min(1, this.driftMs / DRIFT_CHARGE_MS);
  }

  update(dt: number, input: KartInput, env: KartEnv) {
    this.driftBoost = false;
    const s = env.stats;
    const road = env.onRoad(this.x, this.z);
    let top = s.topSpeed * (env.boosting ? s.boostMul : road ? 1 : s.offroad);
    if (env.spun) top = s.topSpeed * SPIN_SPEED;
    const throttle = env.held || env.spun ? 0 : input.throttle;

    if (throttle > 0) this.speed += s.accel * (env.boosting ? 2.6 : 1) * throttle * dt * (this.speed < 0 ? 2.5 : 1);
    else if (throttle < 0) this.speed -= (this.speed > 0 ? 24 : s.accel * 0.6) * dt;
    else this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), (env.held ? 20 : 5) * dt);
    // over the limit for this ground: bleed it off rather than hit a wall of air
    if (this.speed > top) this.speed = Math.max(top, this.speed - (env.spun ? 40 : 13) * dt);
    if (this.speed < -top * 0.35) this.speed = -top * 0.35;

    const fast = Math.abs(this.speed) / s.topSpeed;
    this.steer += (input.steer - this.steer) * Math.min(1, dt * 10);

    // a drift starts with the button held into a turn at speed, and lasts while it is held
    const wantDrift = input.drift && !env.spun && !env.held && this.speed > s.topSpeed * 0.5;
    if (wantDrift && !this.drift && !this.wasDrift && Math.abs(input.steer) > 0.3) {
      this.drift = Math.sign(input.steer);
      this.driftMs = 0;
    }
    if (this.drift && !wantDrift) {
      if (this.driftMs >= DRIFT_CHARGE_MS && input.drift === false) this.driftBoost = true;
      this.drift = 0;
      this.driftMs = 0;
    }
    this.wasDrift = input.drift;

    let turn: number;
    if (this.drift) {
      this.driftMs += dt * 1000;
      // always turning into the drift; steering opens it out or tightens it
      turn = s.turn * (this.drift * 0.72 + this.steer * 0.5);
    } else {
      turn = s.turn * this.steer * Math.min(1, Math.abs(this.speed) / 4) * (1 - 0.22 * Math.min(1, fast));
    }
    // the kart turns right for a positive steer: yaw falls as it does
    this.heading -= turn * dt * Math.sign(this.speed || 1);
    // travel follows the nose quickly on a dry road, lazily in a drift or on ice
    const follow = (this.drift ? 2.6 : 11) * env.grip;
    let d = this.heading - this.course;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.course += d * Math.min(1, dt * follow);

    const step = this.speed * dt;
    const dx = Math.sin(this.course) * step, dz = Math.cos(this.course) * step;
    const hits = (x: number, z: number) => env.blocked(x - RADIUS, z - RADIUS) || env.blocked(x + RADIUS, z - RADIUS) || env.blocked(x - RADIUS, z + RADIUS) || env.blocked(x + RADIUS, z + RADIUS);
    let nx = this.x + dx, nz = this.z + dz;
    let bumped = false;
    if (hits(nx, this.z)) {
      nx = this.x;
      bumped = true;
    }
    if (hits(nx, nz)) {
      nz = this.z;
      bumped = true;
    }
    if (bumped) {
      // scrape along it: lose speed, and the drift with it
      this.speed *= Math.pow(0.02, dt);
      this.drift = 0;
      this.driftMs = 0;
      this.course = this.heading;
    }
    this.moved = Math.hypot(nx - this.x, nz - this.z) * Math.sign(this.speed || 1);
    this.x = nx;
    this.z = nz;
  }
}

/* -------------------------------------------------------------- the track */

function canvasTexture(size: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  draw(canvas.getContext("2d")!);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Everything on a track that is not a block or a racer: item boxes, boost pads, puddles, wisps, wards. */
export class RaceScene {
  group = new THREE.Group();
  private boxes: THREE.Group[] = [];
  private pads: THREE.Mesh[] = [];
  private padTex: THREE.CanvasTexture | null = null;
  private puddles = new Map<number, THREE.Mesh>();
  private wisps = new Map<number, THREE.Mesh>();
  private wards = new Map<string, THREE.Mesh>();
  private layout: TrackLayout | null = null;
  /** The local racer's place on the centre line, for the wrong-way check. */
  private idx = -1;

  build(layout: TrackLayout) {
    this.clear();
    this.layout = layout;
    this.idx = -1;
    const y = layout.groundY;
    const face = canvasTexture(128, (c) => {
      const g = c.createLinearGradient(0, 0, 128, 128);
      g.addColorStop(0, "#ffe27a");
      g.addColorStop(0.5, "#ff9ad0");
      g.addColorStop(1, "#7ad8ff");
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
      c.strokeStyle = "rgba(255,255,255,0.9)";
      c.lineWidth = 10;
      c.strokeRect(5, 5, 118, 118);
      c.fillStyle = "#fff";
      c.strokeStyle = "#5a3a8a";
      c.lineWidth = 8;
      c.font = "900 92px system-ui, sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.strokeText("?", 64, 70);
      c.fillText("?", 64, 70);
    });
    const boxGeo = new RoundedBoxGeometry(0.95, 0.95, 0.95, 4, 0.16);
    const boxMat = new THREE.MeshBasicMaterial({ map: face, transparent: true, opacity: 0.92 });
    for (const b of layout.boxes) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(boxGeo, boxMat));
      g.position.set(b.x, y + 0.95, b.z);
      g.userData.shown = 1;
      this.group.add(g);
      this.boxes.push(g);
    }
    // boost pads: chevrons that run forward along the road
    this.padTex = canvasTexture(128, (c) => {
      c.clearRect(0, 0, 128, 128);
      for (let i = 0; i < 2; i++) {
        const top = i * 64;
        const g = c.createLinearGradient(0, top, 0, top + 64);
        g.addColorStop(0, "rgba(255,255,255,0.95)");
        g.addColorStop(1, "rgba(255,196,60,0.9)");
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(14, top + 58);
        c.lineTo(64, top + 14);
        c.lineTo(114, top + 58);
        c.lineTo(114, top + 34);
        c.lineTo(64, top - 10);
        c.lineTo(14, top + 34);
        c.closePath();
        c.fill();
      }
    });
    this.padTex.wrapT = THREE.RepeatWrapping;
    const padGeo = new THREE.PlaneGeometry(3.4, 3.8);
    padGeo.rotateX(-Math.PI / 2);
    // the texture's "up" is toward -z after the turn; flip it so the arrows point along +z
    padGeo.rotateY(Math.PI);
    for (const p of layout.pads) {
      const m = new THREE.Mesh(padGeo, new THREE.MeshBasicMaterial({ map: this.padTex, transparent: true, depthWrite: false }));
      m.position.set(p.x, y + 0.04, p.z);
      m.rotation.y = p.yaw;
      this.group.add(m);
      this.pads.push(m);
    }
  }

  clear() {
    this.group.clear();
    this.boxes = [];
    this.pads = [];
    this.puddles.clear();
    this.wisps.clear();
    this.wards.clear();
    this.layout = null;
  }

  /**
   * Is the local racer pointing back down the track? Follows them along the centre line, a few
   * points at a time, the way the server's count does.
   */
  wrongWay(x: number, z: number, heading: number): boolean {
    const layout = this.layout;
    if (!layout) return false;
    const n = layout.path.length;
    const near = this.idx < 0 ? nearestOnPath(layout.path, x, z, 0, 0, n - 1) : nearestOnPath(layout.path, x, z, this.idx, 20, 40);
    if (near.dist > layout.halfWidth + 8) {
      this.idx = -1;
      return false;
    }
    this.idx = near.idx;
    const h = trackHeading(layout.path, near.idx);
    return Math.sin(heading) * h.dx + Math.cos(heading) * h.dz < -0.45;
  }

  update(status: RaceStatus | null, t: number, dt: number, serverNow: number, racers: Map<string, THREE.Object3D>) {
    const layout = this.layout;
    if (!layout) return;
    this.boxes.forEach((g, i) => {
      const want = !status || status.boxes[i] !== false ? 1 : 0;
      g.userData.shown += (want - g.userData.shown) * Math.min(1, dt * 10);
      const s = g.userData.shown as number;
      g.visible = s > 0.03;
      g.scale.setScalar(Math.max(0.001, s));
      g.rotation.set(t * 0.9 + i, t * 1.3 + i * 0.7, 0);
      g.position.y = layout.groundY + 0.95 + Math.sin(t * 2.2 + i) * 0.12;
    });
    if (this.padTex) this.padTex.offset.y = (t * 1.6) % 1;
    for (const p of this.pads) (p.material as THREE.MeshBasicMaterial).opacity = 0.75 + Math.sin(t * 6) * 0.2;

    const seenPuddles = new Set<number>();
    for (const p of status?.puddles ?? []) {
      seenPuddles.add(p.id);
      let m = this.puddles.get(p.id);
      if (!m) {
        m = new THREE.Mesh(new THREE.SphereGeometry(1.15, 18, 10), new THREE.MeshBasicMaterial({ color: RACE_ITEMS.puddle.color, transparent: true, opacity: 0.72 }));
        m.position.set(p.x, layout.groundY + 0.05, p.z);
        this.group.add(m);
        this.puddles.set(p.id, m);
      }
      m.scale.set(1 + Math.sin(t * 3 + p.id) * 0.06, 0.16 + Math.sin(t * 4 + p.id) * 0.03, 1 + Math.cos(t * 3 + p.id) * 0.06);
    }
    for (const [id, m] of this.puddles)
      if (!seenPuddles.has(id)) {
        this.group.remove(m);
        this.puddles.delete(id);
      }

    const seenWisps = new Set<number>();
    for (const w of status?.wisps ?? []) {
      const from = racers.get(w.from), to = racers.get(w.to);
      if (!from || !to) continue;
      seenWisps.add(w.id);
      let m = this.wisps.get(w.id);
      if (!m) {
        m = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), new THREE.MeshBasicMaterial({ color: RACE_ITEMS.wisp.color }));
        this.group.add(m);
        this.wisps.set(w.id, m);
      }
      const k = Math.max(0, Math.min(1, 1 - (w.hitAt - serverNow) / WISP_DELAY_MS));
      m.position.lerpVectors(from.position, to.position, k);
      m.position.y += 0.9 + Math.sin(k * Math.PI) * 2.2;
      m.scale.setScalar(1 + Math.sin(t * 30) * 0.2);
    }
    for (const [id, m] of this.wisps)
      if (!seenWisps.has(id)) {
        this.group.remove(m);
        this.wisps.delete(id);
      }

    const warded = new Set<string>();
    for (const r of status?.racers ?? []) {
      const mesh = racers.get(r.id);
      if (!r.warded || !mesh) continue;
      warded.add(r.id);
      let m = this.wards.get(r.id);
      if (!m) {
        m = new THREE.Mesh(new THREE.SphereGeometry(1.25, 20, 14), new THREE.MeshBasicMaterial({ color: RACE_ITEMS.ward.color, transparent: true, opacity: 0.28, depthWrite: false }));
        this.group.add(m);
        this.wards.set(r.id, m);
      }
      m.position.copy(mesh.position);
      m.position.y += 0.55;
      m.scale.setScalar(1 + Math.sin(t * 5) * 0.04);
    }
    for (const [id, m] of this.wards)
      if (!warded.has(id)) {
        this.group.remove(m);
        this.wards.delete(id);
      }
  }
}

/* ------------------------------------------------------------------ sound */

let audio: AudioContext | null = null;

/** A short synth blip: the countdown, a boost, an item, a spin. Silent if the browser has not let sound start yet. */
export function raceBlip(kind: "tick" | "go" | "boost" | "item" | "hit" | "finish") {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    const now = audio.currentTime;
    const notes: Record<typeof kind, [number, number, OscillatorType, number][]> = {
      tick: [[440, 0.16, "square", 0]],
      go: [[880, 0.5, "square", 0]],
      boost: [[330, 0.1, "sawtooth", 0], [660, 0.22, "sawtooth", 0.07]],
      item: [[660, 0.08, "triangle", 0], [880, 0.08, "triangle", 0.08], [1320, 0.14, "triangle", 0.16]],
      hit: [[220, 0.12, "sawtooth", 0], [140, 0.26, "sawtooth", 0.1]],
      finish: [[523, 0.14, "triangle", 0], [659, 0.14, "triangle", 0.14], [784, 0.14, "triangle", 0.28], [1047, 0.4, "triangle", 0.42]],
    };
    for (const [freq, len, type, at] of notes[kind]) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + at);
      gain.gain.exponentialRampToValueAtTime(0.07, now + at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + at + len);
      osc.connect(gain).connect(audio.destination);
      osc.start(now + at);
      osc.stop(now + at + len + 0.02);
    }
  } catch {
    /* sound is never worth an error */
  }
}

export type { RaceItemId };
