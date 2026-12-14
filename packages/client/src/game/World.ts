import * as THREE from "three";
import { Festive } from "./festive";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { Client, Room } from "colyseus.js";
import {
  BUILD_REACH,
  type HomeInfo,
  type DerbyInfo,
  type FishRecordInfo,
  clampChannel,
  CLASSES,
  GRAVITY,
  ITEMS,
  gearGateStatus,
  MOVE_SEND_MS,
  MOB_STRIDE,
  POS_STRIDE,
  unpackMob,
  unpackPos,
  type PosMessage,
  type RaidRecap,
  type RaidStatus,
  gearScore,
  QUESTS,
  npcQuest,
  type QuestState,
  MAX_EP,
  MAX_SP,
  PLAYER_JUMP_VELOCITY,
  PLAYER_SPEED,
  isSolidAt,
  MOB_NAMES,
  MOUNTS,
  MOUNT_LEVEL,
  normalizeProgress,
  rankedSkill,
  skillUnlocked,
  skillsUnlockedAt,
  GATHER_RANGE,
  FISH_SPOTS,
  isFishingSpot,
  spotBlocker,
  bestRod,
  professionLevel,
  ANIM_FISHING,
  castPoint,
  PERFORM_RANGE,
  fishBlocker,
  parseScore,
  type Instrument,
  NODE_TYPES,
  gatherBlocker,
  utcDay,
  xpToNext,
  type ClassId,
  type ClientMessage,
  type MapDef,
  type MapId,
  ACHIEVEMENTS,
  COSMETICS,
  type CashShopState,
  type SeasonTheme,
  BODY_BLOCK_HEIGHT,
  mobRadius,
  PLAYER_BODY_RADIUS,
  pushOutOf,
  BOOST_DRIFT_MS,
  BOOST_PAD_MS,
  DRIFT_EVERY_MS,
  PAD_RADIUS,
  RACE_ITEMS,
  RACE_KART,
  RACE_MOUNT,
  SPIN_MS,
  isRaceMap,
  kartStats,
  raceRoadBlocks,
  trackLayout,
  type RaceBoard,
  type RaceItemId,
  type RaceMapId,
  type RaceQueueInfo,
  type RaceResults,
  type RaceStatus,
  type TrackLayout,
} from "@lumerus/shared";
import { animateVehicle, createVehicleMesh, KART_COLORS, KartDriver, poseDriver, raceBlip, RaceScene } from "./kart";
import { gameServerUrl, loadDesignImage } from "../net/api";
import { playScore, type Playback } from "./audio";
import { useStore } from "../ui/store";
import { coarsePointer, Input, type PadAction } from "./input";
import { animateCharacter, animateMount, createCharacterMesh, createMobMesh, createMountMesh, disposeMobFlash, makeNameTag, setMobFlash, TAG_LAYER, setShirtDesign, triggerAttack, type AttackStyle } from "./characters";
import { animateMobRig, type MobRig } from "./mobModels";
import { BORDER, buildTerrain, disposeGroup, setWinterTown, terrainUniforms, type Biome, type TerrainHandle } from "./terrain";
import { spriteTexture } from "./textures";

type DamageFloater = {
  mesh: THREE.Sprite;
  vy: number;
  life: number;
  max: number;
  base: THREE.Vector2;
};

export interface HudInfo {
  prompt: string | null;
  target: { name: string; level: number; hp: number; maxHp: number; boss: boolean; elite: boolean } | null;
  xp: number;
  xpNext: number;
  cooldowns: number[];
  x: number;
  z: number;
  mounted: boolean;
  /** The kart's dials while racing; null anywhere else. */
  kart: { speed: number; top: number; wrongWay: boolean; charge: number; drifting: boolean; boosting: boolean } | null;
}


const mobName = (type: string) =>
  MOB_NAMES[type] ?? type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

interface Look {
  top: string;
  horizon: string;
  bottom: string;
  fog: [number, number];
  hemi: [number, number, number];
  sun: [number, number];
  motes: number;
  bloom: number;
  clouds: boolean;
}

const SKY: Record<Biome, Look> = {
  meadow: { top: "#3f8fff", horizon: "#cfeeff", bottom: "#e9f7ff", fog: [38, 95], hemi: [0xd8efff, 0x6f8f4a, 1.55], sun: [0xfff0d2, 2.3], motes: 0xfff3b8, bloom: 0.32, clouds: true },
  cavern: { top: "#1a1240", horizon: "#6a4fa8", bottom: "#2a1f4a", fog: [22, 70], hemi: [0xb7a4ff, 0x2a1f4a, 1.2], sun: [0xd8c8ff, 1.4], motes: 0xb89cff, bloom: 0.55, clouds: false },
  ember: { top: "#5a2a3a", horizon: "#ffb27a", bottom: "#ffd9b0", fog: [34, 88], hemi: [0xffd9c0, 0x5a3a34, 1.45], sun: [0xffc48a, 2.2], motes: 0xff9a4a, bloom: 0.5, clouds: false },
  frost: { top: "#6fa8e8", horizon: "#e6f4ff", bottom: "#f6fbff", fog: [30, 82], hemi: [0xe6f3ff, 0x9fb4c8, 1.7], sun: [0xf2f8ff, 2.0], motes: 0xffffff, bloom: 0.38, clouds: true },
  coast: { top: "#2f9bff", horizon: "#bff2ff", bottom: "#e6fbff", fog: [44, 120], hemi: [0xe0f6ff, 0xd9c08a, 1.65], sun: [0xfff2d8, 2.4], motes: 0xffffff, bloom: 0.3, clouds: true },
  night: { top: "#050818", horizon: "#2b2f72", bottom: "#0b1030", fog: [34, 110], hemi: [0xb4c0ff, 0x1c1c40, 1.25], sun: [0xcdd8ff, 1.3], motes: 0xffffff, bloom: 0.42, clouds: false },
  glass: { top: "#0c1638", horizon: "#86b8ff", bottom: "#182448", fog: [26, 78], hemi: [0xdcecff, 0x2a3558, 1.5], sun: [0xf0f6ff, 1.7], motes: 0xeaf4ff, bloom: 0.6, clouds: false },
  forge: { top: "#1c0c10", horizon: "#a8442a", bottom: "#2c1414", fog: [20, 66], hemi: [0xffb08a, 0x3a1a16, 1.15], sun: [0xffc8a0, 1.4], motes: 0xff8a3a, bloom: 0.62, clouds: false },
};

/** How far a rider sits above the ground. */
const RIDE_HEIGHT = 0.5;
/** Riders sit a little higher on the taller cash shop mounts. */
const rideHeight = (mountId: string) => (isVehicle(mountId) ? SEAT_HEIGHT : MOUNTS[mountId]?.model === "reindeer" ? 0.62 : RIDE_HEIGHT);
/** Karts and the roadster: the rider sits down into them rather than up on them. */
const isVehicle = (mountId: string) => MOUNTS[mountId]?.model === "kart" || MOUNTS[mountId]?.model === "car";
const SEAT_HEIGHT = -0.12;
/** The camera's field of view on foot; it opens out a little in a kart at speed. */
const BASE_FOV = 42;

/** Half-width of the player for wall collision. Must stay above the camera's side probes. */
const BODY_RADIUS = 0.3;
/** How long a killed mob stays up to be knocked flat. */
const DEATH_POP = 0.42;

/** A mob's flinch from the last hit it took. */
interface MobHit {
  age: number;
  strength: number;
  /** Away from the attacker, in world space. */
  dirX: number;
  dirZ: number;
  /** Hit-stop left: the mob hangs still. */
  stop: number;
  flashFor: number;
  flashA: number;
  r: number;
  g: number;
  b: number;
}

/**
 * Runs before bloom and replaces any pixel that is not a real colour. Bloom blurs the picture at
 * several sizes, so a single NaN pixel from any shader comes out as a screen-sized black rectangle.
 */
const SCRUB = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      bool bad = !(c.r >= 0.0 && c.g >= 0.0 && c.b >= 0.0) || c.r > 1e4 || c.g > 1e4 || c.b > 1e4;
      gl_FragColor = bad ? vec4(0.0, 0.0, 0.0, 1.0) : c;
    }`,
};

export class World {
  renderer: THREE.WebGLRenderer;
  composer: EffectComposer;
  bloom: UnrealBloomPass;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  sky: THREE.Mesh;
  terrainGroup = new THREE.Group();
  entityGroup = new THREE.Group();
  fxGroup = new THREE.Group();
  portalGroup = new THREE.Group();
  motes: THREE.Points;
  clouds = new THREE.Group();
  terrain: TerrainHandle | null = null;

  room: Room | null = null;
  client = new Client(gameServerUrl());
  map: MapDef | null = null;
  localId = "";

  keys = new Set<string>();
  yaw = 0;
  pitch = 0.62;
  distance = 11;
  camDistance = 11;
  facing = Math.PI;
  seq = 0;
  /** When we last told the server where we are, and what we said. */
  private lastMoveSent = 0;
  private lastMoveKey = "";
  localPos = new THREE.Vector3();
  velocity = new THREE.Vector3();
  onGround = true;
  /** The on-screen stick and the gamepad. */
  input = new Input((mode) => useStore.getState().setInputMode(mode));
  /** Set by the HUD: a pad button asked for one of its windows. */
  onMenu: ((panel: "bag" | "quests") => void) | null = null;
  /** Fingers (or the mouse) down on the canvas, by pointer id. One turns the camera, two zoom. */
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch = 0;
  private resizer: ResizeObserver;
  /** Phones and tablets draw fewer pixels and a smaller shadow map. */
  private lowSpec = coarsePointer();
  get dragging() {
    return this.pointers.size > 0;
  }

  playerMeshes = new Map<string, THREE.Group>();
  mountMeshes = new Map<string, THREE.Group>();
  festive = new Festive();
  /** Server calendar time minus this machine's clock, so countdowns agree for everyone. */
  private clockOffset = 0;
  mobMeshes = new Map<string, THREE.Group>();
  dropMeshes = new Map<string, THREE.Group>();
  /** Drops near us, as the server last described them. They are not part of the synced state. */
  private drops = new Map<string, { itemId: string; qty: number; x: number; y: number; z: number }>();
  nodeMeshes = new Map<string, THREE.Group>();
  private lastSwing = 0;
  /** Rod, line and float for everyone with a line in the water, by session id. */
  private tackle = new Map<string, Tackle>();
  private performing = new Map<string, { by: string; name: string; playback: Playback | null; note: THREE.Sprite }>();
  floaters: DamageFloater[] = [];

  clock = new THREE.Clock();
  running = false;
  raf = 0;
  frame = 0;
  minimapCtx: CanvasRenderingContext2D | null = null;
  minimapBase: HTMLCanvasElement | null = null;
  lastCast: number[] = [0, 0, 0, 0, 0];
  targetId: string | null = null;
  targetUntil = 0;
  shake = 0;
  /** Racing: the track we are on (null anywhere else), the kart we drive, and what is on the road. */
  private raceLayout: TrackLayout | null = null;
  private raceRoad = new Set<number>();
  private raceMid = { x: 64, z: 64 };
  private kart = new KartDriver();
  private raceScene = new RaceScene();
  private raceSlots = new Map<string, number>();
  private raceSpun = new Set<string>();
  /** Boosts and spins we know of before the server's next word (server clock). */
  private raceBoostUntil = 0;
  private raceSpinUntil = 0;
  private raceDriftAt = 0;
  private raceWrong = false;
  /** Just back from a track: the camera has yet to be put where the marshal and their flag are in front of it. */
  private backFromRace = false;
  private kartBoosting = false;
  private frameDt = 0.016;
  camPitch = 0.62;
  /** A bump from a mob throwing us back: velocity that fades over `dur` seconds. */
  private knock: { vx: number; vz: number; t: number; dur: number } | null = null;
  /** Red at the screen's edges after we are hit, fading out. */
  private hurt = 0;
  private hurtEl: HTMLDivElement | null = null;

  constructor(readonly canvas: HTMLCanvasElement, private minimapCanvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.lowSpec, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(this.pixelRatio());
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog("#cfeeff", 38, 95);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
    this.camera.layers.enable(TAG_LAYER);

    this.hemi = new THREE.HemisphereLight(0xd8efff, 0x6f8f4a, 1.55);
    this.sun = new THREE.DirectionalLight(0xfff0d2, 2.3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(this.lowSpec ? 1024 : 2048, this.lowSpec ? 1024 : 2048);
    const sc = this.sun.shadow.camera;
    sc.near = 1;
    sc.far = 90;
    sc.left = -28;
    sc.right = 28;
    sc.top = 28;
    sc.bottom = -28;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 3;
    const fill = new THREE.DirectionalLight(0xa8d4ff, 0.45);
    fill.position.set(-30, 18, -20);
    this.scene.add(this.hemi, this.sun, this.sun.target, fill);

    this.sky = this.makeSky();
    this.scene.add(this.sky);

    this.motes = this.makeMotes();
    this.scene.add(this.motes, this.clouds);

    this.scene.add(this.terrainGroup, this.entityGroup, this.fxGroup, this.portalGroup, this.festive.group, this.raceScene.group);

    // Post: subtle bloom so glow blocks, drops and skill FX pop.
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new ShaderPass(SCRUB));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.55, 0.88);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.minimapCtx = minimapCanvas.getContext("2d");

    // the canvas changes size on rotation, fullscreen and when a phone's toolbars slide away, not only on window resize
    this.resizer = new ResizeObserver(this.onResize);
    this.resizer.observe(canvas);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerUp);
    window.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("contextmenu", this.onContextMenu);
    canvas.addEventListener("wheel", this.onWheel, { passive: true });
    this.onResize();
  }

  /* ---------------------------------------------------------------- scene */

  private makeSky() {
    const geo = new THREE.SphereGeometry(300, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color(SKY.meadow.top) },
        horizon: { value: new THREE.Color(SKY.meadow.horizon) },
        bottom: { value: new THREE.Color(SKY.meadow.bottom) },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; varying vec3 vDir;
        void main(){
          float h = vDir.y;
          vec3 c = h > 0.0 ? mix(horizon, top, pow(clamp(h / 0.85, 0.0, 1.0), 0.7)) : mix(horizon, bottom, clamp(h / -0.4, 0.0, 1.0));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const sky = new THREE.Mesh(geo, mat);
    sky.renderOrder = -10;
    sky.frustumCulled = false;
    return sky;
  }

  private makeMotes() {
    const n = 140;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 40;
      pos[i * 3 + 1] = Math.random() * 10;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 40;
      seed[i] = Math.random() * 100;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
    const mat = new THREE.PointsMaterial({
      size: 0.32,
      map: spriteTexture("glint"),
      color: 0xfff3b8,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    return pts;
  }

  private applyTheme(theme: Biome) {
    const s = SKY[theme];
    const u = (this.sky.material as THREE.ShaderMaterial).uniforms;
    u.top.value.set(s.top);
    u.horizon.value.set(s.horizon);
    u.bottom.value.set(s.bottom);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.set(s.horizon);
    fog.near = s.fog[0];
    fog.far = s.fog[1];
    this.hemi.color.set(s.hemi[0]);
    this.hemi.groundColor.set(s.hemi[1]);
    this.hemi.intensity = s.hemi[2];
    this.sun.color.set(s.sun[0]);
    this.sun.intensity = s.sun[1];
    (this.motes.material as THREE.PointsMaterial).color.set(s.motes);
    this.bloom.strength = s.bloom;
    // clouds
    this.clouds.clear();
    if (s.clouds && this.map) {
      const tex = spriteTexture("cloud");
      for (let i = 0; i < 14; i++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.9, fog: false, depthWrite: false }));
        const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
        const r = 110 + Math.random() * 60;
        sp.position.set(this.map.size.x / 2 + Math.cos(a) * r, 34 + Math.random() * 26, this.map.size.z / 2 + Math.sin(a) * r);
        const s = 30 + Math.random() * 26;
        sp.scale.set(s, s * 0.6, 1);
        this.clouds.add(sp);
      }
    }
  }

  private rebuildTerrain() {
    if (!this.map) return;
    if (this.terrain) {
      this.terrainGroup.remove(this.terrain.group);
      disposeGroup(this.terrain.group);
    }
    this.terrain = buildTerrain(this.map);
    this.terrainGroup.add(this.terrain.group);
  }

  private buildMinimapBase() {
    if (!this.map) return;
    const size = 256;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d")!;
    const colors: Record<number, [number, number, number]> = {
      1: [104, 196, 74], 2: [150, 100, 60], 3: [160, 166, 178], 4: [150, 96, 52], 5: [64, 160, 74],
      6: [240, 214, 140], 7: [140, 200, 255], 8: [216, 76, 76], 9: [204, 156, 96], 10: [150, 154, 166],
      11: [255, 130, 180], 12: [70, 180, 255], 13: [226, 196, 138], 14: [196, 110, 80], 15: [255, 210, 90],
      16: [84, 70, 110], 17: [200, 230, 255], 18: [48, 130, 70], 19: [240, 236, 230],
      20: [238, 245, 255], 21: [160, 212, 248], 22: [70, 60, 66], 23: [255, 130, 40], 24: [220, 110, 50], 25: [190, 228, 238], 26: [118, 108, 112],
    };
    const { x: sx, y: sy, z: sz } = this.map.size;
    const img = ctx.createImageData(sx, sz);
    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        let top = 0;
        let h = 0;
        for (let y = sy - 1; y >= 0; y--) {
          const id = this.map.voxels[y * sx * sz + z * sx + x];
          if (id) {
            top = id;
            h = y;
            break;
          }
        }
        const col = colors[top] || [120, 130, 150];
        const k = 0.85 + Math.min(h, 10) * 0.035 - ((x + z) % 2) * 0.03;
        const o = (z * sx + x) * 4;
        img.data[o] = Math.min(255, col[0] * k);
        img.data[o + 1] = Math.min(255, col[1] * k);
        img.data[o + 2] = Math.min(255, col[2] * k);
        img.data[o + 3] = 255;
      }
    }
    const tmp = document.createElement("canvas");
    tmp.width = sx;
    tmp.height = sz;
    tmp.getContext("2d")!.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tmp, 0, 0, size, size);
    this.minimapBase = c;
  }

  /* ------------------------------------------------------------- network */

  /** The channel you are on, or were last on. Kept while you are in a dungeon so you come back to it. */
  channel = clampChannel("solhaven", localStorage.getItem("lumerus_channel")) ?? 1;

  async connect(token: string, characterId: string, mapId: MapId = "solhaven", housingOwnerId?: string, fromMapId?: MapId, toChannel?: number, raceId?: string) {
    if (this.room) {
      this.room.leave();
      this.room = null;
    }
    this.clearEntities();
    useStore.getState().setHome(null);
    this.setBuildMode(false);
    this.undoStack = [];

    // only the open maps have channels; a private instance must not be sent one
    const channel = clampChannel(mapId, toChannel ?? this.channel);
    const room = await this.client.joinOrCreate("game", { token, characterId, mapId, housingOwnerId, fromMapId, channel, raceId });
    this.room = room;
    this.enterRace(isRaceMap(mapId) ? mapId : null);
    this.backFromRace = !!fromMapId && isRaceMap(fromMapId) && !isRaceMap(mapId);
    this.localId = room.sessionId;
    useStore.getState().setMapId(mapId);

    room.onMessage("map_meta", (msg: { mapId: MapId; channel?: number; size: MapDef["size"]; safeZone: boolean; voxels: string; season?: SeasonTheme; now?: number; dropAt?: number }) => {
      this.clockOffset = (msg.now ?? Date.now()) - Date.now();
      setWinterTown(!!msg.season);
      this.festive.setScene(msg.mapId, msg.season ?? "", msg.dropAt ?? 0, Date.now() + this.clockOffset);
      useStore.getState().setSeason({ theme: msg.season ?? "", dropAt: msg.dropAt ?? 0, offset: this.clockOffset });
      if (msg.channel) {
        this.channel = msg.channel;
        localStorage.setItem("lumerus_channel", String(msg.channel));
      }
      useStore.getState().setChannel(msg.channel ?? null);
      const voxels = Uint8Array.from(atob(msg.voxels), (c) => c.charCodeAt(0));
      this.map = {
        id: msg.mapId,
        name: msg.mapId,
        size: msg.size,
        spawn: { x: 0, y: 0, z: 0 },
        voxels,
        portals: [],
        npcs: [],
        spawns: [],
        safeZone: msg.safeZone,
      };
      this.rebuildTerrain();
      this.faceOpenSpace();
      this.applyTheme(this.terrain!.biome);
      this.buildMinimapBase();
      useStore.getState().setMapId(msg.mapId);
      useStore.getState().showBanner(msg.mapId);
    });

    room.onMessage("cashshop", (msg: CashShopState) => useStore.getState().setCash(msg));
    room.onMessage("inventory", (msg) => useStore.getState().setInventory(msg.inventory, msg.equipment, msg.shards));
    // 4010: this character was opened in another window, which now holds it
    room.onLeave((code) => {
      if (code !== 4010 || this.room !== room) return;
      this.room = null;
      useStore.getState().backToLobby("This character was opened somewhere else.");
    });
    room.onMessage("notice", (msg: { text: string }) => useStore.getState().showToast(msg.text));
    room.onMessage("loot", (msg: { itemId: string; qty: number }) => {
      const def = ITEMS[msg.itemId];
      useStore.getState().pushLoot({ name: def?.name ?? msg.itemId, qty: msg.qty, rarity: def?.rarity ?? "common" });
    });
    room.onMessage("chat", (msg) => useStore.getState().pushChat(msg));
    room.onMessage("assistant", (msg: { hasStation: boolean }) => useStore.getState().setAssistantWin({ hasStation: !!msg.hasStation }));
    room.onMessage("npc_dialogue", (msg) =>
      useStore.getState().setDialogue({
        name: msg.name,
        lines: msg.lines,
        quest: msg.quest,
        shop: msg.shop,
        cores: msg.cores,
        station: msg.station ? { npcId: msg.id, kind: msg.station } : undefined,
      })
    );
    room.onMessage("work", (msg: { kind: "gather" | "craft" | null; nodeId?: string; recipeId?: string; left?: number; ms?: number; reason?: string }) => {
      const store = useStore.getState();
      if (!msg.kind) {
        store.setWork(null);
        store.setFishFight(null);
        if (msg.reason) store.showToast(msg.reason);
        return;
      }
      store.setWork({ kind: msg.kind, nodeId: msg.nodeId, recipeId: msg.recipeId, left: msg.left, bite: (msg as any).bite, ms: msg.ms ?? 1000, startedAt: performance.now() });
    });
    room.onMessage("fish_fight", (msg: any) => useStore.getState().setFishFight({ ...msg, startedAt: performance.now() }));
    room.onMessage("fish_catch", (msg: any) => {
      const store = useStore.getState();
      store.setFishFight(null);
      store.setFishCatch({ ...msg, at: Date.now() });
    });
    room.onMessage("fish_info", (msg: { records: FishRecordInfo[]; derby: DerbyInfo }) => useStore.getState().setFishInfo(msg.records, msg.derby));
    room.onMessage("derby", (msg: DerbyInfo) => useStore.getState().setFishInfo(null, msg));
    room.onMessage("fish_log", (msg: { tab: "log" | "records" | "derby" }) => {
      useStore.getState().setFishLogTab(msg.tab);
      room.send("fish_info", {});
    });
    room.onMessage("perform", (msg: { sessionId: string; by: string; name: string; text: string; instrument: Instrument; elapsed: number }) => {
      this.endPerformance(msg.sessionId);
      // the server already checked the score; parse again so a bad one can never reach the synth
      const parsed = parseScore(msg.text);
      if (parsed.error) return;
      const playback = playScore(parsed, msg.instrument, msg.elapsed);
      playback?.setVolume(0);
      const note = makeNoteSprite();
      this.entityGroup.add(note);
      this.performing.set(msg.sessionId, { by: msg.by, name: msg.name, playback, note });
      if (msg.sessionId !== this.localId)
        useStore.getState().pushChat({ channel: "system", from: "Music", text: `${msg.by} begins to play "${msg.name}".`, at: Date.now() });
    });
    room.onMessage("perform_stop", (msg: { sessionId: string }) => this.endPerformance(msg.sessionId));
    room.onMessage("quests", (msg: { state: QuestState; accepted?: string; completed?: string }) => {
      const store = useStore.getState();
      store.setQuests(msg.state);
      if (msg.accepted) store.showToast(`Quest accepted: ${QUESTS[msg.accepted]?.name ?? ""}`);
      if (msg.completed) {
        store.showToast(`Quest complete: ${QUESTS[msg.completed]?.name ?? ""}`);
        this.spawnSkillFx("levelup", this.localPos.x, this.localPos.y + 1, this.localPos.z);
      }
    });

    room.onMessage(
      "combat",
      (msg: { events: { targetId: string; damage: number; crit: boolean }[]; casterId: string; skillId: string; x?: number; y?: number; z?: number }) => {
        const from = msg.casterId === this.localId ? this.localPos : this.playerMeshes.get(msg.casterId)?.position;
        let big = false;
        for (const e of msg.events as { targetId: string; damage: number; crit: boolean; kill?: boolean }[]) {
          this.spawnDamageNumber(e.targetId, e.damage, e.crit, e.targetId === this.localId);
          if (msg.casterId === this.localId && this.mobMeshes.has(e.targetId)) {
            this.targetId = e.targetId;
            this.targetUntil = performance.now() + 6000;
            if (e.crit || e.kill) big = true;
          }
          this.hitFlash(e.targetId, from ?? null, e.crit, !!e.kill, msg.casterId === this.localId);
          if (e.targetId === this.localId) {
            const maxHp = (room.state as any).players?.get(this.localId)?.maxHp || 100;
            this.hurt = Math.max(this.hurt, Math.min(1, 0.45 + (e.damage / maxHp) * 4));
          }
        }
        // our own crits and finishing blows kick the camera a little
        if (big) this.shake = Math.max(this.shake, 0.14);
        if (msg.x != null) this.spawnSkillFx(msg.skillId, msg.x, msg.y || 1, msg.z || 0);
        // other players' attacks (ours already played the instant we pressed the key)
        const caster = this.playerMeshes.get(msg.casterId);
        if (caster && msg.casterId !== this.localId) {
          const style = triggerAttack(caster, msg.skillId, this.clock.elapsedTime);
          const to = msg.x != null ? new THREE.Vector3(msg.x, msg.y || 1, msg.z || 0) : null;
          this.spawnAttackFx(style, msg.skillId, caster.position, caster.userData.yaw ?? caster.rotation.y, to);
        }
        // mobs lunge at whoever they hit
        const mobCaster = this.mobMeshes.get(msg.casterId);
        if (mobCaster) {
          mobCaster.userData.lunge = 0.32;
          const victim = msg.events[0] && this.playerMeshes.get(msg.events[0].targetId);
          if (victim) mobCaster.rotation.y = Math.atan2(victim.position.x - mobCaster.position.x, victim.position.z - mobCaster.position.z);
          if (msg.events.some((e) => e.targetId === this.localId)) this.shake = 0.18;
        }
      }
    );

    // Positions arrive here, not in the synced state, and only for what is near us. They are written
    // onto the state's player and mob objects so everything that reads p.x keeps working; `near` marks what is in view.
    const byNid = new Map<number, any>();
    const mobByNid = new Map<number, any>();
    this.drops.clear();
    room.onMessage("pos", (msg: PosMessage) => {
      const players = (room.state as any).players;
      const find = (nid: number) => {
        let p = byNid.get(nid);
        if (!p || players?.get(p.id) !== p) {
          byNid.clear();
          players?.forEach((q: any) => byNid.set(q.nid, q));
          p = byNid.get(nid);
        }
        return p;
      };
      const mobs = (room.state as any).mobs;
      const findMob = (nid: number) => {
        if (!mobByNid.has(nid)) mobs?.forEach((q: any) => mobByNid.set(q.nid, q));
        return mobByNid.get(nid);
      };
      const mm = msg.m ?? [];
      for (let i = 0; i < mm.length; i += MOB_STRIDE) {
        const u = unpackMob(mm, i);
        const m = findMob(u.nid);
        if (!m) continue;
        m.x = u.x;
        m.y = u.y;
        m.z = u.z;
        m.hp = u.hp;
        m.near = true;
      }
      for (const nid of msg.mg ?? []) {
        const m = findMob(nid);
        if (m) m.near = false;
      }
      for (const [id, itemId, qty, x, y, z] of msg.d ?? []) this.drops.set(id, { itemId, qty, x, y, z });
      for (const id of msg.dg ?? []) this.drops.delete(id);

            const pp = msg.p ?? [];
      for (let i = 0; i < pp.length; i += POS_STRIDE) {
        const u = unpackPos(pp, i);
        const p = find(u.nid);
        if (!p) continue;
        p.x = u.x;
        p.y = u.y;
        p.z = u.z;
        p.yaw = u.yaw;
        p.anim = u.anim;
        p.near = true;
        // our own position arrives here, not in the room state, and a quiet room may send no state at all
        if (p.id === this.localId) this.placeLocal(p);
      }
      for (const nid of msg.g ?? []) {
        const p = find(nid);
        if (p) p.near = false;
      }
      // Positions, mob health and who is in view all arrive here, not in the room state, and a quiet
      // room sends no state change at all: apply them to what is drawn now.
      this.syncFromState();
    });

    room.onMessage("knockback", (msg: { x: number; z: number; ms: number }) => {
      const dur = Math.max(0.08, msg.ms / 1000);
      // linear fade: the distance covered is half the starting speed times the time
      this.knock = { vx: (msg.x * 2) / dur, vz: (msg.z * 2) / dur, t: dur, dur };
      if (this.onGround) {
        this.velocity.y = 4.2;
        this.onGround = false;
      }
      this.shake = Math.max(this.shake, 0.28);
      this.hurt = 1;
    });

    room.onMessage("telegraph", (msg) => this.spawnTelegraph(msg));
    useStore.getState().setRaid(null);
    room.onMessage("raid", (msg: RaidStatus) => useStore.getState().setRaid(msg));
    room.onMessage("raid_clear", (msg: RaidRecap) => {
      useStore.getState().setDead(false);
      useStore.getState().setRaidRecap(msg);
    });

    room.onMessage("voxel", (msg: { x: number; y: number; z: number; id: number }) => {
      if (!this.map) return;
      const { x, y, z, id } = msg;
      const s = this.map.size;
      if (x < 0 || y < 0 || z < 0 || x >= s.x || y >= s.y || z >= s.z) return;
      this.map.voxels[y * s.x * s.z + z * s.x + x] = id;
      this.rebuildTerrain();
      this.buildMinimapBase();
    });

    // several blocks at once (a dungeon seal coming down): one rebuild for the lot
    room.onMessage("voxels", (msg: { changes: { x: number; y: number; z: number; id: number }[] }) => {
      if (!this.map) return;
      const s = this.map.size;
      for (const { x, y, z, id } of msg.changes ?? []) {
        if (x < 0 || y < 0 || z < 0 || x >= s.x || y >= s.y || z >= s.z) continue;
        this.map.voxels[y * s.x * s.z + z * s.x + x] = id;
      }
      this.rebuildTerrain();
      this.buildMinimapBase();
    });

    room.onMessage("race", (msg: RaceStatus) => {
      useStore.getState().setRace(msg);
      this.raceSlots.clear();
      this.raceSpun.clear();
      for (const r of msg.racers) {
        this.raceSlots.set(r.id, r.slot);
        if (r.spun) this.raceSpun.add(r.id);
      }
    });
    room.onMessage("race_place", (msg: { x: number; y: number; z: number; yaw: number }) => {
      this.localPos.set(msg.x, msg.y + 0.05, msg.z);
      this.kart.place(msg.x, msg.z, msg.yaw);
      this.facing = msg.yaw;
      this.yaw = msg.yaw + Math.PI;
    });
    room.onMessage("race_fx", (msg: { kind: string; id: string; by?: string; item?: RaceItemId; place?: number }) => this.onRaceFx(msg));
    room.onMessage("race_results", (msg: RaceResults) => useStore.getState().setRaceResults(msg));
    room.onMessage("race_open", (msg: { trackId: RaceMapId }) => useStore.getState().setRallyOpen(msg.trackId));
    room.onMessage("race_info", (msg: { board: RaceBoard | null; queue: RaceQueueInfo | null }) => useStore.getState().setRaceInfo(msg.board, msg.queue ?? undefined));
    room.onMessage("race_queue", (msg: RaceQueueInfo) => useStore.getState().setRaceInfo(undefined, msg));

    room.onMessage("transfer", async (msg: { mapId: MapId; housingOwnerId?: string; channel?: number; atSpawn?: boolean; raceId?: string }) => {
      const { token: t, selectedCharacterId } = useStore.getState();
      if (!t || !selectedCharacterId) return;
      // arriving through a gate puts you at that gate; a revive puts you at the map's own spawn
      try {
        await this.connect(t, selectedCharacterId, msg.mapId, msg.housingOwnerId, msg.atSpawn ? undefined : mapId, msg.channel, msg.raceId);
      } catch (err) {
        // the door shut while we were on the way (a home locked, a room gone): land in town, not nowhere
        const why = err instanceof Error && err.message ? err.message : "You couldn't get there.";
        useStore.getState().showToast(why);
        // a race that left without us: back beside the marshal we signed up with
        if (msg.raceId) await this.connect(t, selectedCharacterId, mapId, undefined, msg.mapId);
        else await this.connect(t, selectedCharacterId, "solhaven");
      }
    });
    room.onMessage("home_info", (msg: HomeInfo) => useStore.getState().setHome(msg));
    room.onMessage("home_invite", (msg: { ownerId: string; from: string }) => {
      useStore.getState().setHomeInvite(msg);
      useStore.getState().pushChat({ channel: "system", from: "Home", text: `${msg.from} invited you to their home.`, at: Date.now() });
    });

    room.onMessage("progress", (msg) => {
      const progress = normalizeProgress(msg);
      useStore.getState().setProgress(progress);
      void this.syncWornDesign(progress.design);
    });
    room.onMessage("lfg", (msg) => useStore.getState().setLfg(msg.listings || []));
    room.onMessage("party_invite", (msg) => {
      useStore.getState().setPartyInvite(msg.from);
      useStore.getState().showToast(`${msg.from} invited you to a party`);
      useStore.getState().pushChat({ channel: "system", from: "Party", text: `${msg.from} invited you. Press P to accept.`, at: Date.now() });
      (this as any)._pendingParty = true;
    });
    room.onMessage("party_update", (msg) => {
      useStore.getState().setParty(msg.party ?? null);
      // joined some party: any invite still on screen is answered
      if (msg.party) {
        useStore.getState().setPartyInvite(null);
        (this as any)._pendingParty = false;
      }
    });
    room.onMessage("bounty_board", () => useStore.getState().setBountyOpen(true));
    room.onMessage("achievement", (msg: { id: string }) => {
      const d = ACHIEVEMENTS[msg.id];
      if (!d) return;
      useStore.getState().showAchievement(d.id);
      useStore.getState().pushChat({ channel: "system", from: "Achievement", text: `${d.title}: ${d.description}. +${d.shards} shards, and a new title to wear.`, at: Date.now() });
    });
    room.onMessage("calendar_claimed", (msg: { day: number; text: string }) => {
      useStore.getState().showToast(`Day ${msg.day} reward: ${msg.text}`);
      useStore.getState().pushChat({ channel: "system", from: "Daily reward", text: `Day ${msg.day}: ${msg.text}`, at: Date.now() });
    });
    room.onMessage("invite_reward", (msg: { text: string }) => {
      useStore.getState().showToast(msg.text);
      useStore.getState().pushChat({ channel: "system", from: "Invite", text: msg.text, at: Date.now() });
    });
    room.onMessage("bounty_done", (msg: { label: string }) => {
      useStore.getState().showToast(`Bounty complete: ${msg.label}. Claim it from Warden Pell.`);
      useStore.getState().pushChat({ channel: "system", from: "Bounty", text: `${msg.label}: done. Hand it in at the board in Solhaven.`, at: Date.now() });
    });
    room.onMessage("party_ask", (msg) => {
      useStore.getState().setPartyAsk({ ...msg, at: Date.now() });
      useStore.getState().showToast(`${msg.from} wants to join your party. Open Party (O) to invite them.`);
    });
    room.onMessage("guild", (msg) => useStore.getState().setGuild(msg.guild ?? null));
    room.onMessage("guild_invite", (msg: { guildName: string; from: string }) => {
      useStore.getState().setGuildInvite(msg);
      useStore.getState().showToast(`${msg.from} invited you to ${msg.guildName}`);
      useStore.getState().pushChat({ channel: "system", from: "Guild", text: `${msg.from} invited you to join ${msg.guildName}. Press G to answer.`, at: Date.now() });
    });
    room.onMessage("player_death", (msg) => {
      if (msg.sessionId === this.localId) useStore.getState().setDead(true);
    });
    room.onMessage("levelup", (msg) => {
      if (msg.sessionId === this.localId) {
        useStore.getState().pushChat({ channel: "system", from: "System", text: `Level up! You are now level ${msg.level}.`, at: Date.now() });
        useStore.getState().showToast(`Level ${msg.level}!`);
        const me = (room.state as any).players?.get(this.localId);
        const gained = me ? skillsUnlockedAt(me.classId as ClassId, msg.level) : [];
        if (gained.length) {
          useStore.getState().showUnlocked(gained.map((g) => g.id));
          for (const g of gained)
            useStore.getState().pushChat({ channel: "system", from: "System", text: `New skill unlocked: ${g.name}.`, at: Date.now() });
        }
        this.spawnSkillFx("levelup", this.localPos.x, this.localPos.y + 1, this.localPos.z);
      }
    });

    room.onStateChange(() => this.syncFromState());

    if (!this.running) {
      this.running = true;
      this.clock.start();
      this.loop();
    }
  }

  send(msg: ClientMessage) {
    this.room?.send("msg", msg);
  }

  /** Stand where the server has us: on arrival, and whenever we have drifted too far from it. */
  private placeLocal(p: { x: number; y: number; z: number; yaw?: number }) {
    // a kart runs well ahead of the server's last word on it, so it is given far more rope
    const first = this.localPos.lengthSq() === 0;
    if (!first && this.localPos.distanceTo(new THREE.Vector3(p.x, p.y, p.z)) <= (this.raceLayout ? 12 : 3)) return;
    this.localPos.set(p.x, p.y, p.z);
    this.velocity.set(0, 0, 0);
    if (this.raceLayout) {
      const heading = first ? (p.yaw ?? 0) : this.kart.heading;
      this.kart.place(p.x, p.z, heading);
      if (first) {
        this.facing = heading;
        this.yaw = heading + Math.PI;
      }
      return;
    }
    this.faceMarshal();
    this.faceOpenSpace();
  }

  /**
   * Back from a race you stand beside the Rally Marshal, whose flag would otherwise hang in
   * front of the lens: put the camera on your far side from them, looking at you both.
   */
  private faceMarshal() {
    if (!this.backFromRace || this.localPos.lengthSq() === 0) return;
    let done = false;
    (this.room?.state as any)?.npcs?.forEach((n: any) => {
      if (done || n.role !== "race") return;
      this.yaw = Math.atan2(this.localPos.x - n.x, this.localPos.z - n.z);
      this.facing = this.yaw + Math.PI;
      done = true;
    });
    if (!done) return;
    this.backFromRace = false;
    this.faceOpenSpace();
  }

  /** Arriving on a track, or leaving one: set the road furniture up, or clear it away. */
  private enterRace(trackId: RaceMapId | null) {
    const store = useStore.getState();
    store.setRace(null);
    store.setRaceResults(null);
    this.raceSlots.clear();
    this.raceSpun.clear();
    this.raceBoostUntil = this.raceSpinUntil = this.raceDriftAt = 0;
    this.raceWrong = false;
    this.kartBoosting = false;
    this.kart.place(0, 0, 0);
    this.raceScene.clear();
    this.raceLayout = trackId ? trackLayout(trackId) : null;
    this.camera.fov = BASE_FOV;
    this.camera.updateProjectionMatrix();
    if (!trackId || !this.raceLayout) return;
    store.setRallyOpen(null);
    store.setDialogue(null);
    this.raceRoad = new Set(raceRoadBlocks(trackId));
    this.raceScene.build(this.raceLayout);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const q of this.raceLayout.path) {
      x0 = Math.min(x0, q.x);
      x1 = Math.max(x1, q.x);
      z0 = Math.min(z0, q.z);
      z1 = Math.max(z1, q.z);
    }
    this.raceMid = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
  }

  private onRaceFx(msg: { kind: string; id: string; by?: string; item?: RaceItemId; place?: number }) {
    const store = useStore.getState();
    const mine = msg.id === this.localId;
    const nameOf = (id?: string) => store.race?.racers.find((r) => r.id === id)?.name;
    const item = msg.item ? RACE_ITEMS[msg.item].name : "";
    if (msg.kind === "pickup" && mine) raceBlip("item");
    else if (msg.kind === "use" && mine) raceBlip(msg.item === "spark" ? "boost" : "item");
    else if (msg.kind === "hit") {
      if (mine) {
        this.raceSpinUntil = Date.now() + store.raceSkew + SPIN_MS;
        this.raceBoostUntil = 0;
        this.shake = Math.max(this.shake, 0.25);
        raceBlip("hit");
        const by = msg.by && msg.by !== this.localId ? nameOf(msg.by) : null;
        store.showToast(by ? `${by}'s ${item} got you!` : `You hit a ${item}!`);
      } else if (msg.by === this.localId) store.showToast(`Your ${item} got ${nameOf(msg.id) ?? "someone"}!`);
    } else if (msg.kind === "ward" && mine) store.showToast("Your Bubble Ward took the hit!");
    else if (msg.kind === "finish" && mine) raceBlip("finish");
  }

  /** Use the item in hand, or put the kart back on the road. */
  raceAction(action: "item" | "reset" | "exit") {
    if (!this.raceLayout) return;
    this.send({ type: action === "item" ? "race_item" : action === "reset" ? "race_reset" : "race_exit" });
  }

  private syncFromState() {
    if (!this.room) return;
    const state = this.room.state as any;

    const seenPlayers = new Set<string>();
    state.players?.forEach((p: any, id: string) => {
      // out of view, or no position heard yet: not drawn. The mesh comes back when they do.
      if (!p.near) return;
      seenPlayers.add(id);
      let mesh = this.playerMeshes.get(id);
      // different gear means a different model, a different guild a different tag: rebuild
      const o = id === this.localId ? this.tryOn?.outfit : undefined;
      const dress = { weapon: p.weapon ?? "", head: o?.head ?? p.head ?? "", chest: o?.chest ?? p.chest ?? "", legs: o?.legs ?? p.legs ?? "" };
      const gear = `${dress.weapon}|${dress.head}|${dress.chest}|${dress.legs}`;
      if (mesh && (mesh.userData.gear !== gear || mesh.userData.guild !== (p.guild ?? "") || mesh.userData.honor !== (p.honor ?? ""))) {
        this.entityGroup.remove(mesh);
        this.playerMeshes.delete(id);
        mesh = undefined;
      }
      if (!mesh) {
        mesh = createCharacterMesh({
          ...dress,
          classId: p.classId as ClassId,
          skin: p.skin,
          hair: p.hair,
          hairColor: p.hairColor,
          eyes: p.eyes,
          outfit: p.outfit,
          name: p.name,
          title: p.guild || undefined,
          honor: p.honor || undefined,
          tagStyle: id === this.localId ? "self" : "player",
        });
        mesh.userData.gear = gear;
        mesh.userData.guild = p.guild ?? "";
        mesh.userData.honor = p.honor ?? "";
        this.playerMeshes.set(id, mesh);
        this.entityGroup.add(mesh);
        mesh.position.set(p.x, p.y, p.z);
        if (id === this.localId) this.dressLocal();
      }
      if (id === this.localId) {
        this.placeLocal(p);
        useStore.getState().setDead(!!p.dead);
      }
      mesh.userData.mountId = p.mount || "";
      mesh.userData.aura = p.aura || "";
      mesh.userData.target = new THREE.Vector3(p.x, p.y + (p.mount ? rideHeight(p.mount) : 0), p.z);
      mesh.userData.yaw = p.yaw;
      mesh.userData.anim = p.anim;
    });
    for (const [id, mesh] of this.playerMeshes) {
      if (!id.startsWith("npc_") && !seenPlayers.has(id)) {
        this.festive.syncAura(id, "", null);
        this.entityGroup.remove(mesh);
        this.playerMeshes.delete(id);
        const mount = this.mountMeshes.get(id);
        if (mount) {
          this.entityGroup.remove(mount);
          this.mountMeshes.delete(id);
        }
      }
    }

    state.mobs?.forEach((m: any, id: string) => {
      let mesh = this.mobMeshes.get(id);
      if (!m.near) {
        // out of view: we are not told where it is, so it is not drawn
        if (mesh) mesh.visible = false;
        return;
      }
      if (!mesh) {
        mesh = createMobMesh(m.type, m.isBoss, m.isElite);
        mesh.position.set(m.x, m.y, m.z);
        // already dead when first seen: no death to play
        if (!m.alive) mesh.visible = false;
        const tag = makeNameTag(mobName(m.type), { style: m.isBoss ? "boss" : "mob", level: m.level, hpBar: true });
        tag.position.y = mesh.userData.tagY ?? (m.isBoss ? 3.3 : m.type === "sunveil_brute" ? 1.9 : 1.35) * (m.isElite ? 1.25 : 1);
        mesh.add(tag);
        mesh.userData.tag = tag;
        this.mobMeshes.set(id, mesh);
        this.entityGroup.add(mesh);
      }
      if (m.alive) {
        mesh.visible = true;
        mesh.userData.dying = undefined;
      } else if (mesh.visible && mesh.userData.dying === undefined && !mesh.userData.gone) {
        // killed: stay up long enough to be knocked flat, then go
        mesh.userData.dying = DEATH_POP;
      } else if (mesh.userData.dying === undefined) mesh.visible = false;
      if (m.alive) mesh.userData.gone = false;
      mesh.userData.target = new THREE.Vector3(m.x, m.y, m.z);
      const frac = m.maxHp ? m.hp / m.maxHp : 1;
      if (mesh.userData.hpFrac !== frac) {
        mesh.userData.hpFrac = frac;
        (mesh.userData.tag as THREE.Sprite).userData.setHp?.(frac);
      }
    });

    const seenDrops = new Set<string>();
    this.drops.forEach((d, id) => {
      seenDrops.add(id);
      if (!this.dropMeshes.has(id)) {
        const g = makeDrop();
        g.position.set(d.x, d.y, d.z);
        this.dropMeshes.set(id, g);
        this.entityGroup.add(g);
      }
    });
    for (const [id, mesh] of this.dropMeshes) {
      if (!seenDrops.has(id)) {
        this.entityGroup.remove(mesh);
        this.dropMeshes.delete(id);
      }
    }

    state.nodes?.forEach((n: any, id: string) => {
      let g = this.nodeMeshes.get(id);
      if (!g) {
        g = isFishingSpot(n.type) ? makeFishingSpot(n.type) : makeOreNode(n.type, id);
        g.position.set(n.x, n.y, n.z);
        this.nodeMeshes.set(id, g);
        this.entityGroup.add(g);
      }
      if (g.userData.ready !== n.ready) {
        // a vein that just came back gets a small pop so it is noticed
        if (n.ready && g.userData.ready === false) g.userData.pop = 0.35;
        g.userData.ready = n.ready;
        (g.userData.ore as THREE.Object3D).visible = n.ready;
        (g.userData.tag as THREE.Object3D).visible = n.ready;
      }
    });

    if (state.npcs) {
      for (let i = 0; i < state.npcs.length; i++) {
        const n = state.npcs[i];
        const key = `npc_${n.id}`;
        // the apprentice moves when the forge station does
        const placed = this.playerMeshes.get(key);
        if (placed && (placed.position.x !== n.x || placed.position.y !== n.y || placed.position.z !== n.z)) placed.position.set(n.x, n.y, n.z);
        if (!this.playerMeshes.has(key)) {
          // Nan Holly wears the Yulekeeper set she hands out
          const yule = n.role === "yule" ? { head: "yule_cap", chest: "yule_tunic", legs: "yule_leggings", weapon: "" } : {};
          const mesh = createCharacterMesh({
            ...yule,
            classId: n.role === "vendor" || n.role === "angler" ? "pathfinder" : n.role === "dungeon" ? "embermage" : "bladewarden",
            skin: i % 3,
            hair: (i * 2 + 1) % 6,
            hairColor: (i * 3 + 2) % 8,
            eyes: 0,
            outfit: (i + 3) % 6,
            name: n.name,
            title: n.role === "vendor" ? "Merchant" : n.role === "dungeon" ? "Dungeon Board" : n.role === "bounty" ? "Bounty Board" : n.role === "smith" ? "Smith" : n.role === "assistant" ? "Apprentice" : n.role === "cores" ? "Core Keeper" : n.role === "yule" ? "Yulekeeper" : n.role === "angler" ? "Tackle Shop" : n.role === "derby" ? "Coral Derby" : n.role === "race" ? "Rally Marshal" : "Guide",
            tagStyle: "npc",
          });
          mesh.position.set(n.x, n.y, n.z);
          mesh.userData.npc = true;
          mesh.userData.npcId = n.id;
          const quest = makeQuestMarker();
          quest.position.y = 2.5;
          // a label like the name tags: photo mode hides them together
          quest.traverse((o) => o.layers.set(TAG_LAYER));
          mesh.add(quest);
          mesh.userData.marker = quest;
          this.playerMeshes.set(key, mesh);
          this.entityGroup.add(mesh);
        }
      }
      // a seasonal NPC can pack up while the room stays open
      for (const [key, mesh] of this.playerMeshes) {
        if (!key.startsWith("npc_")) continue;
        let present = false;
        for (let i = 0; i < state.npcs.length && !present; i++) present = `npc_${state.npcs[i].id}` === key;
        if (present) continue;
        this.entityGroup.remove(mesh);
        this.playerMeshes.delete(key);
      }
    }

    if (state.portals && this.portalGroup.children.length !== state.portals.length) {
      this.portalGroup.clear();
      for (let i = 0; i < state.portals.length; i++) {
        const p = state.portals[i];
        const g = makePortal(p.label, p.radius);
        g.position.set(p.x, p.y, p.z);
        this.portalGroup.add(g);
      }
    }
  }

  /* ------------------------------------------------------------------ loop */

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.clock.elapsedTime;
    this.frame++;
    this.frameDt = dt;
    terrainUniforms.uTime.value = t;
    this.updatePad(dt);
    this.updateLocal(dt);
    this.updateEntities(dt, t);
    this.updateCamera(dt);
    this.updateFloaters(dt);
    this.updateBuildAim();
    this.updateHurt(dt);
    this.updateAmbient(t);
    if (this.raceLayout) this.raceScene.update(useStore.getState().race, t, dt, Date.now() + useStore.getState().raceSkew, this.playerMeshes);
    this.festive.update(dt, t, this.localPos, Date.now() + this.clockOffset);
    if (this.frame % 2 === 0) this.drawMinimap();
    this.composer.render();
  };

  /** Keep the mount model under a rider in step with their `mount` state. */
  private syncMount(id: string, rider: THREE.Group, t: number) {
    const want = (rider.userData.mountId as string) || "";
    // every kart on the grid is its slot's colour
    const slot = this.raceSlots.get(id) ?? 0;
    const key = want === RACE_KART ? `${want}#${slot}` : want;
    const vehicle = isVehicle(want);
    let mount = this.mountMeshes.get(id);
    if (mount && mount.userData.mountId !== key) {
      this.entityGroup.remove(mount);
      this.mountMeshes.delete(id);
      mount = undefined;
    }
    const def = MOUNTS[want];
    if (!def) return;
    if (!mount) {
      mount =
        def.model === "kart" || def.model === "car"
          ? createVehicleMesh(want === RACE_KART ? KART_COLORS[slot % KART_COLORS.length] : def.color, def.accent, def.model)
          : createMountMesh(def.color, def.accent, def.model);
      mount.userData.mountId = key;
      mount.userData.last = rider.position.clone();
      this.mountMeshes.set(id, mount);
      this.entityGroup.add(mount);
    }
    const last = mount.userData.last as THREE.Vector3;
    const speed = Math.hypot(rider.position.x - last.x, rider.position.z - last.z);
    last.copy(rider.position);
    mount.userData.moving = THREE.MathUtils.lerp(mount.userData.moving ?? 0, speed > 0.01 ? 1 : 0, 0.2);
    mount.position.set(rider.position.x, rider.position.y - rideHeight(want), rider.position.z);
    const turned = Math.atan2(Math.sin(rider.rotation.y - (mount.rotation.y as number)), Math.cos(rider.rotation.y - mount.rotation.y));
    mount.rotation.y = rider.rotation.y;
    mount.visible = rider.visible;
    if (!vehicle) return animateMount(mount, mount.userData.moving, t);
    const dt = this.frameDt;
    if (id === this.localId && this.raceLayout)
      animateVehicle(mount, { moved: this.kart.moved, steer: this.kart.steer, drift: this.kart.drift, charge: this.kart.charge, boosting: this.kartBoosting }, t, dt);
    else animateVehicle(mount, { moved: speed, steer: Math.max(-1, Math.min(1, -turned / Math.max(dt, 0.001) / 2.3)), drift: 0, charge: 0, boosting: !!this.raceLayout && speed / Math.max(dt, 0.001) > 16.5 }, t, dt);
  }

  acceptParty() {
    this.send({ type: "party_accept" });
    (this as any)._pendingParty = false;
    useStore.getState().setPartyInvite(null);
  }

  /* ------------------------------------------------------------ photo mode */

  /** While set, the camera flies free of the character, aimed at this point. */
  photo: { target: THREE.Vector3 } | null = null;
  private photoRestore: { distance: number; pitch: number } | null = null;

  setPhotoMode(on: boolean) {
    if (on === !!this.photo) return;
    if (on) {
      this.photo = { target: this.localPos.clone().add(new THREE.Vector3(0, 1.3, 0)) };
      this.photoRestore = { distance: this.distance, pitch: this.pitch };
      this.distance = this.camDistance;
    } else {
      this.photo = null;
      if (this.photoRestore) {
        this.distance = this.photoRestore.distance;
        this.pitch = this.photoRestore.pitch;
      }
      this.camera.layers.enable(TAG_LAYER);
    }
  }

  /** Show or hide every name tag and label. */
  setPhotoTags(show: boolean) {
    if (show) this.camera.layers.enable(TAG_LAYER);
    else this.camera.layers.disable(TAG_LAYER);
  }

  /** Draw a frame now and copy it out before the browser clears the drawing buffer. */
  capturePhoto(): HTMLCanvasElement {
    this.composer.render();
    const out = document.createElement("canvas");
    out.width = this.canvas.width;
    out.height = this.canvas.height;
    out.getContext("2d")!.drawImage(this.canvas, 0, 0);
    return out;
  }

  private get zoomRange(): [number, number] {
    return this.photo ? [1.2, 32] : [4, 20];
  }
  private get pitchRange(): [number, number] {
    return this.photo ? [-0.45, 1.5] : [0.12, 1.25];
  }
  private zoomTo(d: number) {
    const [lo, hi] = this.zoomRange;
    this.distance = Math.max(lo, Math.min(hi, d));
  }
  private pitchTo(p: number) {
    const [lo, hi] = this.pitchRange;
    this.pitch = Math.max(lo, Math.min(hi, p));
  }

  /* --------------------------------------------------------------- try on */

  /** Cash shop cosmetics shown on our own character only. Nobody else sees them, and nothing is bought. */
  private tryOn: { outfit?: { head: string; chest: string; legs: string }; mountId?: string; aura?: string } | null = null;
  private tryOnRestore: { yaw: number; distance: number; pitch: number } | null = null;
  private tryOnSpin = 0;

  setTryOn(ids: string[] | null) {
    const defs = (ids ?? []).map((id) => COSMETICS[id]).filter(Boolean);
    if (!defs.length) {
      if (!this.tryOn) return;
      this.tryOn = null;
      if (this.tryOnRestore) Object.assign(this, { yaw: this.tryOnRestore.yaw, distance: this.tryOnRestore.distance, pitch: this.tryOnRestore.pitch });
      this.tryOnRestore = null;
    } else {
      this.tryOn = {
        outfit: defs.find((d) => d.outfit)?.outfit,
        mountId: defs.find((d) => d.mountId)?.mountId,
        aura: defs.find((d) => d.kind === "aura")?.id,
      };
      if (!this.tryOnRestore) {
        this.tryOnRestore = { yaw: this.yaw, distance: this.distance, pitch: this.pitch };
        this.tryOnSpin = this.facing;
      }
      // swing round to the front, close in, a little above
      this.yaw = this.facing;
      this.distance = this.tryOn.mountId ? 7.5 : 5.5;
      this.pitch = 0.28;
    }
    this.syncFromState();
  }

  /** Get on the first mount the character knows, or off the one they are riding. */
  toggleMount() {
    const me = (this.room?.state as any)?.players?.get(this.localId);
    if (!me || me.dead) return;
    const store = useStore.getState();
    if (me.mount) return this.send({ type: "mount", mountId: null });
    // the cash shop mount this character has picked, or else the first one it has learned
    const picked = store.cash.worn.mount && store.cash.owned.includes(store.cash.worn.mount) ? COSMETICS[store.cash.worn.mount]?.mountId : undefined;
    // one chosen in the Rally window comes first of all
    const fav = store.progress.favMount && store.progress.mounts.includes(store.progress.favMount) ? store.progress.favMount : undefined;
    const mountId = fav ?? picked ?? store.progress.mounts.find((m) => !MOUNTS[m]?.raceOnly);
    if (!mountId) return store.showToast("You don't have a mount yet");
    // a bought mount can be ridden from level 1, and so can the car a hundred wins earned
    if (!(picked && !fav) && mountId !== RACE_MOUNT && me.level < MOUNT_LEVEL) return store.showToast(`Riding requires level ${MOUNT_LEVEL}`);
    this.send({ type: "mount", mountId });
  }

  private updateEntities(dt: number, t: number) {
    const k = 1 - Math.pow(0.0005, dt);
    for (const [id, mesh] of this.playerMeshes) {
      const trying = id === this.localId ? this.tryOn : null;
      if (trying?.mountId) mesh.userData.mountId = trying.mountId;
      const riding = !mesh.userData.npc && !!mesh.userData.mountId;
      if (!mesh.userData.npc) this.festive.syncAura(id, trying?.aura ?? mesh.userData.aura ?? "", mesh);
      if (id === this.localId) {
        mesh.position.copy(this.localPos);
        if (riding) mesh.position.y += rideHeight(mesh.userData.mountId);
        // trying something on, the character turns slowly on the spot to show every side
        const moving = Math.hypot(this.velocity.x, this.velocity.z) > 0.1;
        if (trying && !moving) mesh.rotation.y = this.tryOnSpin += dt * 0.6;
        else if (this.raceLayout) mesh.rotation.y = this.facing;
        else {
          mesh.rotation.y = lerpAngle(mesh.rotation.y, this.facing, 1 - Math.pow(0.0001, dt));
          this.tryOnSpin = mesh.rotation.y;
        }
        // the mount does the running; the rider sits still
        const casting = useStore.getState().work?.kind === "fish" && !moving;
        mesh.userData.fishBite = casting && !!useStore.getState().work?.bite;
        animateCharacter(mesh, casting ? ANIM_FISHING : mesh.userData.anim >= 3 && mesh.userData.anim !== ANIM_FISHING ? mesh.userData.anim : moving && !riding ? 1 : 0, t);
      } else if (mesh.userData.npc) {
        animateCharacter(mesh, 0, t + mesh.position.x);
        const marker = mesh.userData.marker as THREE.Object3D;
        marker.position.y = 2.45 + Math.sin(t * 2.4) * 0.08;
        // "!" = has a quest for you, "?" = ready to hand in (grey while still in progress)
        const store = useStore.getState();
        const status = npcQuest(mesh.userData.npcId, store.quests, this.getLocalVitals().level, store.inventory, Date.now() + this.clockOffset).status;
        for (const c of marker.children) c.visible = c.name === status;
        marker.visible = !!status;
        // face the player when nearby
        const d = mesh.position.distanceTo(this.localPos);
        if (d < 6) {
          const a = Math.atan2(this.localPos.x - mesh.position.x, this.localPos.z - mesh.position.z);
          mesh.rotation.y = lerpAngle(mesh.rotation.y, a, k);
        }
      } else if (mesh.userData.target) {
        mesh.position.lerp(mesh.userData.target, k);
        // a racer who has been hit spins on the spot until they are let go
        if (this.raceSpun.has(id)) mesh.rotation.y += dt * 15;
        else mesh.rotation.y = lerpAngle(mesh.rotation.y, mesh.userData.yaw ?? 0, k);
        const a = mesh.userData.anim === 2 ? 0 : (mesh.userData.anim ?? 0);
        animateCharacter(mesh, riding && a === 1 ? 0 : a, t);
      }
      if (mesh.userData.npc) continue;
      if (riding && isVehicle(mesh.userData.mountId)) poseDriver(mesh, id === this.localId && this.raceLayout ? this.kart.steer : 0);
      // after the rider has moved, so a fast kart is never a frame behind its driver
      this.syncMount(id, mesh, t);
    }
    for (const mesh of this.mobMeshes.values()) {
      if (!mesh.visible || !mesh.userData.target) continue;
      const hit = mesh.userData.hit as MobHit | undefined;
      // hit-stop: for a blink after a heavy blow the mob hangs where it was struck
      if (hit && hit.stop > 0) {
        hit.stop -= dt;
        continue;
      }
      const target = mesh.userData.target as THREE.Vector3;
      const dx = target.x - mesh.position.x;
      const dz = target.z - mesh.position.z;
      const dying = mesh.userData.dying as number | undefined;
      if (dying === undefined && dx * dx + dz * dz > 0.0004) mesh.rotation.y = lerpAngle(mesh.rotation.y, Math.atan2(dx, dz), k);
      mesh.position.lerp(target, k);
      const body = mesh.userData.body as THREE.Object3D | undefined;
      if (!body) continue;
      const lunge = (mesh.userData.lunge as number) ?? 0;
      if (lunge > 0) mesh.userData.lunge = lunge - dt;
      const rig = mesh.userData.rig as MobRig | undefined;
      const walking = dx * dx + dz * dz > 0.0004;
      // eased, so limbs don't snap still the moment it stops
      const moving = (mesh.userData.moving = THREE.MathUtils.lerp((mesh.userData.moving as number) ?? 0, walking && dying === undefined ? 1 : 0, Math.min(1, dt * 8)));
      const gait = rig?.gait ?? "hop";
      const tp = t + mesh.id;
      // slimes and hares bounce; walkers bob on each step; bugs barely; floaters drift up and down
      const hop =
        dying !== undefined
          ? 0
          : gait === "hop"
            ? Math.abs(Math.sin(tp * 6)) * (walking ? 0.18 : 0.04)
            : gait === "walk"
              ? Math.abs(Math.sin(tp * 9)) * 0.05 * moving + Math.sin(tp * 2) * 0.008
              : gait === "scuttle"
                ? Math.abs(Math.sin(tp * 16)) * 0.015 * moving
                : 0.06 + Math.sin(tp * 2.4) * 0.07;
      if (rig && dying === undefined) animateMobRig(rig, tp, moving, lunge > 0 ? 1 - lunge / 0.32 : 0);
      const bs = mesh.userData.bodyScale as number;
      let sy = gait === "float" ? 1 : 1 - hop * 0.6;
      let sxz = 1;
      let tiltX = 0;
      let tiltZ = 0;
      let offX = 0;
      let offZ = lunge > 0 ? Math.sin((lunge / 0.32) * Math.PI) * 0.7 : 0;
      if (hit) {
        hit.age += dt;
        // a struck spring: snaps in, wobbles once or twice, settles
        const e = Math.exp(-hit.age * 9) * Math.cos(hit.age * 26);
        const st = hit.strength;
        sy *= 1 - 0.32 * st * e;
        sxz = 1 + 0.2 * st * e;
        // lean away from whoever hit it, in the mob's own frame
        const c = Math.cos(mesh.rotation.y);
        const sn = Math.sin(mesh.rotation.y);
        const lx = hit.dirX * c - hit.dirZ * sn;
        const lz = hit.dirX * sn + hit.dirZ * c;
        // the lean is a smooth throw back and recovery, not the wobble, so it reads at any frame rate
        const lean = 0.55 * st * Math.exp(-hit.age * 6) * (1 - Math.exp(-hit.age * 50));
        tiltX = lz * lean;
        tiltZ = -lx * lean;
        const shove = 0.22 * st * Math.exp(-hit.age * 7);
        offX += lx * shove;
        offZ += lz * shove;
        // white for a plain hit, gold for a crit, a hard red on the blow that kills
        const f = Math.max(0, 1 - hit.age / hit.flashFor);
        setMobFlash(mesh, hit.r, hit.g, hit.b, Math.pow(f, 1.5) * hit.flashA);
        if (hit.age > 0.7) {
          setMobFlash(mesh, 0, 0, 0, 0);
          mesh.userData.hit = undefined;
        }
      }
      if (dying !== undefined) {
        // knocked flat: tips over backwards and squashes into the ground, then pops away
        const d = 1 - Math.max(0, dying) / DEATH_POP;
        tiltX -= d * 1.1;
        sy *= 1 - d * 0.55;
        sxz *= 1 + d * 0.25;
        mesh.userData.dying = dying - dt;
        mesh.scale.setScalar(d > 0.75 ? Math.max(0.01, 1 - (d - 0.75) * 4) : 1);
        if (dying - dt <= 0) {
          mesh.visible = false;
          mesh.scale.setScalar(1);
          mesh.userData.dying = undefined;
          mesh.userData.gone = true;
          mesh.userData.hit = undefined;
          setMobFlash(mesh, 0, 0, 0, 0);
        }
      }
      body.position.x = offX;
      body.position.z = offZ;
      body.position.y = mesh.userData.bodyY * (dying !== undefined ? sy : 1) + hop;
      body.scale.set(bs * sxz, bs * sy, bs * sxz);
      body.rotation.x = tiltX;
      body.rotation.z = tiltZ;
    }
    const work = useStore.getState().work;
    this.updateFishing(work, t);
    this.updatePerformances(t);
    for (const [id, g] of this.nodeMeshes) {
      if (g.userData.fishing) {
        // the spot is a post on the bank; the ripples and the float go out on the water. Worked
        // out here, not when the node arrives, because the node can arrive before the map does.
        if (!g.userData.cast && this.map) {
          const c = castPoint(this.map, g.position.x, g.position.z);
          if (c) {
            g.userData.cast = new THREE.Vector3(c.x, c.y, c.z);
            (g.userData.place as (cast: THREE.Vector3) => void)(new THREE.Vector3(c.x, c.y, c.z).sub(g.position));
          }
        }
        (g.userData.rings as THREE.Mesh[]).forEach((ring, i) => {
          const u = (t * 0.45 + i / 3) % 1;
          ring.scale.setScalar(0.3 + u * 1.3);
          (ring.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.55;
        });
        continue;
      }
      const pop = (g.userData.pop as number) || 0;
      if (pop > 0) g.userData.pop = pop - dt;
      // the vein being worked shudders with each swing
      const hit = work?.kind === "gather" && work.nodeId === id ? Math.abs(Math.sin(t * 14)) * 0.04 : 0;
      g.scale.setScalar((g.userData.ready ? 1 : 0.72) + Math.max(0, pop) * 0.6 + hit);
      (g.userData.glint as THREE.Sprite).material.opacity = g.userData.ready ? 0.35 + Math.sin(t * 2.4 + g.position.x) * 0.25 : 0;
    }
    if (work?.kind === "gather") {
      const node = work.nodeId ? this.nodeMeshes.get(work.nodeId) : undefined;
      const self = this.playerMeshes.get(this.localId);
      if (node && self) {
        this.facing = Math.atan2(node.position.x - this.localPos.x, node.position.z - this.localPos.z);
        if (t - this.lastSwing > 0.55) {
          this.lastSwing = t;
          triggerAttack(self, "bw_smash", t);
        }
      }
    }
    for (const g of this.dropMeshes.values()) {
      const gem = g.children[0];
      gem.position.y = 0.55 + Math.sin(t * 3 + g.position.x) * 0.12;
      gem.rotation.y += dt * 2;
    }
    for (const p of this.portalGroup.children) {
      p.children[0].rotation.z += dt * 1.2;
      p.children[1].rotation.z -= dt * 0.8;
    }
  }

  private updateAmbient(t: number) {
    // shadow camera + motes follow the player
    const c = this.localPos;
    this.sun.position.set(c.x + 22, c.y + 40, c.z + 14);
    this.sun.target.position.copy(c);
    this.sky.position.copy(this.camera.position);
    this.motes.position.set(c.x, c.y, c.z);
    const pos = this.motes.geometry.getAttribute("position") as THREE.BufferAttribute;
    const seed = this.motes.geometry.getAttribute("seed") as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const s = seed.getX(i);
      let y = pos.getY(i) + 0.006;
      if (y > 10) y = 0;
      pos.setY(i, y);
      pos.setX(i, pos.getX(i) + Math.sin(t * 0.6 + s) * 0.004);
    }
    pos.needsUpdate = true;
    for (const cl of this.clouds.children) cl.position.x += 0.01;
  }

  private updateLocal(dt: number) {
    if (!this.map || !this.room) return;
    const state = this.room.state as any;
    const me = state.players?.get(this.localId);
    if (!me || me.dead) return;
    // not placed yet: the server has not said where we stand, so there is nothing to walk on
    if (this.localPos.lengthSq() === 0) return;
    const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName ?? "");
    if (this.raceLayout) return this.updateKart(dt, typing, this.raceLayout);
    // the marshal may not have been in the room's state yet when we were first placed
    if (this.backFromRace) this.faceMarshal();

    let ix = 0;
    let iz = 0;
    if (!typing) {
      if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) iz -= 1;
      if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) iz += 1;
      if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) ix -= 1;
      if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) ix += 1;
    }
    ix += this.input.moveX;
    iz += this.input.moveZ;
    // keys give a full push in any direction; a stick pushed part way stays part way
    const len = Math.hypot(ix, iz);
    if (len > 1) {
      ix /= len;
      iz /= len;
    }

    const forward = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    if (this.photo) {
      // the keys and stick fly the camera; Space and Shift raise and lower it. The character stands still.
      const tgt = this.photo.target;
      const sp = 7 * dt;
      tgt.addScaledVector(forward, iz * sp).addScaledVector(right, ix * sp);
      if (!typing && this.keys.has("Space")) tgt.y += sp;
      if (!typing && (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight"))) tgt.y -= sp;
      // on a leash, so a photo is always of somewhere near you
      const off = tgt.clone().sub(this.localPos);
      if (off.length() > 30) tgt.copy(this.localPos).addScaledVector(off.normalize(), 30);
      tgt.y = Math.max(0.5, tgt.y);
      ix = 0;
      iz = 0;
    }
    const move = new THREE.Vector3().addScaledVector(forward, iz).addScaledVector(right, ix).multiplyScalar(PLAYER_SPEED * (MOUNTS[me.mount]?.speedMul ?? 1));

    this.velocity.x = move.x;
    this.velocity.z = move.z;
    if (this.knock) {
      // a bump throws us back over input; it fades out over its duration
      const f = Math.max(0, this.knock.t / this.knock.dur);
      this.velocity.x = move.x * (1 - f) + this.knock.vx * f;
      this.velocity.z = move.z * (1 - f) + this.knock.vz * f;
      this.knock.t -= dt;
      if (this.knock.t <= 0) this.knock = null;
    }
    this.velocity.y -= GRAVITY * dt;
    if (move.lengthSq() > 0.01) this.facing = Math.atan2(move.x, move.z);

    if (this.onGround && !this.photo && !useStore.getState().fishFight && ((this.keys.has("Space") && !typing) || this.input.jump)) {
      this.velocity.y = PLAYER_JUMP_VELOCITY;
      this.onGround = false;
    }

    const next = this.localPos.clone().addScaledVector(this.velocity, dt);
    const feet = Math.floor(this.localPos.y);
    // The body has width: stop a little short of walls so the character (and the camera behind
    // them) never ends up half inside one.
    const R = BODY_RADIUS;
    const map = this.map;
    const solid = (x: number, z: number) => isSolidAt(map, x, feet + 0.5, z) || isSolidAt(map, x, feet + 1.2, z);
    const cx = this.localPos.x;
    const cz = this.localPos.z;
    // already overlapping something (just arrived, or a block was placed): fall back to a point so we can walk out
    const r = solid(cx - R, cz - R) || solid(cx + R, cz - R) || solid(cx - R, cz + R) || solid(cx + R, cz + R) ? 0 : R;
    const ex = next.x + Math.sign(this.velocity.x) * r;
    if (solid(ex, cz) || solid(ex, cz - r * 0.8) || solid(ex, cz + r * 0.8)) {
      next.x = cx;
      this.velocity.x = 0;
    }
    const ez = next.z + Math.sign(this.velocity.z) * r;
    if (solid(next.x, ez) || solid(next.x - r * 0.8, ez) || solid(next.x + r * 0.8, ez)) {
      next.z = cz;
      this.velocity.z = 0;
    }
    // mobs are solid, as the server has them: slide round them, never through
    state.mobs?.forEach((m: any) => {
      if (!m.alive || !m.near || Math.abs(m.y - next.y) > BODY_BLOCK_HEIGHT) return;
      const minD = mobRadius(m.type, m.isBoss, m.isElite) + PLAYER_BODY_RADIUS;
      if (Math.abs(next.x - m.x) > minD + 1 || Math.abs(next.z - m.z) > minD + 1) return;
      const out = pushOutOf(next.x, next.z, m.x, m.z, minD, cx, cz);
      if (out.x === next.x && out.z === next.z) return;
      if (solid(out.x, out.z)) {
        next.x = cx;
        next.z = cz;
      } else {
        next.x = out.x;
        next.z = out.z;
      }
    });
    const foot = Math.floor(next.y - 0.05);
    if (this.velocity.y <= 0 && isSolidAt(this.map, next.x, foot, next.z)) {
      next.y = foot + 1.01;
      this.velocity.y = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }
    if (next.y < -5) next.set(this.map.size.x / 2, 4, this.map.size.z / 2);

    next.x = Math.max(0.5, Math.min(this.map.size.x - 0.5, next.x));
    next.z = Math.max(0.5, Math.min(this.map.size.z - 0.5, next.z));
    this.localPos.copy(next);

    // Tell the server at its own tick rate, and only when something changed. The frame rate is ours alone.
    const nowMs = performance.now();
    const p = this.localPos;
    const key = `${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)},${this.facing.toFixed(2)}`;
    if (key !== this.lastMoveKey && nowMs - this.lastMoveSent >= MOVE_SEND_MS - 4) {
      this.lastMoveSent = nowMs;
      this.lastMoveKey = key;
      this.send({ type: "move", seq: ++this.seq, x: p.x, y: p.y, z: p.z, yaw: this.facing, vx: this.velocity.x, vz: this.velocity.z });
    }

    this.drops.forEach((d, id) => {
      if (this.localPos.distanceTo(new THREE.Vector3(d.x, d.y, d.z)) < 1.8) this.send({ type: "pickup", dropId: id });
    });
  }

  /** Driving on a track: the kart runs here every frame, and the server is told where it has got to. */
  private updateKart(dt: number, typing: boolean, layout: TrackLayout) {
    const map = this.map!;
    const store = useStore.getState();
    const race = store.race;
    const now = Date.now() + store.raceSkew;
    let steer = this.input.moveX;
    let throttle = -this.input.moveZ;
    if (!typing) {
      if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) throttle += 1;
      if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) throttle -= 1;
      if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) steer -= 1;
      if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) steer += 1;
    }
    // on a touch screen the kart drives itself forward: the stick steers, and pulled back it brakes
    if (store.inputMode === "touch") throttle = this.input.moveZ > 0.55 ? -1 : 1;
    steer = Math.max(-1, Math.min(1, steer));
    throttle = Math.max(-1, Math.min(1, throttle));
    const drift = (!typing && this.keys.has("Space")) || this.input.jump;
    const me = race?.racers.find((r) => r.id === this.localId);
    const held = !race || race.phase !== "racing" || now < race.goAt || (me?.finishMs ?? null) !== null;
    const stats = kartStats(store.progress.racing.upgrades);
    const y = layout.groundY;
    const { x: sx, z: sz } = map.size;
    const onRoad = (x: number, z: number) => this.raceRoad.has(map.voxels[(y - 1) * sx * sz + Math.floor(z) * sx + Math.floor(x)]);
    const blocked = (x: number, z: number) => x < 0.5 || z < 0.5 || x > sx - 0.5 || z > sz - 0.5 || isSolidAt(map, x, y + 0.5, z) || !isSolidAt(map, x, y - 0.5, z);
    const spun = Math.max(race?.me.spinUntil ?? 0, this.raceSpinUntil) > now;
    if (spun) this.raceBoostUntil = 0;
    let boosting = !spun && Math.max(race?.me.boostUntil ?? 0, this.raceBoostUntil) > now;
    // a boost pad is felt the moment the wheels touch it; the server sees the same thing a beat later
    if (!held && !spun)
      for (const pad of layout.pads)
        if (Math.hypot(pad.x - this.kart.x, pad.z - this.kart.z) < PAD_RADIUS && this.raceBoostUntil < now + 400) {
          if (!boosting) raceBlip("boost");
          this.raceBoostUntil = now + BOOST_PAD_MS * stats.boostTime;
          boosting = true;
        }
    this.kart.update(dt, { throttle, steer, drift }, { stats, grip: layout.grip, onRoad, blocked, boosting, spun, held });
    if (this.kart.driftBoost && now - this.raceDriftAt >= DRIFT_EVERY_MS) {
      this.raceDriftAt = now;
      this.raceBoostUntil = Math.max(this.raceBoostUntil, now + BOOST_DRIFT_MS * stats.boostTime);
      this.send({ type: "race_drift" });
      raceBlip("boost");
    }
    this.kartBoosting = boosting;
    this.raceWrong = this.raceScene.wrongWay(this.kart.x, this.kart.z, this.kart.heading) && this.kart.speed > 2 && !held;
    this.localPos.set(this.kart.x, y + 0.05, this.kart.z);
    this.velocity.set(Math.sin(this.kart.course) * this.kart.speed, 0, Math.cos(this.kart.course) * this.kart.speed);
    this.onGround = true;
    // the nose swings into a drift, and right round when the kart is spun
    this.facing = spun ? this.kart.heading + ((Math.max(race?.me.spinUntil ?? 0, this.raceSpinUntil) - now) / SPIN_MS) * Math.PI * 4 : this.kart.heading - this.kart.drift * 0.32;

    const nowMs = performance.now();
    const p = this.localPos;
    const key = `${p.x.toFixed(2)},${p.z.toFixed(2)},${this.facing.toFixed(2)}`;
    if (key !== this.lastMoveKey && nowMs - this.lastMoveSent >= MOVE_SEND_MS - 4) {
      this.lastMoveSent = nowMs;
      this.lastMoveKey = key;
      this.send({ type: "move", seq: ++this.seq, x: p.x, y: p.y, z: p.z, yaw: this.facing, vx: this.velocity.x, vz: this.velocity.z });
    }
  }

  /** Behind the kart and a little above, swinging round after it; the view opens out with speed. */
  private updateKartCamera(dt: number) {
    const top = kartStats(useStore.getState().progress.racing.upgrades).topSpeed;
    const fast = Math.max(0, Math.min(1.4, this.kart.speed / top));
    this.yaw = lerpAngle(this.yaw, this.kart.heading + Math.PI - this.kart.drift * 0.12, 1 - Math.pow(0.004, dt));
    const fov = BASE_FOV + 9 * fast + (this.kartBoosting ? 7 : 0);
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 5);
      this.camera.updateProjectionMatrix();
    }
    const pitch = 0.3;
    const dist = 7.2 - fast * 0.6;
    const target = this.localPos.clone().add(new THREE.Vector3(0, 1.5, 0));
    const dir = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(this.yaw) * Math.cos(pitch));
    this.camDistance = dist;
    this.camPitch = pitch;
    const self = this.playerMeshes.get(this.localId);
    if (self) self.visible = true;
    this.camera.position.copy(target).addScaledVector(dir, dist);
    if (this.shake > 0) {
      this.shake -= dt;
      this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.9;
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.9;
    }
    // look a little way down the road, not at the driver's back
    target.x += Math.sin(this.kart.heading) * 2.5;
    target.z += Math.cos(this.kart.heading) * 2.5;
    this.camera.lookAt(target);
  }

  /** How far the camera can sit behind the player at this yaw before terrain blocks it. */
  private cameraClearance(yaw: number, pitch = this.pitch): number {
    if (!this.terrain) return this.distance;
    const target = this.localPos.clone().add(new THREE.Vector3(0, 1.3, 0));
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const v = this.terrain.volume;
    // A single thin ray lets the view slide along a wall or past a corner with the lens half inside it,
    // so also probe a little to each side, above and below.
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const up = new THREE.Vector3().crossVectors(dir, right);
    const m = 0.24;
    const probes = [new THREE.Vector3(), right.clone().multiplyScalar(m), right.clone().multiplyScalar(-m), up.clone().multiplyScalar(m), up.clone().multiplyScalar(-m)];
    const p = new THREE.Vector3();
    for (let d = 0.15; d < this.distance; d += 0.15) {
      for (const o of probes) {
        p.copy(target).addScaledVector(dir, d).add(o);
        const b = v.get(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
        if (b && b !== 11) return d;
      }
    }
    return this.distance;
  }

  /** After arriving somewhere, swing the camera to the side with room so it isn't jammed against a wall. */
  private faceOpenSpace() {
    if (this.cameraClearance(this.yaw) >= this.distance) return;
    let best = this.yaw;
    let bestD = this.cameraClearance(this.yaw);
    for (let i = 1; i < 8; i++) {
      // try the nearest turns first so the view changes as little as possible
      const yaw = this.yaw + Math.ceil(i / 2) * (Math.PI / 4) * (i % 2 ? 1 : -1);
      const d = this.cameraClearance(yaw);
      if (d > bestD + 0.01) {
        bestD = d;
        best = yaw;
      }
    }
    this.yaw = best;
  }

  private updateCamera(dt: number) {
    if (this.photo) {
      const tgt = this.photo.target;
      this.camPitch = this.pitch;
      this.camDistance += (this.distance - this.camDistance) * (1 - Math.pow(0.001, dt));
      const d = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
      const self = this.playerMeshes.get(this.localId);
      if (self) self.visible = true;
      this.camera.position.copy(tgt).addScaledVector(d, this.camDistance);
      this.camera.lookAt(tgt);
      return;
    }
    if (this.raceLayout) return this.updateKartCamera(dt);
    const target = this.localPos.clone().add(new THREE.Vector3(0, 1.3, 0));
    // When a ledge or wall is behind the player, first lift the camera over it;
    // only zoom in if no higher angle clears it.
    let pitch = this.pitch;
    let allowed = this.cameraClearance(this.yaw, pitch);
    if (allowed < this.distance) {
      for (let lift = 0.15; lift <= 0.75; lift += 0.15) {
        const p = Math.min(1.35, this.pitch + lift);
        const d = this.cameraClearance(this.yaw, p);
        if (d > allowed + 0.01) {
          allowed = d;
          pitch = p;
        }
        if (d >= this.distance) break;
      }
      // Under a roof or overhang lifting makes it worse, so try looking in from lower instead.
      if (allowed < 3) {
        for (let drop = 0.15; this.pitch - drop >= 0.08; drop += 0.15) {
          const d = this.cameraClearance(this.yaw, this.pitch - drop);
          if (d > allowed + 0.5) {
            allowed = d;
            pitch = this.pitch - drop;
          }
          if (d >= this.distance) break;
        }
      }
      if (allowed < this.distance) allowed = Math.max(0.12, allowed - 0.3);
    }
    this.camPitch += (pitch - this.camPitch) * (1 - Math.pow(0.002, dt));
    const dir = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.camPitch),
      Math.sin(this.camPitch),
      Math.cos(this.yaw) * Math.cos(this.camPitch)
    );
    const k = 1 - Math.pow(allowed < this.camDistance ? 0.00001 : 0.02, dt);
    this.camDistance += (allowed - this.camDistance) * k;
    // The pitch eases toward its target, so check the angle actually in use this frame as well.
    const real = this.cameraClearance(this.yaw, this.camPitch);
    if (real < this.distance) this.camDistance = Math.min(this.camDistance, Math.max(0.12, real - 0.3));
    // Pressed this close, the character would fill the view, so hide them until there is room again.
    const self = this.playerMeshes.get(this.localId);
    if (self) self.visible = this.camDistance > 1.3;
    this.camera.position.copy(target).addScaledVector(dir, this.camDistance);
    if (this.shake > 0) {
      this.shake -= dt;
      const k2 = this.shake * 0.9;
      this.camera.position.x += (Math.random() - 0.5) * k2;
      this.camera.position.y += (Math.random() - 0.5) * k2;
    }
    // on Midnight Plaza the camera tips up, so the ball on its pole is in view without craning
    if (this.map?.id === "midnight_plaza") target.y += 3.5;
    this.camera.lookAt(target);
  }

  /* --------------------------------------------------------------- actions */

  private lockedNoticeAt = -9999;

  castSkill(slotIndex: number) {
    if (!this.room) return;
    const state = this.room.state as any;
    const me = state.players?.get(this.localId);
    if (!me || me.dead) return;
    const baseSkill = CLASSES[me.classId as ClassId].skills[slotIndex];
    if (!baseSkill) return;
    const skill = rankedSkill(baseSkill, useStore.getState().progress.skillRanks[baseSkill.id] || 0);
    const now = performance.now();
    if (!skillUnlocked(skill, me.level)) {
      if (now - this.lockedNoticeAt > 1500) {
        this.lockedNoticeAt = now;
        useStore.getState().showToast(`${skill.name} unlocks at level ${skill.unlockLevel}`);
      }
      return;
    }
    if (now - this.lastCast[slotIndex] < skill.cooldownMs) return;

    let targetId: string | undefined;
    let best = 999;
    state.mobs?.forEach((m: any, id: string) => {
      if (!m.alive || !m.near) return;
      const d = this.localPos.distanceTo(new THREE.Vector3(m.x, m.y, m.z));
      if (d < best && d <= skill.range + 2) {
        best = d;
        targetId = id;
      }
    });
    // auto-face the target like an action MMO
    if (targetId) {
      const m = state.mobs.get(targetId);
      this.facing = Math.atan2(m.x - this.localPos.x, m.z - this.localPos.z);
      this.targetId = targetId;
      this.targetUntil = now + 6000;
    }
    // aim at the target if there is one, however near or far; otherwise out along where we face
    const tm0 = targetId ? state.mobs.get(targetId) : null;
    const aim = tm0
      ? new THREE.Vector3(tm0.x, tm0.y + 0.5, tm0.z)
      : this.localPos.clone().add(new THREE.Vector3(Math.sin(this.facing) * skill.range * 0.6, 1, Math.cos(this.facing) * skill.range * 0.6));

    this.lastCast[slotIndex] = now;
    const self = this.playerMeshes.get(this.localId);
    if (self) {
      const style = triggerAttack(self, skill.id, this.clock.elapsedTime);
      const tm = targetId ? state.mobs.get(targetId) : null;
      const to = tm ? new THREE.Vector3(tm.x, tm.y + 0.5, tm.z) : aim;
      this.spawnAttackFx(style, skill.id, this.localPos, this.facing, to);
    }
    this.send({ type: "move", seq: ++this.seq, x: this.localPos.x, y: this.localPos.y, z: this.localPos.z, yaw: this.facing, vx: 0, vz: 0 });
    this.send({ type: "skill", skillId: skill.id, targetId, aimX: aim.x, aimY: aim.y, aimZ: aim.z });
  }

  private nearestInteractable(): { kind: "npc" | "portal" | "node"; id: string; label: string } | null {
    if (!this.room) return null;
    const state = this.room.state as any;
    let best: { kind: "npc" | "portal" | "node"; id: string; label: string } | null = null;
    let bestD = 3.2;
    const working = useStore.getState().work;
    // with a line in the water, E is the reel
    if (working?.kind === "fish") {
      if (useStore.getState().fishFight) return null;
      return { kind: "node", id: working.nodeId ?? "", label: working.bite ? "Hook it!" : "Waiting for a bite… (E pulls the line early)" };
    }
    if (!working) {
      state.nodes?.forEach((n: any, id: string) => {
        if (!n.ready) return;
        const d = this.localPos.distanceTo(new THREE.Vector3(n.x, n.y, n.z));
        if (isFishingSpot(n.type)) {
          // a line reaches further than an arm, so spots prompt from a little further out
          if (d < GATHER_RANGE + 0.6 && (best === null || d < bestD)) {
            bestD = d;
            const { progress, inventory } = useStore.getState();
            const level = professionLevel(progress.professions.fishing ?? 0);
            const blocker = fishBlocker(progress.fish.day === utcDay(Date.now()) ? progress.fish.count : 0) ?? spotBlocker(n.type, level, bestRod(inventory, level));
            best = { kind: "node", id, label: blocker ?? `Cast a line: ${FISH_SPOTS[n.type].label}` };
          }
          return;
        }
        if (d < Math.min(bestD, GATHER_RANGE - 0.4)) {
          bestD = d;
          const type = NODE_TYPES[n.type];
          const progress = useStore.getState().progress;
          const today = progress.gather.day === utcDay(Date.now()) ? progress.gather.count : 0;
          const blocker = type ? gatherBlocker(type, progress.professions[type.profession] ?? 0, today) : null;
          best = { kind: "node", id, label: blocker ? `${type?.name}: ${blocker}` : `Mine ${type?.name ?? "vein"}` };
        }
      });
    }
    state.npcs?.forEach((n: any) => {
      const d = this.localPos.distanceTo(new THREE.Vector3(n.x, n.y, n.z));
      if (d < bestD) {
        bestD = d;
        best = { kind: "npc", id: n.id, label: `Talk to ${n.name}` };
      }
    });
    state.portals?.forEach((p: any) => {
      const d = this.localPos.distanceTo(new THREE.Vector3(p.x, p.y, p.z));
      // someone you are standing nearer to than the gate keeps the prompt: E must never send
      // you through a gate when it is plainly them you walked up to
      if (d < p.radius + 1.2 && !(best?.kind === "npc" && bestD < d)) {
        const { equipment, progress } = useStore.getState();
        const score = gearScore(equipment, progress.enchants);
        const gate = gearGateStatus(p.to, score);
        const door = gate ? ` · gear score ${gate.score} ${gate.hard ? "required" : "recommended"}, yours ${score}` : "";
        best = { kind: "portal", id: p.id, label: `Travel to ${p.label}${door}` };
      }
    });
    return best;
  }

  /**
   * Rod in hand, line out, float on the water, for everyone who is fishing. Yours also knows
   * about the bite: the float ducks under and the rod bends.
   */
  private updateFishing(work: ReturnType<typeof useStore.getState>["work"], t: number) {
    const seen = new Set<string>();
    for (const [id, mesh] of this.playerMeshes) {
      if (mesh.userData.npc || !mesh.visible) continue;
      const local = id === this.localId;
      if (!(local ? work?.kind === "fish" : mesh.userData.anim === ANIM_FISHING)) continue;
      const cast = local && work?.nodeId ? (this.nodeMeshes.get(work.nodeId)?.userData.cast as THREE.Vector3 | undefined) : this.castNear(mesh.position);
      if (!cast) continue;
      seen.add(id);
      let k = this.tackle.get(id);
      if (!k) {
        k = makeTackle(t);
        mesh.add(k.rod);
        this.entityGroup.add(k.line, k.bobber);
        this.tackle.set(id, k);
      }
      const bite = local && (!!work?.bite || !!useStore.getState().fishFight);
      if (local) this.facing = Math.atan2(cast.x - this.localPos.x, cast.z - this.localPos.z);
      k.rod.rotation.x = ROD_PITCH + (bite ? 0.2 + Math.sin(t * 30) * 0.07 : Math.sin(t * 1.7) * 0.02);
      const tip = k.tip.getWorldPosition(new THREE.Vector3());
      // the cast: the float flies out in an arc, then sits on the water
      const u = Math.min(1, (t - k.t0) / 0.55);
      const dip = bite ? -0.15 + Math.sin(t * 30) * 0.05 : Math.sin(t * 2.6 + k.t0) * 0.03;
      const rest = new THREE.Vector3(cast.x, cast.y + 0.05 + dip, cast.z);
      k.bobber.position.lerpVectors(tip, rest, u * u * (3 - 2 * u));
      k.bobber.position.y += Math.sin(Math.PI * u) * 1.1;
      // the line hangs slack while waiting and pulls straight on a bite
      const sag = u < 1 || bite ? 0.02 : 0.28;
      const pos = k.line.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const f = i / (pos.count - 1);
        pos.setXYZ(i, tip.x + (k.bobber.position.x - tip.x) * f, tip.y + (k.bobber.position.y - tip.y) * f - Math.sin(Math.PI * f) * sag, tip.z + (k.bobber.position.z - tip.z) * f);
      }
      pos.needsUpdate = true;
      k.line.geometry.computeBoundingSphere();
    }
    for (const [id, k] of this.tackle) {
      if (seen.has(id)) continue;
      k.rod.removeFromParent();
      this.entityGroup.remove(k.line, k.bobber);
      k.line.geometry.dispose();
      this.tackle.delete(id);
    }
  }

  /** Where someone standing here would have cast: out from the nearest fishing spot. */
  private castNear(at: THREE.Vector3): THREE.Vector3 | undefined {
    let best: THREE.Vector3 | undefined;
    let bestD = GATHER_RANGE + 2;
    for (const g of this.nodeMeshes.values()) {
      if (!g.userData.cast) continue;
      const d = Math.hypot(g.position.x - at.x, g.position.z - at.z);
      if (d < bestD) {
        bestD = d;
        best = g.userData.cast;
      }
    }
    return best;
  }

  /** Fade each performance with distance and float a note over the player making it. */
  private updatePerformances(t: number) {
    if (!this.performing.size) return;
    const heard: { sessionId: string; by: string; name: string }[] = [];
    for (const [sid, perf] of this.performing) {
      const mesh = this.playerMeshes.get(sid);
      if (!mesh) {
        perf.playback?.setVolume(0);
        perf.note.visible = false;
        continue;
      }
      const d = mesh.position.distanceTo(this.localPos);
      const vol = Math.max(0, 1 - d / PERFORM_RANGE);
      perf.playback?.setVolume(vol * vol);
      perf.note.visible = true;
      perf.note.position.set(mesh.position.x + Math.sin(t * 2.2) * 0.25, mesh.position.y + 2.5 + ((t * 0.5) % 1) * 0.5, mesh.position.z);
      perf.note.material.opacity = 1 - ((t * 0.5) % 1);
      if (vol > 0) heard.push({ sessionId: sid, by: perf.by, name: perf.name });
    }
    const shown = useStore.getState().performances;
    if (shown.length !== heard.length || shown.some((p, i) => p.sessionId !== heard[i].sessionId)) useStore.getState().setPerformances(heard);
  }

  private endPerformance(sessionId: string) {
    const perf = this.performing.get(sessionId);
    if (!perf) return;
    perf.playback?.stop();
    this.entityGroup.remove(perf.note);
    this.performing.delete(sessionId);
    if (!this.performing.size) useStore.getState().setPerformances([]);
  }

  isPerforming(): boolean {
    return this.performing.has(this.localId);
  }

  interactNearest() {
    const it = this.nearestInteractable();
    if (!it) return;
    if (it.kind === "portal") this.send({ type: "portal", portalId: it.id });
    else if (it.kind === "node") this.send(useStore.getState().work?.kind === "fish" ? { type: "reel" } : { type: "gather", nodeId: it.id });
    else this.send({ type: "interact", targetId: it.id });
  }

  /* ---------------------------------------------------------- own design */

  private wornDesign: { id: string; tex: THREE.CanvasTexture; sleeve: number } | null = null;
  private previewDesign: { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; sleeve: number } | null = null;
  private wornLoading: string | null = null;

  private designTexture(source: HTMLCanvasElement | ImageBitmap) {
    const tex = new THREE.CanvasTexture(source);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.magFilter = THREE.NearestFilter;
    return tex;
  }

  /** One colour for the sleeves: the average of the whole design. */
  private sleeveColor(source: HTMLCanvasElement | ImageBitmap): number {
    const c = document.createElement("canvas");
    c.width = source.width;
    c.height = source.height;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(source, 0, 0);
    // a true mean over every pixel; scaling the image down to one pixel just samples a single spot
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let r = 0;
    let g = 0;
    let b = 0;
    for (let i = 0; i < d.length; i += 4) {
      r += d[i];
      g += d[i + 1];
      b += d[i + 2];
    }
    const n = d.length / 4;
    return (Math.round(r / n) << 16) | (Math.round(g / n) << 8) | Math.round(b / n);
  }

  /** Put the design being painted, else the worn one, else the stock shirt on our own character. */
  private dressLocal() {
    const mesh = this.playerMeshes.get(this.localId);
    if (!mesh) return;
    // a cash shop outfit covers the shirt, painted design and all; trying a design on in the tailor still shows it
    const chest = (this.room?.state as any)?.players?.get(this.localId)?.chest;
    const covered = Object.values(COSMETICS).some((c) => c.outfit?.chest === chest);
    const d = this.previewDesign ?? (covered ? null : this.wornDesign);
    setShirtDesign(mesh, d?.tex ?? null, d?.sleeve);
  }

  /**
   * Follow the worn design in our progress. Designs are private: this only ever loads our own,
   * for our own character, and other players are always drawn in their stock outfit.
   */
  async syncWornDesign(id: string | null, force = false) {
    if (!force && (this.wornDesign?.id ?? null) === id) return;
    if (!id) {
      this.wornDesign?.tex.dispose();
      this.wornDesign = null;
      this.wornLoading = null;
      return this.dressLocal();
    }
    const { token, selectedCharacterId } = useStore.getState();
    if (!token || !selectedCharacterId) return;
    this.wornLoading = id;
    try {
      const image = await loadDesignImage(token, selectedCharacterId, id);
      if (this.wornLoading !== id) return; // something newer was asked for while this loaded
      this.wornDesign?.tex.dispose();
      this.wornDesign = { id, tex: this.designTexture(image), sleeve: this.sleeveColor(image) };
    } catch {
      // deleted, or the server is unreachable: fall back to the stock shirt
      if (this.wornLoading !== id) return;
      this.wornDesign = null;
    }
    this.dressLocal();
  }

  /** Show the canvas being painted on our character, live. Pass null to stop previewing. */
  setDesignPreview(canvas: HTMLCanvasElement | null) {
    this.previewDesign?.tex.dispose();
    this.previewDesign = canvas ? { canvas, tex: this.designTexture(canvas), sleeve: this.sleeveColor(canvas) } : null;
    this.dressLocal();
  }

  /** The painted canvas changed: push the new pixels to the character. */
  refreshDesignPreview(recolorSleeves = false) {
    const p = this.previewDesign;
    if (!p) return;
    p.tex.needsUpdate = true;
    if (recolorSleeves) {
      p.sleeve = this.sleeveColor(p.canvas);
      this.dressLocal();
    }
  }

  /** Placeable items in the bag, in bag order. */
  private placeables(): string[] {
    // one entry per kind, however many stacks of it the bag holds
    return [...new Set(useStore.getState().inventory.filter((s) => ITEMS[s.itemId]?.placeBlockId).map((s) => s.itemId))];
  }

  /** What F will place: the chosen item while it lasts, otherwise the first placeable thing. */
  buildChoice(): string | null {
    const list = this.placeables();
    const chosen = useStore.getState().buildItem;
    return chosen && list.includes(chosen) ? chosen : (list[0] ?? null);
  }

  cycleBuildChoice() {
    const list = this.placeables();
    if (!list.length) return;
    const at = list.indexOf(this.buildChoice() ?? "");
    useStore.getState().setBuildItem(list[(at + 1) % list.length]);
  }

  /* ------------------------------------------------------------ build mode */

  /** Where the mouse last was over the view, for aiming in build mode. */
  private mouse: { x: number; y: number } | null = null;
  /** The cell a click would fill, and the block it would break. */
  private aim: { place: { x: number; y: number; z: number } | null; hit: { x: number; y: number; z: number } | null; placeOk: boolean; hitOk: boolean } | null = null;
  private ghost: THREE.Group | null = null;
  /** Blocks placed this visit, newest last, for Z to take back. */
  private undoStack: { x: number; y: number; z: number; id: number }[] = [];

  toggleBuildMode() {
    this.setBuildMode(!useStore.getState().buildMode);
  }

  setBuildMode(on: boolean) {
    if (on && !this.canBuild()) {
      if (["housing", "guild_house"].includes(useStore.getState().mapId)) useStore.getState().showToast("You can't build here");
      return;
    }
    if (useStore.getState().buildMode !== on) useStore.getState().setBuildMode(on);
    if (!on) {
      this.aim = null;
      if (this.ghost) this.ghost.visible = false;
    }
  }

  private solidAt(x: number, y: number, z: number): boolean {
    const m = this.map;
    if (!m || x < 0 || y < 0 || z < 0 || x >= m.size.x || y >= m.size.y || z >= m.size.z) return false;
    return m.voxels[y * m.size.x * m.size.z + z * m.size.x + x] !== 0;
  }

  /** Walk the voxel grid along the ray under a screen point: the first block hit, and the empty cell in front of it. */
  aimBuild(clientX: number, clientY: number) {
    const m = this.map;
    if (!m) return (this.aim = null);
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const o = ray.ray.origin;
    const d = ray.ray.direction;
    let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
    const step = [Math.sign(d.x), Math.sign(d.y), Math.sign(d.z)];
    const delta = [Math.abs(1 / d.x), Math.abs(1 / d.y), Math.abs(1 / d.z)];
    const frac = (v: number, s: number) => (s > 0 ? Math.floor(v) + 1 - v : v - Math.floor(v));
    const tMax = [frac(o.x, step[0]) * delta[0], frac(o.y, step[1]) * delta[1], frac(o.z, step[2]) * delta[2]];
    let prev: { x: number; y: number; z: number } | null = null;
    let hit: { x: number; y: number; z: number } | null = null;
    for (let i = 0; i < 160; i++) {
      // the camera may sit inside a wall: only count blocks once the ray is out in the open
      if (prev && this.solidAt(x, y, z)) {
        hit = { x, y, z };
        break;
      }
      prev = { x, y, z };
      const axis = tMax[0] < tMax[1] ? (tMax[0] < tMax[2] ? 0 : 2) : tMax[1] < tMax[2] ? 1 : 2;
      if (tMax[axis] > 40) break;
      if (axis === 0) x += step[0];
      else if (axis === 1) y += step[1];
      else z += step[2];
      tMax[axis] += delta[axis];
    }
    if (!hit) return (this.aim = null);
    const reach = (c: { x: number; y: number; z: number }) => this.localPos.distanceTo(new THREE.Vector3(c.x + 0.5, c.y, c.z + 0.5)) <= BUILD_REACH;
    const me = { x: Math.floor(this.localPos.x), y: Math.floor(this.localPos.y + 0.01), z: Math.floor(this.localPos.z) };
    const place = prev;
    const inside = !!place && place.x >= 1 && place.y >= 1 && place.z >= 1 && place.x < m.size.x - 1 && place.y < m.size.y - 1 && place.z < m.size.z - 1;
    const onMe = !!place && place.x === me.x && place.z === me.z && place.y >= me.y && place.y <= me.y + 1;
    this.aim = {
      place,
      hit,
      placeOk: !!place && inside && !onMe && reach(place) && !!this.buildChoice(),
      hitOk: hit.y > 0 && reach(hit),
    };
    return this.aim;
  }

  /** Each frame in build mode: aim at the mouse and move the preview block there. */
  private updateBuildAim() {
    if (!useStore.getState().buildMode) return;
    if (!this.canBuild()) return this.setBuildMode(false);
    if (this.mouse && !this.pointers.size) this.aimBuild(this.mouse.x, this.mouse.y);
    if (!this.ghost) {
      this.ghost = new THREE.Group();
      const fill = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.02, 1.02), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.28, depthWrite: false }));
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.04, 1.04, 1.04)), new THREE.LineBasicMaterial({ transparent: true, opacity: 0.95 }));
      fill.renderOrder = edges.renderOrder = 10;
      this.ghost.add(fill, edges);
      this.fxGroup.add(this.ghost);
    }
    const erase = useStore.getState().buildErase && this.input.mode === "touch";
    const cell = erase ? this.aim?.hit : this.aim?.place;
    if (!cell) {
      this.ghost.visible = false;
      return;
    }
    const ok = erase ? this.aim!.hitOk : this.aim!.placeOk;
    const color = erase ? 0xff6b6b : ok ? 0x7dffb0 : 0xff6b6b;
    for (const child of this.ghost.children) ((child as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(color);
    ((this.ghost.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = ok ? 0.38 : 0.14;
    this.ghost.position.set(cell.x + 0.5, cell.y + 0.5, cell.z + 0.5);
    this.ghost.visible = true;
  }

  /** Place into, or break, whatever the last aim found. Says why when it can't. */
  buildAtAim(place: boolean) {
    const a = this.aim;
    const say = (t: string) => useStore.getState().showToast(t);
    if (!a) return;
    if (place) {
      const item = this.buildChoice();
      const blockId = ITEMS[item ?? ""]?.placeBlockId;
      if (!blockId || !a.place) return say("Nothing to place: buy blocks from Borin in Solhaven");
      if (!a.placeOk) return say("Too far away. Move closer to build there");
      this.send({ type: "place_block", ...a.place, blockId });
      this.undoStack.push({ ...a.place, id: blockId });
      if (this.undoStack.length > 50) this.undoStack.shift();
    } else {
      if (!a.hit || !a.hitOk) return say(a.hit && a.hit.y === 0 ? "The ground can't be broken" : "Too far away. Move closer to break that");
      this.send({ type: "remove_block", ...a.hit });
    }
  }

  /** Take back the last block placed, if it is still there. It goes back in the bag. */
  undoPlace() {
    const m = this.map;
    if (!m) return;
    // blocks already broken by hand are skipped: undo takes back the newest one still standing
    for (let last = this.undoStack.pop(); last; last = this.undoStack.pop()) {
      if (m.voxels[last.y * m.size.x * m.size.z + last.z * m.size.x + last.x] !== last.id) continue;
      return this.send({ type: "remove_block", x: last.x, y: last.y, z: last.z });
    }
    useStore.getState().showToast("Nothing to undo");
  }

  tryPlaceOrBreak(place: boolean) {
    const mapId = useStore.getState().mapId;
    if (!this.map || (mapId !== "housing" && mapId !== "guild_house")) return;
    const forward = new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));
    const target = this.localPos.clone().add(forward.multiplyScalar(1.6));
    const x = Math.floor(target.x);
    const y = Math.floor(this.localPos.y);
    const z = Math.floor(target.z);
    if (place) {
      const blockId = ITEMS[this.buildChoice() ?? ""]?.placeBlockId;
      if (!blockId) return;
      this.send({ type: "place_block", x, y, z, blockId });
    } else {
      this.send({ type: "remove_block", x, y, z });
    }
  }

  /* -------------------------------------------------------------------- fx */

  /** Visuals that sell an attack: sword arcs for melee, a travelling bolt or arrow for ranged. */
  private spawnAttackFx(style: AttackStyle, skillId: string, from: THREE.Vector3, facing: number, to: THREE.Vector3 | null) {
    const color = skillId.startsWith("em_") ? 0xff8a3d : skillId.startsWith("pf_") ? 0x8dffb8 : skillId.startsWith("db_") ? 0xc9a6ff : 0x9fd0ff;
    const origin = from.clone();
    if (style === "slash") {
      this.slashCombo++;
      this.spawnSlash(origin, facing, color, { delay: 90, flip: this.slashCombo % 2 ? 1 : -1 });
    } else if (style === "spin") {
      this.spawnSlash(origin, facing, color, { delay: 60, full: true });
    } else if (style === "smash") {
      setTimeout(() => {
        this.shake = 0.3;
        this.spawnSkillFx("levelup", origin.x + Math.sin(facing) * 1.2, origin.y + 1, origin.z + Math.cos(facing) * 1.2);
      }, 330);
    } else if ((style === "cast" || style === "shoot") && to) {
      const start = origin.clone().add(new THREE.Vector3(Math.sin(facing) * 0.6, 0.85, Math.cos(facing) * 0.6));
      setTimeout(() => this.spawnProjectile(start, to, color, style === "shoot"), style === "shoot" ? 270 : 220);
    }
  }

  private slashCombo = 0;

  private spawnSlash(pos: THREE.Vector3, facing: number, color: number, opts: { delay: number; flip?: number; full?: boolean }) {
    const N = 40;
    const span = opts.full ? Math.PI * 2 : 2.3;
    const outer = opts.full ? 2.5 : 2.25;
    const verts: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const a = -span / 2 + u * span;
      const w = (opts.full ? 1.1 : 1.4) * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.96 + 0.02)), 0.7);
      for (const [r, v] of [[outer - w, 0], [outer, 1]] as const) {
        verts.push(Math.sin(a) * r, 0, Math.cos(a) * r);
        uvs.push(u, v);
      }
      if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uP: { value: 0 }, uColor: { value: new THREE.Color(color) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uP; uniform vec3 uColor; varying vec2 vUv;
        void main(){
          // the blade edge sweeps along u; everything behind it trails off
          float head = uP * 1.5;
          float trail = smoothstep(head - 0.95, head, vUv.x) * (1.0 - step(head, vUv.x));
          float edge = pow(clamp(vUv.y, 0.0, 1.0), 1.6);
          float a = trail * (0.62 + 0.38 * edge) * (1.0 - smoothstep(0.75, 1.0, uP));
          // plain alpha blend: additive washes out over sunlit ground
          vec3 c = mix(uColor * 1.25, vec3(1.0), smoothstep(0.35, 1.0, edge)) * 1.5;
          gl_FragColor = vec4(c, min(1.0, a * 1.5));
        }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    const pivot = new THREE.Group();
    pivot.position.copy(pos).add(new THREE.Vector3(0, 0.75, 0));
    pivot.rotation.y = facing;
    const flip = opts.flip ?? 1;
    mesh.rotation.z = opts.full ? 0 : 0.6 * flip;
    mesh.scale.x = flip;
    pivot.add(mesh);
    setTimeout(() => {
      this.fxGroup.add(pivot);
      const t0 = performance.now();
      const dur = opts.full ? 360 : 270;
      const step = () => {
        const p = (performance.now() - t0) / dur;
        mat.uniforms.uP.value = p;
        if (p < 1) requestAnimationFrame(step);
        else {
          this.fxGroup.remove(pivot);
          geo.dispose();
          mat.dispose();
        }
      };
      step();
    }, opts.delay);
  }

  private spawnProjectile(from: THREE.Vector3, to: THREE.Vector3, color: number, arrow: boolean) {
    const g = new THREE.Group();
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: spriteTexture("glint"), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    glow.scale.setScalar(arrow ? 0.9 : 1.7);
    g.add(glow);
    // solid bright core so the shot still reads over sunlit ground
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(arrow ? 0.07 : 0.17, 12, 10),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.6) })
    );
    g.add(core);
    const dir = to.clone().sub(from);
    const dist = dir.length();
    dir.normalize();
    const streak = new THREE.Mesh(
      new THREE.CylinderGeometry(arrow ? 0.045 : 0.15, 0.0, arrow ? 1.3 : 1.6, 8),
      new THREE.MeshBasicMaterial({ color: arrow ? 0xffffff : color, transparent: true, opacity: 0.9, depthWrite: false })
    );
    streak.geometry.translate(0, arrow ? -0.55 : -0.7, 0);
    streak.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    g.add(streak);
    g.position.copy(from);
    this.fxGroup.add(g);
    const dur = Math.max(70, Math.min(260, (dist / 38) * 1000));
    const t0 = performance.now();
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / dur);
      g.position.lerpVectors(from, to, p);
      if (p < 1) requestAnimationFrame(step);
      else {
        this.fxGroup.remove(g);
        streak.geometry.dispose();
        (streak.material as THREE.Material).dispose();
        glow.material.dispose();
        core.geometry.dispose();
        (core.material as THREE.Material).dispose();
      }
    };
    step();
  }

  /** A mob flinches from a hit: flash, squash, a lean and a shove away from `from`. Crits and kills hit harder. */
  private hitFlash(id: string, from: THREE.Vector3 | null, crit = false, kill = false, ours = false) {
    const mob = this.mobMeshes.get(id);
    if (!mob) return;
    let dirX = -Math.sin(mob.rotation.y);
    let dirZ = -Math.cos(mob.rotation.y);
    if (from) {
      const fx = mob.position.x - from.x;
      const fz = mob.position.z - from.z;
      const l = Math.hypot(fx, fz);
      if (l > 1e-3) {
        dirX = fx / l;
        dirZ = fz / l;
      }
    }
    // bosses are too heavy to be thrown about, but they still flash
    const boss = (mob.userData.bodyScale as number) >= 2;
    const hit: MobHit = {
      age: 0,
      strength: (kill ? 1.6 : crit ? 1.3 : 1) * (boss ? 0.4 : 1),
      dirX,
      dirZ,
      stop: ours && (crit || kill) ? (kill ? 0.09 : 0.06) : 0,
      flashFor: kill ? 0.32 : crit ? 0.26 : 0.2,
      flashA: kill ? 0.85 : crit ? 0.8 : 0.7,
      r: 1,
      g: kill ? 0.25 : crit ? 0.86 : 1,
      b: kill ? 0.25 : crit ? 0.45 : 1,
    };
    mob.userData.hit = hit;
  }

  /** Red at the edges of the screen after we take a hit. */
  private updateHurt(dt: number) {
    if (this.hurt <= 0 && !this.hurtEl) return;
    if (!this.hurtEl) {
      const el = document.createElement("div");
      el.style.cssText =
        "position:absolute;inset:0;pointer-events:none;z-index:1;opacity:0;background:radial-gradient(ellipse at center, rgba(255,40,70,0) 50%, rgba(214,18,52,0.6) 100%);";
      this.canvas.parentElement?.appendChild(el);
      this.hurtEl = el;
    }
    this.hurt = Math.max(0, this.hurt - dt * 2.2);
    this.hurtEl.style.opacity = (this.hurt * this.hurt).toFixed(3);
  }

  private spawnDamageNumber(targetId: string, damage: number, crit: boolean, onSelf: boolean) {
    let pos = this.localPos.clone();
    const player = this.playerMeshes.get(targetId);
    const mob = this.mobMeshes.get(targetId);
    if (player) pos = player.position.clone();
    if (mob) pos = mob.position.clone();
    pos.y += mob?.userData.tag ? (mob.userData.tag as THREE.Object3D).position.y + 0.2 : 2;
    pos.x += (Math.random() - 0.5) * 0.6;

    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    const text = String(Math.round(damage));
    ctx.font = `900 ${crit ? 84 : 64}px "M PLUS Rounded 1c", Nunito, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    const grad = ctx.createLinearGradient(0, 30, 0, 100);
    if (onSelf) {
      grad.addColorStop(0, "#ffb3c0");
      grad.addColorStop(1, "#ff3d5e");
    } else if (crit) {
      grad.addColorStop(0, "#fff7b0");
      grad.addColorStop(0.5, "#ffc43d");
      grad.addColorStop(1, "#ff7a1a");
    } else {
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(1, "#ffe7a8");
    }
    ctx.lineWidth = 14;
    ctx.strokeStyle = "#3a1630";
    ctx.strokeText(text, 128, 70);
    ctx.fillStyle = grad;
    ctx.fillText(text, 128, 70);
    if (crit) {
      ctx.font = `900 30px "M PLUS Rounded 1c", Nunito, sans-serif`;
      ctx.lineWidth = 8;
      ctx.strokeText("CRITICAL", 128, 18);
      ctx.fillStyle = "#fff1a8";
      ctx.fillText("CRITICAL", 128, 18);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false }));
    sprite.renderOrder = 20;
    sprite.position.copy(pos);
    const base = new THREE.Vector2(crit ? 2.2 : 1.6, crit ? 1.1 : 0.8);
    sprite.scale.set(base.x, base.y, 1);
    this.fxGroup.add(sprite);
    this.floaters.push({ mesh: sprite, vy: 1.6, life: 1, max: 1, base });
  }

  private spawnSkillFx(skillId: string, x: number, y: number, z: number) {
    const color =
      skillId === "levelup" ? 0xffe066 : skillId.startsWith("em_") ? 0xff7a3d : skillId.startsWith("pf_") ? 0x6dfcb0 : skillId.startsWith("db_") ? 0xa77bff : 0x7ab8ff;
    const ring = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: spriteTexture("ring"),
        color,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, Math.max(y - 0.85, this.localPos.y) + 0.1, z);
    const burst = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: spriteTexture("glint"), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    burst.position.set(x, y, z);
    this.fxGroup.add(ring, burst);
    const start = performance.now();
    const dur = skillId === "levelup" ? 900 : 420;
    const animate = () => {
      const t = (performance.now() - start) / dur;
      ring.scale.setScalar(0.5 + t * (skillId === "levelup" ? 6 : 3.4));
      burst.scale.setScalar(0.4 + Math.sin(Math.min(1, t) * Math.PI) * 2.2);
      (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t);
      (burst.material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - t);
      if (t < 1) requestAnimationFrame(animate);
      else {
        this.fxGroup.remove(ring, burst);
        ring.geometry.dispose();
        (ring.material as THREE.Material).dispose();
        (burst.material as THREE.Material).dispose();
      }
    };
    animate();
  }

  /**
   * Ground warning for a boss attack. Kinds 1–3 are the dungeon bosses' fixed shapes; 4–6 are the
   * Glass Seraph's: a lance along `ang`, a circle of radius `r`, and Requiem, where everything
   * burns except the circle at (x, z).
   */
  private spawnTelegraph(msg: { kind: number; x: number; y: number; z: number; until: number; r?: number; ang?: number; len?: number }) {
    const { kind, x, y, z, until } = msg;
    const r = msg.r ?? 4;
    const group = new THREE.Group();
    group.position.set(x, y + 0.06, z);
    const DANGER = 0xff3d5e;
    const flat = (geo: THREE.BufferGeometry, color: number, opacity: number, lift = 0) => {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = lift;
      group.add(mesh);
      return mesh;
    };
    const fills: THREE.MeshBasicMaterial[] = [];
    const fill = (geo: THREE.BufferGeometry) => {
      const m = flat(geo, DANGER, 0);
      fills.push(m.material as THREE.MeshBasicMaterial);
      return m;
    };
    if (kind === 2) {
      fill(new THREE.RingGeometry(3, 7, 48));
      flat(new THREE.RingGeometry(6.8, 7, 48), 0xffd0d8, 0.9, 0.01);
    } else if (kind === 3) {
      fill(new THREE.PlaneGeometry(2, 14));
      flat(new THREE.PlaneGeometry(2.15, 14.15), 0xffd0d8, 0.25, 0.01);
    } else if (kind === 4) {
      const len = msg.len ?? 20;
      group.rotation.y = msg.ang ?? 0;
      fill(new THREE.PlaneGeometry(r * 2, len)).position.z = len / 2;
      for (const side of [-1, 1]) {
        const rail = flat(new THREE.PlaneGeometry(0.14, len), 0xffe2e8, 0.9, 0.01);
        rail.position.set(side * r, 0.01, len / 2);
      }
    } else if (kind === 6) {
      fill(new THREE.RingGeometry(r, 60, 64));
      flat(new THREE.CircleGeometry(r, 48), 0x6dffb0, 0.22, 0.01);
      flat(new THREE.RingGeometry(r - 0.22, r, 48), 0xd8ffe9, 0.95, 0.02);
    } else {
      fill(new THREE.CircleGeometry(r, 40));
      flat(new THREE.RingGeometry(r - 0.15, r, 40), 0xffd0d8, 0.9, 0.01);
    }
    this.fxGroup.add(group);
    const total = Math.max(200, until - Date.now());
    const start = performance.now();
    const pulse = () => {
      const t = (performance.now() - start) / total;
      const o = 0.18 + t * 0.35 + Math.sin(t * 30) * 0.05;
      for (const m of fills) m.opacity = o;
      if (t < 1) requestAnimationFrame(pulse);
      else {
        this.fxGroup.remove(group);
        group.traverse((c) => {
          const mesh = c as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.geometry.dispose();
          (mesh.material as THREE.Material).dispose();
        });
      }
    };
    pulse();
  }

  private updateFloaters(dt: number) {
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      const age = f.max - f.life;
      f.mesh.position.y += f.vy * dt;
      f.vy *= 0.94;
      const pop = age < 0.12 ? 0.6 + (age / 0.12) * 0.7 : age < 0.22 ? 1.3 - ((age - 0.12) / 0.1) * 0.3 : 1;
      f.mesh.scale.set(f.base.x * pop, f.base.y * pop, 1);
      (f.mesh.material as THREE.SpriteMaterial).opacity = Math.min(1, f.life * 3);
      if (f.life <= 0) {
        this.fxGroup.remove(f.mesh);
        (f.mesh.material as THREE.SpriteMaterial).map?.dispose();
        (f.mesh.material as THREE.Material).dispose();
        this.floaters.splice(i, 1);
      }
    }
  }

  /* --------------------------------------------------------------- minimap */

  private drawMinimap() {
    const ctx = this.minimapCtx;
    if (!ctx || !this.map || !this.minimapBase) return;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    if (this.raceLayout) return this.drawRaceMinimap(ctx, w, h, this.raceLayout);
    const span = 40; // world units shown across
    const scale = w / span;
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "#24476b";
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w / 2, h / 2);
    ctx.rotate(this.yaw);
    ctx.translate(-this.localPos.x * scale, -this.localPos.z * scale);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.minimapBase, 0, 0, this.map.size.x * scale, this.map.size.z * scale);

    const dot = (x: number, z: number, color: string, r: number) => {
      ctx.fillStyle = color;
      ctx.strokeStyle = "rgba(20,10,30,0.8)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x * scale, z * scale, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };
    const state = this.room?.state as any;
    state?.mobs?.forEach((m: any) => m.alive && m.near && dot(m.x, m.z, m.isBoss ? "#c06bff" : "#ff5d73", m.isBoss ? 4.5 : 2.6));
    state?.portals?.forEach((p: any) => dot(p.x, p.z, "#7ad8ff", 4));
    state?.npcs?.forEach((n: any) => dot(n.x, n.z, "#ffd23f", 3.5));
    const myParty = state?.players?.get(this.localId)?.partyId;
    state?.players?.forEach((p: any, id: string) => {
      if (id === this.localId || !p.near) return;
      const mate = !!myParty && p.partyId === myParty;
      dot(p.x, p.z, mate ? "#5aa8ff" : "#7dffb0", mate ? 3.6 : 2.6);
    });
    ctx.restore();

    // player arrow (always points up in a camera-aligned map)
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(Math.PI - this.facing + this.yaw);
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "#2a1640";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /** On a track the map shows the whole circuit, north up, with every kart on it in its own colour. */
  private drawRaceMinimap(ctx: CanvasRenderingContext2D, w: number, h: number, layout: TrackLayout) {
    const scale = w / 122;
    const px = (x: number) => w / 2 + (x - this.raceMid.x) * scale;
    const pz = (z: number) => h / 2 + (z - this.raceMid.z) * scale;
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "rgba(26,20,48,0.78)";
    ctx.fillRect(0, 0, w, h);
    const trace = () => {
      ctx.beginPath();
      layout.path.forEach((q, i) => (i ? ctx.lineTo(px(q.x), pz(q.z)) : ctx.moveTo(px(q.x), pz(q.z))));
      ctx.closePath();
    };
    ctx.lineJoin = "round";
    trace();
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = layout.halfWidth * 2 * scale + 3;
    ctx.stroke();
    trace();
    ctx.strokeStyle = "#5b5670";
    ctx.lineWidth = layout.halfWidth * 2 * scale;
    ctx.stroke();
    // the start line
    const a = layout.path[0], b = layout.path[2];
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const nx = (-(b.z - a.z) / len) * (layout.halfWidth + 1.5), nz = ((b.x - a.x) / len) * (layout.halfWidth + 1.5);
    ctx.strokeStyle = "#ffd23f";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px(a.x - nx), pz(a.z - nz));
    ctx.lineTo(px(a.x + nx), pz(a.z + nz));
    ctx.stroke();
    const state = this.room?.state as any;
    const dot = (x: number, z: number, color: string, r: number, ring: string) => {
      ctx.fillStyle = color;
      ctx.strokeStyle = ring;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px(x), pz(z), r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };
    const hex = (slot: number) => `#${KART_COLORS[slot % KART_COLORS.length].toString(16).padStart(6, "0")}`;
    state?.players?.forEach((p: any, id: string) => {
      if (id !== this.localId) dot(p.x, p.z, hex(this.raceSlots.get(id) ?? 0), 4, "rgba(20,10,30,0.85)");
    });
    dot(this.localPos.x, this.localPos.z, hex(this.raceSlots.get(this.localId) ?? 0), 5.5, "#fff");
    ctx.restore();
  }

  /* --------------------------------------------------------------- inputs */

  private clearEntities() {
    this.festive.clearAuras();
    for (const m of this.playerMeshes.values()) this.entityGroup.remove(m);
    for (const m of this.mobMeshes.values()) {
      this.entityGroup.remove(m);
      disposeMobFlash(m);
    }
    for (const m of this.dropMeshes.values()) this.entityGroup.remove(m);
    for (const m of this.nodeMeshes.values()) this.entityGroup.remove(m);
    this.nodeMeshes.clear();
    useStore.getState().setWork(null);
    useStore.getState().setStation(null);
    for (const sid of [...this.performing.keys()]) this.endPerformance(sid);
    for (const m of this.mountMeshes.values()) this.entityGroup.remove(m);
    this.mountMeshes.clear();
    this.portalGroup.clear();
    this.playerMeshes.clear();
    this.mobMeshes.clear();
    this.dropMeshes.clear();
    this.drops.clear();
    this.localPos.set(0, 0, 0);
    this.targetId = null;
  }

  private pixelRatio() {
    return Math.min(devicePixelRatio, this.lowSpec ? 1.25 : 1.75);
  }

  private onResize = () => {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(this.pixelRatio());
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.pixelRatio());
    this.composer.setSize(w, h);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName ?? "")) return;
    this.keys.add(e.code);
    if (!e.repeat && !e.metaKey && !e.ctrlKey) this.input.used("kbm");
    if (this.raceLayout) {
      // on a track the keys drive: E or Shift throws the item, R puts the kart back on the road
      if (e.repeat) return;
      if (e.code === "KeyE" || e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyX") this.raceAction("item");
      if (e.code === "KeyR") this.raceAction("reset");
      return;
    }
    const building = useStore.getState().buildMode;
    if (e.code === "KeyC" && !e.repeat) this.toggleBuildMode();
    if (building && e.code === "Escape") this.setBuildMode(false);
    if (building && e.code === "KeyZ" && !e.repeat) this.undoPlace();
    if (e.code.startsWith("Digit")) {
      const n = Number(e.code.replace("Digit", ""));
      if (building) {
        // in build mode the number keys pick from the build bar, and skills rest
        const pick = this.placeables()[n === 0 ? 9 : n - 1];
        if (pick) useStore.getState().setBuildItem(pick);
      } else if (n >= 1 && n <= 5) this.castSkill(n - 1);
    }
    if (e.code === "KeyE" || e.code === "KeyX") this.interactNearest();
    if (e.code === "KeyF") this.tryPlaceOrBreak(true);
    if (e.code === "KeyG") this.tryPlaceOrBreak(false);
    if (e.code === "KeyR" && !useStore.getState().dead && this.canBuild()) this.cycleBuildChoice();
    if (e.code === "KeyQ") this.yaw += Math.PI / 4;
    if (e.code === "KeyP" && (this as any)._pendingParty) {
      this.acceptParty();
    }
    if (e.code === "KeyV") this.toggleMount();
    if (e.code === "KeyR" && useStore.getState().dead) this.respawn();
  };

  /** Whether you may build where you are: your own home, or your guild's hall as an officer. */
  canBuild() {
    const st = useStore.getState();
    if (st.mapId === "housing") return !!st.home?.mine;
    if (st.mapId === "guild_house") return !!st.guild && st.guild.me.role !== "member";
    return false;
  }

  respawn() {
    this.send({ type: "respawn" });
    useStore.getState().setDead(false);
  }

  /** The gamepad: sticks move and look, buttons do what the keys do. */
  private updatePad(dt: number) {
    const look = this.input.pollPad(dt, this.onPadAction);
    if (look.yaw) this.yaw += look.yaw;
    if (look.pitch) this.pitchTo(this.pitch + look.pitch);
    if (look.zoom) this.zoomTo(this.distance + look.zoom);
  }

  private onPadAction = (action: PadAction) => {
    const dead = useStore.getState().dead;
    if (dead) {
      if (action === "jump") this.respawn();
      return;
    }
    if (this.raceLayout) {
      if (action === "interact" || action.startsWith("skill")) this.raceAction("item");
      if (action === "cycle") this.raceAction("reset");
      return;
    }
    switch (action) {
      case "skill0": case "skill1": case "skill2": case "skill3": case "skill4":
        return this.castSkill(Number(action.slice(5)));
      case "interact":
        return this.interactNearest();
      case "mount":
        return this.toggleMount();
      case "snap":
        this.yaw += Math.PI / 4;
        return;
      case "bag": case "quests":
        return this.onMenu?.(action);
      case "place": case "break":
        if (this.canBuild()) this.tryPlaceOrBreak(action === "place");
        return;
      case "cycle":
        if (this.canBuild()) this.cycleBuildChoice();
        return;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.code);
  private onBlur = () => {
    this.keys.clear();
    this.input.release();
    this.pointers.clear();
  };
  private onContextMenu = (e: Event) => e.preventDefault();

  private onPointerDown = (e: PointerEvent) => {
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.pinch = 0;
    // one finger or button going down may turn out to be a tap on a player rather than a camera drag
    this.tap = this.pointers.size === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), moved: 0, button: e.button } : null;
    this.input.used(e.pointerType === "touch" ? "touch" : "kbm");
    (document.activeElement as HTMLElement | null)?.blur?.();
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // the pointer is already gone; the window listeners still see it move and lift
    }
  };
  private onPointerUp = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
    this.pinch = 0;
    const tap = this.tap;
    if (!tap || tap.id !== e.pointerId) return;
    this.tap = null;
    if (e.type !== "pointerup" || tap.moved >= 8 || performance.now() - tap.at >= 500) return;
    if (useStore.getState().buildMode) {
      // a click builds: left places, right breaks; on a touch screen the Break toggle decides
      this.aimBuild(tap.x, tap.y);
      const erase = tap.button === 2 || (e.pointerType === "touch" && useStore.getState().buildErase);
      this.buildAtAim(!erase);
      return;
    }
    this.pickPlayer(tap.x, tap.y);
  };

  private tap: { id: number; x: number; y: number; at: number; moved: number; button: number } | null = null;

  /** A click or tap on the view: open the card of the player under it, or close the card. */
  private pickPlayer(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const state = this.room?.state as any;
    let best: { id: string; d: number } | null = null;
    const body = new THREE.Sphere(new THREE.Vector3(), 0.7);
    const hit = new THREE.Vector3();
    for (const [id, mesh] of this.playerMeshes) {
      if (id === this.localId || id.startsWith("npc_") || !state?.players?.get(id)) continue;
      // a ball around the whole chibi, head included: generous enough for a thumb
      body.center.copy(mesh.position).y += 0.75;
      if (!ray.ray.intersectSphere(body, hit)) continue;
      const d = hit.distanceTo(ray.ray.origin);
      if (!best || d < best.d) best = { id, d };
    }
    const p = best ? state.players.get(best.id) : null;
    useStore.getState().setPicked(p ? { name: p.name, level: p.level, classId: p.classId, guild: p.guild ?? "", x: clientX, y: clientY } : null);
  }
  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== "touch") this.mouse = { x: e.clientX, y: e.clientY };
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    // our own deltas: movementX is unreliable for touch on some phones
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (this.tap?.id === e.pointerId) this.tap.moved += Math.abs(dx) + Math.abs(dy);
    p.x = e.clientX;
    p.y = e.clientY;
    if (this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      const spread = Math.hypot(a.x - b.x, a.y - b.y);
      if (this.pinch) this.zoomTo(this.distance - (spread - this.pinch) * 0.04);
      this.pinch = spread;
      return;
    }
    this.yaw -= dx * 0.006;
    this.pitchTo(this.pitch + dy * 0.004);
  };
  private onWheel = (e: WheelEvent) => {
    this.zoomTo(this.distance + e.deltaY * 0.012);
  };

  /* -------------------------------------------------------------- hud data */

  getLocalVitals() {
    const fallback = { hp: 1, maxHp: 1, sp: MAX_SP, ep: MAX_EP, level: 1, name: "", classId: "bladewarden" as ClassId };
    if (!this.room) return fallback;
    const me = (this.room.state as any).players?.get(this.localId);
    if (!me) return fallback;
    return { hp: me.hp, maxHp: me.maxHp, sp: me.sp, ep: me.ep, level: me.level, name: me.name, classId: me.classId as ClassId };
  }

  getHudInfo(): HudInfo {
    const state = this.room?.state as any;
    const me = state?.players?.get(this.localId);
    const classId = (me?.classId || "bladewarden") as ClassId;
    const now = performance.now();
    const ranks = useStore.getState().progress.skillRanks;
    const cooldowns = CLASSES[classId].skills.map((s, i) => Math.max(0, 1 - (now - this.lastCast[i]) / rankedSkill(s, ranks[s.id] || 0).cooldownMs));
    let target: HudInfo["target"] = null;
    if (this.targetId && now < this.targetUntil) {
      const m = state?.mobs?.get(this.targetId);
      if (m && m.alive) {
        target = { name: mobName(m.type), level: m.level, hp: m.hp, maxHp: m.maxHp, boss: m.isBoss, elite: m.isElite };
      }
    }
    // bosses always show while alive and nearby
    if (!target) {
      state?.mobs?.forEach((m: any) => {
        if (m.isBoss && m.alive && m.near && this.localPos.distanceTo(new THREE.Vector3(m.x, m.y, m.z)) < 25) {
          target = { name: mobName(m.type), level: m.level, hp: m.hp, maxHp: m.maxHp, boss: true, elite: false };
        }
      });
    }
    const it = this.nearestInteractable();
    return {
      prompt: it?.label ?? null,
      target,
      xp: me?.xp ?? 0,
      xpNext: xpToNext(me?.level ?? 1),
      cooldowns,
      x: this.localPos.x,
      z: this.localPos.z,
      mounted: !!me?.mount,
      kart: this.raceLayout
        ? { speed: Math.abs(this.kart.speed), top: kartStats(useStore.getState().progress.racing.upgrades).topSpeed, wrongWay: this.raceWrong, charge: this.kart.charge, drifting: this.kart.drift !== 0, boosting: this.kartBoosting }
        : null,
    };
  }

  dispose() {
    this.running = false;
    for (const sid of [...this.performing.keys()]) this.endPerformance(sid);
    cancelAnimationFrame(this.raf);
    this.room?.leave();
    this.resizer.disconnect();
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("contextmenu", this.onContextMenu);
    this.canvas.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("pointercancel", this.onPointerUp);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointermove", this.onPointerMove);
    this.composer.dispose();
    this.renderer.dispose();
  }
}

void BORDER;

function lerpAngle(a: number, b: number, t: number) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/** A rock outcrop studded with ore. The ore and its label hide while the vein is spent. */
function makeOreNode(typeId: string, seedKey: string): THREE.Group {
  const type = NODE_TYPES[typeId];
  const color = type?.color ?? 0xcccccc;
  const g = new THREE.Group();
  let seed = 0;
  for (const ch of seedKey + typeId) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const rock = new THREE.MeshLambertMaterial({ color: 0x8b8794, flatShading: true });
  const rockDark = new THREE.MeshLambertMaterial({ color: 0x6f6b7a, flatShading: true });
  const oreMat = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.45, flatShading: true });
  const ore = new THREE.Group();
  const lumps: [number, number, number, number][] = [
    [0, 0.38, 0, 0.62],
    [0.42, 0.24, 0.16, 0.4],
    [-0.4, 0.22, -0.12, 0.36],
    [0.05, 0.2, -0.44, 0.32],
  ];
  lumps.forEach(([x, y, z, r], i) => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), i % 2 ? rockDark : rock);
    m.position.set(x, y, z);
    m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    m.scale.y = 0.85 + rnd() * 0.3;
    m.castShadow = true;
    g.add(m);
    // two or three flecks of ore poking out of each lump
    const flecks = 2 + Math.floor(rnd() * 2);
    for (let k = 0; k < flecks; k++) {
      const a = rnd() * Math.PI * 2;
      const up = 0.25 + rnd() * 0.6;
      const f = new THREE.Mesh(new THREE.OctahedronGeometry(r * (0.2 + rnd() * 0.14), 0), oreMat);
      f.position.set(x + Math.cos(a) * r * 0.8 * Math.sqrt(1 - up * up), y + up * r * 0.8, z + Math.sin(a) * r * 0.8 * Math.sqrt(1 - up * up));
      f.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      ore.add(f);
    }
  });
  const glint = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: spriteTexture("glint"), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  glint.position.set(0.1, 0.95, 0.1);
  glint.scale.setScalar(0.9);
  ore.add(glint);
  const tag = makeNameTag(type?.name ?? "Vein", { style: "portal" });
  tag.position.y = 1.55;
  tag.scale.multiplyScalar(0.7);
  g.add(ore, tag);
  g.rotation.y = rnd() * Math.PI * 2;
  g.userData.ore = ore;
  g.userData.tag = tag;
  g.userData.glint = glint;
  return g;
}

interface Tackle {
  rod: THREE.Group;
  tip: THREE.Object3D;
  line: THREE.Line;
  bobber: THREE.Group;
  /** When the cast began. */
  t0: number;
}
/** How far the rod leans forward from upright. */
const ROD_PITCH = 0.95;

/** A fishing rod to hang on a character, with the line and float that go with it. */
function makeTackle(t0: number): Tackle {
  const rod = new THREE.Group();
  rod.position.set(0.04, 0.72, 0.3);
  rod.rotation.x = ROD_PITCH;
  const wood = new THREE.MeshLambertMaterial({ color: 0x8a5a2b });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.028, 1.7, 8), wood);
  shaft.position.y = 0.65;
  shaft.castShadow = true;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.3, 8), new THREE.MeshLambertMaterial({ color: 0x3a2a1c }));
  grip.position.y = -0.05;
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12), new THREE.MeshLambertMaterial({ color: 0xd9dde6 }));
  reel.rotation.z = Math.PI / 2;
  reel.position.set(0, 0.16, -0.05);
  const tip = new THREE.Object3D();
  tip.position.y = 1.5;
  rod.add(shaft, grip, reel, tip);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(10 * 3), 3));
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x2a2440, transparent: true, opacity: 0.9 }));
  line.frustumCulled = false;

  const bobber = new THREE.Group();
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xff4a5e, emissive: 0x6a0c1a }));
  const bottom = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x555555 }));
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 6), new THREE.MeshLambertMaterial({ color: 0xffd23f }));
  stem.position.y = 0.17;
  bobber.add(top, bottom, stem);
  return { rod, tip, line, bobber, t0 };
}

/**
 * A fishing spot: a signpost on the bank where you stand, and ripples out on the water where
 * the line lands. `userData.place(cast)` puts the parts where they belong once that place is
 * known, relative to the post. Spots never run dry.
 */
function makeFishingSpot(type: string): THREE.Group {
  const g = new THREE.Group();
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.5, 28),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    rings.push(ring);
    g.add(ring);
  }
  const glint = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: spriteTexture("glint"), color: 0xbfe9ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  glint.scale.setScalar(0.7);
  glint.visible = false;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.05, 8), new THREE.MeshLambertMaterial({ color: 0x8a5a2b }));
  post.castShadow = true;
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.06), new THREE.MeshLambertMaterial({ color: 0xc9995a }));
  board.castShadow = true;
  const fish = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshLambertMaterial({ color: 0x4aa8ff }));
  fish.scale.set(1.6, 0.8, 0.25);
  const spot = FISH_SPOTS[type];
  const tag = makeNameTag(type === "fishing_spot" ? "Fishing Spot" : `${spot?.label ?? "Fishing"} Fishing`, { style: "portal" });
  tag.scale.multiplyScalar(0.7);
  const ore = new THREE.Group();
  ore.add(glint);
  g.add(ore, tag, post, board, fish);
  const place = (cast: THREE.Vector3) => {
    for (const ring of rings) {
      ring.position.set(cast.x, cast.y + 0.03, cast.z);
      ring.visible = true;
    }
    glint.position.set(cast.x, cast.y + 0.25, cast.z);
    glint.visible = true;
    // the post stands a little to one side, so you stand next to it and not in it; the board faces away from the water
    const out = new THREE.Vector3(cast.x, 0, cast.z).normalize();
    const side = new THREE.Vector3(-out.z, 0, out.x).multiplyScalar(0.8);
    post.position.set(side.x, 0.52, side.z);
    board.position.set(side.x, 0.95, side.z);
    board.rotation.y = Math.atan2(out.x, out.z);
    fish.position.copy(board.position).addScaledVector(out, -0.04);
    fish.rotation.y = board.rotation.y + Math.PI / 2;
    tag.position.set(side.x, 1.55, side.z);
  };
  place(new THREE.Vector3(0, 0, 1));
  for (const ring of rings) ring.visible = false;
  glint.visible = false;
  g.userData.place = place;
  g.userData.fishing = true;
  g.userData.rings = rings;
  g.userData.ore = ore;
  g.userData.tag = tag;
  g.userData.glint = glint;
  return g;
}

/** A musical note that floats up from a performer. */
function makeNoteSprite(): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const ctx = c.getContext("2d")!;
  ctx.font = '900 80px "M PLUS Rounded 1c", Nunito, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 12;
  ctx.strokeStyle = "#24183a";
  ctx.strokeText("\u266A", 48, 52);
  ctx.fillStyle = "#ffe27a";
  ctx.fillText("\u266A", 48, 52);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  s.scale.setScalar(0.6);
  s.renderOrder = 11;
  return s;
}

function makeDrop() {
  const g = new THREE.Group();
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    new THREE.MeshLambertMaterial({ color: 0xffe066, emissive: 0xffb020, emissiveIntensity: 0.9 })
  );
  gem.scale.set(1, 1.4, 1);
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: spriteTexture("glint"), color: 0xffd86b, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  halo.scale.setScalar(1.3);
  gem.add(halo);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.18, 2.4, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  beam.position.y = 1.2;
  g.add(gem, beam);
  return g;
}

function makePortal(label: string, radius: number) {
  const g = new THREE.Group();
  const r = Math.min(radius, 2.2);
  const ringMat = new THREE.MeshBasicMaterial({
    map: spriteTexture("ring"),
    color: 0x7ad8ff,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.4, r * 2.4), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.6, r * 1.6), ringMat.clone());
  (inner.material as THREE.MeshBasicMaterial).color.set(0xc9a8ff);
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.1;
  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.75, r * 0.9, 4, 24, 1, true),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { c: { value: new THREE.Color(0x8fdcff) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 c; varying vec2 vUv; void main(){ float a = (1.0 - vUv.y) * 0.45; gl_FragColor = vec4(c * a, a); }`,
    })
  );
  column.position.y = 2;
  const tag = makeNameTag(label, { style: "portal" });
  tag.position.y = 3.2;
  g.add(ring, inner, column, tag);
  return g;
}

function makeQuestMarker() {
  const g = new THREE.Group();
  const glyph = (name: string, text: string, fill: string) => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d")!;
    ctx.font = '900 112px "M PLUS Rounded 1c", Nunito, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 18;
    ctx.strokeStyle = "#24183a";
    ctx.strokeText(text, 64, 70);
    ctx.fillStyle = fill;
    ctx.fillText(text, 64, 70);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    s.scale.setScalar(0.75);
    s.name = name;
    g.add(s);
  };
  glyph("offer", "!", "#ffd23f");
  glyph("turnin", "?", "#ffd23f");
  glyph("waiting", "?", "#b9bdd0");
  return g;
}
