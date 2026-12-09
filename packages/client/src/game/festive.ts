import * as THREE from "three";
import { BALL_DROP_MS, BALL_POLE, newYearOf, type SeasonTheme } from "@lumerus/shared";

/**
 * Seasonal dressing that is only ever looked at: falling snow, the snow that follows a player
 * with the Personal Snowfall aura, fireworks, and the New Year's crystal ball. None of it
 * touches collision or the server.
 */

let dot: THREE.CanvasTexture | null = null;
function dotTexture() {
  if (dot) return dot;
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.5, "rgba(255,255,255,0.85)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  dot = new THREE.CanvasTexture(c);
  return dot;
}

/** A box of flakes that falls forever: each one wraps back to the top when it lands. */
function flakes(count: number, w: number, h: number, size: number) {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * w;
    pos[i * 3 + 1] = Math.random() * h;
    pos[i * 3 + 2] = (Math.random() - 0.5) * w;
    seed[i] = Math.random() * 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.PointsMaterial({ map: dotTexture(), color: 0xffffff, size, transparent: true, depthWrite: false, opacity: 0.95, fog: false });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.userData.h = h;
  return points;
}

/** The Firefly Ring: a dozen soft lights circling at different heights and speeds. */
const FLIES = 12;
/** Points circling a player. Firefly Ring is yellow; Kindred Sparks is the rose-gold version. */
function fireflies(kind: "firefly_ring" | "kindred_sparks" = "firefly_ring"): THREE.Group {
  const g = new THREE.Group();
  const pos = new Float32Array(FLIES * 3);
  const seed = new Float32Array(FLIES);
  for (let i = 0; i < FLIES; i++) seed[i] = i / FLIES + Math.random() * 0.05;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.PointsMaterial({
    map: dotTexture(),
    color: kind === "kindred_sparks" ? 0xff9fcf : 0xfff27a,
    size: 0.26,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const flies = new THREE.Points(geo, mat);
  flies.frustumCulled = false;
  // a faint halo of the same lights, bigger and dimmer, so they glow
  const halo = new THREE.Points(geo, mat.clone());
  (halo.material as THREE.PointsMaterial).size = 0.7;
  (halo.material as THREE.PointsMaterial).opacity = 0.3;
  halo.frustumCulled = false;
  g.add(flies, halo);
  g.userData.flies = flies;
  g.userData.kind = kind;
  if (kind === "kindred_sparks") {
    // added light washes out on bright grass and snow: these are painted on, so they show by day
    mat.blending = THREE.NormalBlending;
    mat.color.setHex(0xff5fae);
    mat.size = 0.3;
    // a second ring of gold sparks turning the other way
    const gold = new THREE.Points(geo.clone(), mat.clone());
    (gold.material as THREE.PointsMaterial).color.setHex(0xffc23d);
    (gold.material as THREE.PointsMaterial).size = 0.22;
    gold.frustumCulled = false;
    gold.rotation.y = Math.PI / 3;
    gold.scale.set(-1.15, 1, 1.15);
    g.add(gold);
    g.userData.gold = gold;
  }
  return g;
}

function drift(points: THREE.Points, t: number) {
  const pos = points.geometry.getAttribute("position") as THREE.BufferAttribute;
  const seed = points.geometry.getAttribute("seed") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const s = seed.getX(i);
    const a = s * Math.PI * 2 + t * (0.5 + (i % 3) * 0.18) * (i % 2 ? 1 : -1);
    const r = 0.8 + Math.sin(t * 0.7 + s * 20) * 0.15;
    pos.setXYZ(i, Math.cos(a) * r, 0.5 + (i % 4) * 0.4 + Math.sin(t * 1.6 + s * 30) * 0.18, Math.sin(a) * r);
  }
  pos.needsUpdate = true;
  // a gentle flicker, all together
  (points.material as THREE.PointsMaterial).opacity = 0.75 + Math.sin(t * 5.3) * 0.2;
}

function fall(points: THREE.Points, dt: number, t: number, speed: number, sway: number) {
  const pos = points.geometry.getAttribute("position") as THREE.BufferAttribute;
  const seed = points.geometry.getAttribute("seed") as THREE.BufferAttribute;
  const h = points.userData.h as number;
  for (let i = 0; i < pos.count; i++) {
    const s = seed.getX(i);
    let y = pos.getY(i) - dt * speed * (0.7 + (s % 1) * 0.6);
    if (y < 0) y += h;
    pos.setY(i, y);
    pos.setX(i, pos.getX(i) + Math.sin(t * 0.9 + s) * sway * dt);
  }
  pos.needsUpdate = true;
}

interface Burst {
  points: THREE.Points;
  vel: Float32Array;
  age: number;
  life: number;
}

const FIREWORK_COLOURS = [0xffd75e, 0xff6b8a, 0x7ad8ff, 0xb48bff, 0x8dffb0, 0xffffff, 0xff9a4a];
const PER_BURST = 90;

function yearSprite(year: number) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 384;
  const g = c.getContext("2d")!;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "900 300px system-ui, sans-serif";
  g.lineJoin = "round";
  g.lineWidth = 26;
  g.strokeStyle = "#5a2ad0";
  g.strokeText(String(year), 512, 200);
  const grad = g.createLinearGradient(0, 60, 0, 340);
  grad.addColorStop(0, "#fffbe0");
  grad.addColorStop(1, "#ffc93f");
  g.fillStyle = grad;
  g.fillText(String(year), 512, 200);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sprite.scale.set(13, 4.9, 1);
  return sprite;
}

export class Festive {
  readonly group = new THREE.Group();
  private snow: THREE.Points | null = null;
  private auras = new Map<string, THREE.Group>();
  private bursts: Burst[] = [];
  private nextBurst = 0;
  private fireworks: "none" | "town" | "plaza" = "none";
  private ball: THREE.Group | null = null;
  private year: THREE.Sprite | null = null;
  private dropAt = 0;
  private landed = false;

  /** Set up for a map that has just loaded. */
  setScene(mapId: string, theme: SeasonTheme, dropAt: number, now: number) {
    this.clearScene();
    this.dropAt = dropAt;
    this.landed = now >= dropAt;
    const plaza = mapId === "midnight_plaza";
    if ((mapId === "solhaven" && theme) || plaza) {
      this.snow = flakes(plaza ? 500 : 900, 44, 20, 0.2);
      this.group.add(this.snow);
    }
    this.fireworks = plaza ? "plaza" : mapId === "solhaven" && theme === "newyear" ? "town" : "none";
    if (plaza) {
      const ball = new THREE.Group();
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), new THREE.MeshStandardMaterial({ color: 0xcfe8ff, emissive: 0x9fd0ff, emissiveIntensity: 1.3, flatShading: true, roughness: 0.15, metalness: 0.4 }));
      const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(1.56, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.7 }));
      const light = new THREE.PointLight(0xbfe0ff, 60, 34, 1.6);
      ball.add(core, cage, light);
      ball.userData.core = core;
      ball.userData.light = light;
      this.ball = ball;
      this.group.add(ball);
      this.year = yearSprite(newYearOf(dropAt - 1000));
      this.year.position.set(BALL_POLE.x, BALL_POLE.top - 1, BALL_POLE.z - 3);
      this.year.visible = false;
      this.group.add(this.year);
    }
  }

  private clearScene() {
    for (const b of this.bursts) this.group.remove(b.points);
    this.bursts = [];
    for (const obj of [this.snow, this.ball, this.year]) if (obj) this.group.remove(obj);
    this.snow = this.ball = this.year = null;
    this.fireworks = "none";
    this.clearAuras();
  }

  clearAuras() {
    for (const g of this.auras.values()) this.group.remove(g);
    this.auras.clear();
  }

  /** Keep one player's aura in step with their state. `at` is null once they are gone. */
  syncAura(id: string, aura: string, at: THREE.Object3D | null) {
    let g = this.auras.get(id);
    if (g && (!at || g.userData.kind !== aura)) {
      this.group.remove(g);
      this.auras.delete(id);
      g = undefined;
    }
    if (!at || (aura !== "snowfall" && aura !== "firefly_ring" && aura !== "kindred_sparks")) return;
    if (!g && (aura === "firefly_ring" || aura === "kindred_sparks")) {
      g = fireflies(aura);
      this.auras.set(id, g);
      this.group.add(g);
    }
    if (!g) {
      g = new THREE.Group();
      const snow = flakes(46, 1.3, 2.3, 0.11);
      // a little cloud for the snow to fall from
      const puff = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
      for (const [x, y, z, r] of [
        [0, 2.38, 0, 0.3],
        [-0.3, 2.32, 0.05, 0.22],
        [0.3, 2.33, -0.04, 0.24],
        [0.08, 2.3, 0.2, 0.2],
      ]) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), puff);
        m.position.set(x, y, z);
        m.scale.y = 0.7;
        g.add(m);
      }
      g.add(snow);
      g.userData.snow = snow;
      g.userData.kind = "snowfall";
      this.auras.set(id, g);
      this.group.add(g);
    }
    g.position.copy(at.position);
    g.visible = at.visible;
  }

  private burst(at: THREE.Vector3, colour: number, power = 1) {
    const pos = new Float32Array(PER_BURST * 3);
    const vel = new Float32Array(PER_BURST * 3);
    for (let i = 0; i < PER_BURST; i++) {
      pos.set([at.x, at.y, at.z], i * 3);
      // even spread over a sphere
      const u = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      const speed = (5 + Math.random() * 2.5) * power;
      vel.set([r * Math.cos(a) * speed, u * speed, r * Math.sin(a) * speed], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ map: dotTexture(), color: colour, size: 0.55 * power, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    this.group.add(points);
    this.bursts.push({ points, vel, age: 0, life: 1.7 });
  }

  /** The big one, for the stroke of midnight. */
  finale() {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      this.burst(new THREE.Vector3(BALL_POLE.x + Math.cos(a) * 9, BALL_POLE.top - 4 + Math.sin(i * 2.3) * 4, BALL_POLE.z + Math.sin(a) * 9), FIREWORK_COLOURS[i % FIREWORK_COLOURS.length], 1.5);
    }
  }

  update(dt: number, t: number, centre: THREE.Vector3, now: number) {
    if (this.snow) {
      this.snow.position.set(centre.x, centre.y - 2, centre.z);
      fall(this.snow, dt, t, 2.2, 0.5);
    }
    for (const g of this.auras.values()) {
      if (g.userData.kind === "snowfall") fall(g.userData.snow as THREE.Points, dt, t, 1.3, 0.12);
      else {
        drift(g.userData.flies as THREE.Points, t);
        if (g.userData.gold) drift(g.userData.gold as THREE.Points, t * 1.3 + 2);
      }
    }

    if (this.ball) {
      const left = this.dropAt - now;
      // hangs at the top until the last minute, then slides down to land exactly at zero
      const u = left <= 0 ? 1 : left >= BALL_DROP_MS ? 0 : 1 - left / BALL_DROP_MS;
      const rest = BALL_POLE.bottom + 1.5;
      this.ball.position.set(BALL_POLE.x, BALL_POLE.top + (rest - BALL_POLE.top) * u, BALL_POLE.z);
      this.ball.rotation.y = t * 0.5;
      const core = this.ball.userData.core as THREE.Mesh;
      const mat = core.material as THREE.MeshStandardMaterial;
      if (left <= 0) {
        mat.emissive.set(0xffd75e);
        mat.emissiveIntensity = 2 + Math.sin(t * 6) * 0.6;
        (this.ball.userData.light as THREE.PointLight).color.set(0xffe2a0);
      } else mat.emissiveIntensity = 1.2 + Math.sin(t * 3) * 0.25;
      if (this.year) this.year.visible = left <= 0;
      if (left <= 0 && !this.landed) {
        this.landed = true;
        this.finale();
      }
    }

    if (this.fireworks !== "none" && t > this.nextBurst) {
      // the plaza waits for midnight, then does not stop; the town sends one up now and then
      const lit = this.fireworks === "town" || this.landed;
      if (lit) {
        const around = this.fireworks === "plaza" ? new THREE.Vector3(BALL_POLE.x, 0, BALL_POLE.z) : centre;
        const a = Math.random() * Math.PI * 2;
        const d = 8 + Math.random() * 14;
        this.burst(new THREE.Vector3(around.x + Math.cos(a) * d, 16 + Math.random() * 10, around.z + Math.sin(a) * d), FIREWORK_COLOURS[Math.floor(Math.random() * FIREWORK_COLOURS.length)]);
      }
      this.nextBurst = t + (this.fireworks === "plaza" ? 0.45 + Math.random() * 0.5 : 1.6 + Math.random() * 2.4);
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += dt;
      const pos = b.points.geometry.getAttribute("position") as THREE.BufferAttribute;
      const drag = Math.exp(-1.6 * dt);
      for (let j = 0; j < pos.count; j++) {
        b.vel[j * 3] *= drag;
        b.vel[j * 3 + 1] = b.vel[j * 3 + 1] * drag - 2.2 * dt;
        b.vel[j * 3 + 2] *= drag;
        pos.setXYZ(j, pos.getX(j) + b.vel[j * 3] * dt, pos.getY(j) + b.vel[j * 3 + 1] * dt, pos.getZ(j) + b.vel[j * 3 + 2] * dt);
      }
      pos.needsUpdate = true;
      (b.points.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - (b.age / b.life) ** 2);
      if (b.age >= b.life) {
        this.group.remove(b.points);
        b.points.geometry.dispose();
        (b.points.material as THREE.Material).dispose();
        this.bursts.splice(i, 1);
      }
    }
  }
}
