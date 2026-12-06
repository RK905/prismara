import * as THREE from "three";
import { Client, Room } from "colyseus.js";
import {
  CLASSES,
  EP_SEGMENT,
  GRAVITY,
  MAX_EP,
  MAX_SP,
  PLAYER_JUMP_VELOCITY,
  PLAYER_SPEED,
  isSolidAt,
  type ClassId,
  type ClientMessage,
  type MapDef,
  type MapId,
} from "@prismara/shared";
import { gameServerUrl } from "../net/api";
import { useStore } from "../ui/store";
import { animateCharacter, createCharacterMesh, createMobMesh } from "./characters";
import { createVoxelMesh, rebuildTerrain, updateVoxelInMap } from "./voxels";

type DamageFloater = {
  mesh: THREE.Sprite;
  vy: number;
  life: number;
};

export class World {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  terrainGroup = new THREE.Group();
  entityGroup = new THREE.Group();
  fxGroup = new THREE.Group();

  room: Room | null = null;
  client = new Client(gameServerUrl());
  map: MapDef | null = null;
  localId = "";

  keys = new Set<string>();
  yaw = 0;
  pitch = 0.45;
  distance = 10;
  seq = 0;
  localPos = new THREE.Vector3();
  velocity = new THREE.Vector3();
  onGround = true;
  pointerLocked = false;

  playerMeshes = new Map<string, THREE.Group>();
  mobMeshes = new Map<string, THREE.Group>();
  dropMeshes = new Map<string, THREE.Mesh>();
  floaters: DamageFloater[] = [];
  telegraphMeshes: THREE.Mesh[] = [];

  clock = new THREE.Clock();
  running = false;
  raf = 0;
  minimapCtx: CanvasRenderingContext2D | null = null;

  constructor(private canvas: HTMLCanvasElement, private minimapCanvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#87b7ff");
    this.scene.fog = new THREE.Fog("#9ec9ff", 40, 120);

    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 250);

    const hemi = new THREE.HemisphereLight(0xfff2d9, 0x6ea0c8, 1.1);
    const sun = new THREE.DirectionalLight(0xfff1c9, 1.35);
    sun.position.set(30, 50, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 120;
    sun.shadow.camera.left = -50;
    sun.shadow.camera.right = 50;
    sun.shadow.camera.top = 50;
    sun.shadow.camera.bottom = -50;
    this.scene.add(hemi, sun);

    // Soft bloom-ish fill via extra light
    const rim = new THREE.DirectionalLight(0xa0d8ff, 0.35);
    rim.position.set(-20, 10, -10);
    this.scene.add(rim);

    this.scene.add(this.terrainGroup, this.entityGroup, this.fxGroup);

    this.minimapCtx = minimapCanvas.getContext("2d");

    window.addEventListener("resize", this.onResize);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    canvas.addEventListener("click", () => canvas.requestPointerLock());
    document.addEventListener("pointerlockchange", () => {
      this.pointerLocked = document.pointerLockElement === canvas;
    });
    document.addEventListener("mousemove", this.onMouseMove);
    canvas.addEventListener("wheel", this.onWheel, { passive: true });
  }

  async connect(token: string, characterId: string, mapId: MapId = "solhaven", housingOwnerId?: string) {
    if (this.room) {
      this.room.leave();
      this.room = null;
    }
    this.clearEntities();

    // Create room connection then attach handlers immediately
    const room = await this.client.joinOrCreate("game", {
      token,
      characterId,
      mapId,
      housingOwnerId,
    });
    this.room = room;
    this.localId = room.sessionId;
    useStore.getState().setMapId(mapId);

    room.onMessage("map_meta", (msg: { mapId: MapId; size: MapDef["size"]; safeZone: boolean; voxels: string }) => {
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
      rebuildTerrain(this.terrainGroup, this.map);
      useStore.getState().setMapId(msg.mapId);
    });

    this.room.onMessage("inventory", (msg) => {
      useStore.getState().setInventory(msg.inventory, msg.equipment, msg.shards);
    });

    this.room.onMessage("chat", (msg) => {
      useStore.getState().pushChat(msg);
    });

    this.room.onMessage("npc_dialogue", (msg) => {
      useStore.getState().setDialogue({ name: msg.name, lines: msg.lines });
    });

    this.room.onMessage("combat", (msg: { events: { targetId: string; damage: number; crit: boolean }[]; casterId: string; skillId: string; x?: number; y?: number; z?: number }) => {
      for (const e of msg.events) {
        this.spawnDamageNumber(e.targetId, e.damage, e.crit);
      }
      if (msg.x != null) this.spawnSkillFx(msg.skillId, msg.x, msg.y || 1, msg.z || 0);
    });

    this.room.onMessage("telegraph", (msg: { kind: number; x: number; y: number; z: number; until: number }) => {
      this.spawnTelegraph(msg.kind, msg.x, msg.y, msg.z, msg.until);
    });

    this.room.onMessage("voxel", (msg: { x: number; y: number; z: number; id: number }) => {
      if (!this.map) return;
      updateVoxelInMap(this.map, msg.x, msg.y, msg.z, msg.id);
      rebuildTerrain(this.terrainGroup, this.map);
    });

    this.room.onMessage("transfer", async (msg: { mapId: MapId; housingOwnerId?: string }) => {
      const { token: t, selectedCharacterId } = useStore.getState();
      if (!t || !selectedCharacterId) return;
      await this.connect(t, selectedCharacterId, msg.mapId, msg.housingOwnerId);
    });

    this.room.onMessage("party_invite", (msg) => {
      useStore.getState().pushChat({
        channel: "system",
        from: "Party",
        text: `${msg.from} invited you. Press P to accept.`,
        at: Date.now(),
      });
      (this as any)._pendingParty = true;
    });

    this.room.onMessage("party_update", (msg) => {
      useStore.getState().setParty(msg.members || []);
    });

    this.room.onMessage("player_death", (msg) => {
      if (msg.sessionId === this.localId) useStore.getState().setDead(true);
    });

    this.room.onMessage("levelup", (msg) => {
      if (msg.sessionId === this.localId) {
        useStore.getState().pushChat({
          channel: "system",
          from: "System",
          text: `Level up! You are now level ${msg.level}.`,
          at: Date.now(),
        });
      }
    });

    this.room.onStateChange(() => this.syncFromState());

    if (!this.running) {
      this.running = true;
      this.loop();
    }
  }

  send(msg: ClientMessage) {
    this.room?.send("msg", msg);
  }

  private syncFromState() {
    if (!this.room) return;
    const state = this.room.state as any;

    // Players
    const seenPlayers = new Set<string>();
    state.players?.forEach((p: any, id: string) => {
      seenPlayers.add(id);
      let mesh = this.playerMeshes.get(id);
      if (!mesh) {
        mesh = createCharacterMesh({
          classId: p.classId as ClassId,
          skin: p.skin,
          hair: p.hair,
          hairColor: p.hairColor,
          outfit: p.outfit,
          name: p.name,
        });
        this.playerMeshes.set(id, mesh);
        this.entityGroup.add(mesh);
      }
      if (id === this.localId) {
        // Local uses prediction; still soft-correct
        if (this.localPos.lengthSq() === 0) {
          this.localPos.set(p.x, p.y, p.z);
        } else {
          this.localPos.lerp(new THREE.Vector3(p.x, p.y, p.z), 0.08);
        }
        mesh.position.copy(this.localPos);
        mesh.rotation.y = this.yaw;
        useStore.getState().setDead(!!p.dead);
      } else {
        mesh.position.lerp(new THREE.Vector3(p.x, p.y, p.z), 0.35);
        mesh.rotation.y = p.yaw;
      }
      animateCharacter(mesh, p.anim, this.clock.elapsedTime);
    });
    for (const [id, mesh] of this.playerMeshes) {
      if (!seenPlayers.has(id)) {
        this.entityGroup.remove(mesh);
        this.playerMeshes.delete(id);
      }
    }

    // Mobs
    const seenMobs = new Set<string>();
    state.mobs?.forEach((m: any, id: string) => {
      if (!m.alive) {
        const mesh = this.mobMeshes.get(id);
        if (mesh) mesh.visible = false;
        return;
      }
      seenMobs.add(id);
      let mesh = this.mobMeshes.get(id);
      if (!mesh) {
        mesh = createMobMesh(m.type, m.isBoss, m.isElite);
        this.mobMeshes.set(id, mesh);
        this.entityGroup.add(mesh);
      }
      mesh.visible = true;
      mesh.position.lerp(new THREE.Vector3(m.x, m.y, m.z), 0.3);
      mesh.position.y = m.y;
      mesh.rotation.y = this.clock.elapsedTime * (m.isBoss ? 0.4 : 1.2);
    });
    for (const [id, mesh] of this.mobMeshes) {
      if (!seenMobs.has(id) && mesh.visible) {
        // keep for respawn
      }
    }

    // Drops
    const seenDrops = new Set<string>();
    state.drops?.forEach((d: any, id: string) => {
      seenDrops.add(id);
      let mesh = this.dropMeshes.get(id);
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.25),
          new THREE.MeshStandardMaterial({ color: 0xffe66d, emissive: 0xaa8800, emissiveIntensity: 0.4 })
        );
        this.dropMeshes.set(id, mesh);
        this.entityGroup.add(mesh);
      }
      mesh.position.set(d.x, d.y + 0.4 + Math.sin(this.clock.elapsedTime * 3 + d.x) * 0.1, d.z);
      mesh.rotation.y += 0.05;
    });
    for (const [id, mesh] of this.dropMeshes) {
      if (!seenDrops.has(id)) {
        this.entityGroup.remove(mesh);
        this.dropMeshes.delete(id);
      }
    }

    // NPCs as simple figures
    if (state.npcs) {
      for (let i = 0; i < state.npcs.length; i++) {
        const n = state.npcs[i];
        const key = `npc_${n.id}`;
        if (!this.playerMeshes.has(key)) {
          const mesh = createCharacterMesh({
            classId: "bladewarden",
            skin: 1,
            hair: 2,
            hairColor: 3,
            outfit: 4,
            name: n.name,
          });
          mesh.scale.setScalar(1.05);
          this.playerMeshes.set(key, mesh);
          this.entityGroup.add(mesh);
          mesh.position.set(n.x, n.y, n.z);
        }
      }
    }
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    this.updateLocal(dt);
    this.updateCamera();
    this.updateFloaters(dt);
    this.drawMinimap();
    this.renderer.render(this.scene, this.camera);
  };

  private updateLocal(dt: number) {
    if (!this.map || !this.room) return;
    const state = this.room.state as any;
    const me = state.players?.get(this.localId);
    if (!me || me.dead) return;

    let ix = 0;
    let iz = 0;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) iz -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) iz += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) ix -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) ix += 1;

    const len = Math.hypot(ix, iz) || 1;
    ix /= len;
    iz /= len;

    // Camera-relative
    const forward = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.sin(this.yaw + Math.PI / 2), 0, Math.cos(this.yaw + Math.PI / 2));
    const move = new THREE.Vector3()
      .addScaledVector(forward, -iz)
      .addScaledVector(right, ix)
      .multiplyScalar(PLAYER_SPEED);

    this.velocity.x = move.x;
    this.velocity.z = move.z;
    this.velocity.y -= GRAVITY * dt;

    if (this.onGround && this.keys.has("Space")) {
      this.velocity.y = PLAYER_JUMP_VELOCITY;
      this.onGround = false;
    }

    const next = this.localPos.clone().addScaledVector(this.velocity, dt);

    // Collision
    if (isSolidAt(this.map, next.x, Math.floor(this.localPos.y) + 0.5, this.localPos.z) ||
        isSolidAt(this.map, next.x, Math.floor(this.localPos.y) + 1.2, this.localPos.z)) {
      next.x = this.localPos.x;
      this.velocity.x = 0;
    }
    if (isSolidAt(this.map, this.localPos.x, Math.floor(this.localPos.y) + 0.5, next.z) ||
        isSolidAt(this.map, this.localPos.x, Math.floor(this.localPos.y) + 1.2, next.z)) {
      next.z = this.localPos.z;
      this.velocity.z = 0;
    }

    // Ground
    const foot = Math.floor(next.y - 0.05);
    if (this.velocity.y <= 0 && isSolidAt(this.map, next.x, foot, next.z)) {
      next.y = foot + 1.01;
      this.velocity.y = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }

    next.x = Math.max(0.5, Math.min(this.map.size.x - 0.5, next.x));
    next.z = Math.max(0.5, Math.min(this.map.size.z - 0.5, next.z));
    this.localPos.copy(next);

    this.seq++;
    this.send({
      type: "move",
      seq: this.seq,
      x: this.localPos.x,
      y: this.localPos.y,
      z: this.localPos.z,
      yaw: this.yaw,
      vx: this.velocity.x,
      vz: this.velocity.z,
    });

    // Auto pickup nearby
    state.drops?.forEach((d: any, id: string) => {
      if (this.localPos.distanceTo(new THREE.Vector3(d.x, d.y, d.z)) < 1.8) {
        this.send({ type: "pickup", dropId: id });
      }
    });
  }

  private updateCamera() {
    const target = this.localPos.clone().add(new THREE.Vector3(0, 1.4, 0));
    const offset = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch) * this.distance,
      Math.sin(this.pitch) * this.distance,
      Math.cos(this.yaw) * Math.cos(this.pitch) * this.distance
    );
    this.camera.position.lerp(target.clone().add(offset), 0.2);
    this.camera.lookAt(target);
  }

  castSkill(slotIndex: number) {
    if (!this.room) return;
    const state = this.room.state as any;
    const me = state.players?.get(this.localId);
    if (!me || me.dead) return;
    const skills = CLASSES[me.classId as ClassId].skills;
    const skill = skills[slotIndex];
    if (!skill) return;

    const aim = this.localPos
      .clone()
      .add(new THREE.Vector3(Math.sin(this.yaw) * skill.range * 0.6, 1, Math.cos(this.yaw) * skill.range * 0.6));

    // Find nearest mob for targeting
    let targetId: string | undefined;
    let best = 999;
    state.mobs?.forEach((m: any, id: string) => {
      if (!m.alive) return;
      const d = this.localPos.distanceTo(new THREE.Vector3(m.x, m.y, m.z));
      if (d < best && d <= skill.range + 2) {
        best = d;
        targetId = id;
      }
    });

    this.send({
      type: "skill",
      skillId: skill.id,
      targetId,
      aimX: aim.x,
      aimY: aim.y,
      aimZ: aim.z,
    });
  }

  interactNearest() {
    if (!this.room) return;
    const state = this.room.state as any;
    let bestId: string | null = null;
    let best = 4;
    state.npcs?.forEach((n: any) => {
      const d = this.localPos.distanceTo(new THREE.Vector3(n.x, n.y, n.z));
      if (d < best) {
        best = d;
        bestId = n.id;
      }
    });
    // portals via E as well
    state.portals?.forEach((p: any) => {
      const d = this.localPos.distanceTo(new THREE.Vector3(p.x, p.y, p.z));
      if (d < p.radius + 1.2) {
        this.send({ type: "portal", portalId: p.id });
      }
    });
    if (bestId) this.send({ type: "interact", targetId: bestId });
  }

  tryPlaceOrBreak(place: boolean) {
    if (!this.map || useStore.getState().mapId !== "housing") return;
    const forward = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const target = this.localPos.clone().add(forward.multiplyScalar(2.2));
    const x = Math.floor(target.x);
    const y = Math.floor(this.localPos.y);
    const z = Math.floor(target.z);
    if (place) {
      const inv = useStore.getState().inventory;
      const pack = inv.find((s) => s.itemId.startsWith("block_pack") || s.itemId.startsWith("furniture"));
      if (!pack) return;
      // resolve block id from item via shared would be better — hardcode common
      const blockId =
        pack.itemId === "block_pack_wood"
          ? 4
          : pack.itemId === "block_pack_stone"
            ? 3
            : pack.itemId === "block_pack_crystal"
              ? 7
              : pack.itemId === "furniture_chair"
                ? 30
                : pack.itemId === "furniture_table"
                  ? 31
                  : pack.itemId === "furniture_lamp"
                    ? 32
                    : 4;
      this.send({ type: "place_block", x, y, z, blockId });
    } else {
      this.send({ type: "remove_block", x, y, z });
    }
  }

  private spawnDamageNumber(targetId: string, damage: number, crit: boolean) {
    let pos = this.localPos.clone();
    const player = this.playerMeshes.get(targetId);
    const mob = this.mobMeshes.get(targetId);
    if (player) pos = player.position.clone();
    if (mob) pos = mob.position.clone();
    pos.y += 1.6;

    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    ctx.font = crit ? "bold 36px Outfit" : "bold 28px Nunito";
    ctx.fillStyle = crit ? "#ffd56a" : "#fff";
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 4;
    ctx.textAlign = "center";
    ctx.strokeText(String(damage), 64, 40);
    ctx.fillText(String(damage), 64, 40);
    const tex = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sprite.position.copy(pos);
    sprite.scale.set(1.2, 0.6, 1);
    this.fxGroup.add(sprite);
    this.floaters.push({ mesh: sprite, vy: 1.8, life: 0.9 });
  }

  private spawnSkillFx(skillId: string, x: number, y: number, z: number) {
    const color = skillId.includes("em_") ? 0xff6b4a : skillId.includes("pf_") ? 0x7bed9f : 0x70a1ff;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 10, 10),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75 })
    );
    mesh.position.set(x, y, z);
    this.fxGroup.add(mesh);
    const start = performance.now();
    const animate = () => {
      const t = (performance.now() - start) / 400;
      mesh.scale.setScalar(1 + t * 2);
      (mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.75 - t);
      if (t < 1) requestAnimationFrame(animate);
      else {
        this.fxGroup.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
    };
    animate();
  }

  private spawnTelegraph(kind: number, x: number, y: number, z: number, until: number) {
    const geo =
      kind === 2
        ? new THREE.RingGeometry(3, 7, 32)
        : kind === 3
          ? new THREE.PlaneGeometry(2, 14)
          : new THREE.CircleGeometry(4, 24);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff4757,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    if (kind === 3) {
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, y + 0.08, z);
    } else {
      mesh.position.set(x, y + 0.08, z);
    }
    this.fxGroup.add(mesh);
    this.telegraphMeshes.push(mesh);
    const delay = Math.max(0, until - Date.now());
    setTimeout(() => {
      this.fxGroup.remove(mesh);
      geo.dispose();
      mat.dispose();
    }, delay + 50);
  }

  private updateFloaters(dt: number) {
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      f.mesh.position.y += f.vy * dt;
      (f.mesh.material as THREE.SpriteMaterial).opacity = Math.max(0, f.life);
      if (f.life <= 0) {
        this.fxGroup.remove(f.mesh);
        (f.mesh.material as THREE.SpriteMaterial).map?.dispose();
        (f.mesh.material as THREE.Material).dispose();
        this.floaters.splice(i, 1);
      }
    }
  }

  private drawMinimap() {
    const ctx = this.minimapCtx;
    if (!ctx || !this.map) return;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#0b1526";
    ctx.fillRect(0, 0, w, h);
    const sx = w / this.map.size.x;
    const sz = h / this.map.size.z;
    for (let z = 0; z < this.map.size.z; z += 2) {
      for (let x = 0; x < this.map.size.x; x += 2) {
        let top = 0;
        for (let y = this.map.size.y - 1; y >= 0; y--) {
          const id = this.map.voxels[y * this.map.size.x * this.map.size.z + z * this.map.size.x + x];
          if (id) {
            top = id;
            break;
          }
        }
        if (!top) continue;
        const colors: Record<number, string> = {
          1: "#4caf50",
          2: "#8d6e63",
          3: "#9e9e9e",
          4: "#a1887f",
          5: "#66bb6a",
          6: "#f0e68c",
          7: "#81d4fa",
          13: "#c4a574",
          14: "#c47b5a",
          16: "#5c4d7a",
          17: "#b3e5fc",
        };
        ctx.fillStyle = colors[top] || "#78909c";
        ctx.fillRect(x * sx, z * sz, sx * 2, sz * 2);
      }
    }
    ctx.fillStyle = "#ffd56a";
    ctx.beginPath();
    ctx.arc(this.localPos.x * sx, this.localPos.z * sz, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  private clearEntities() {
    for (const m of this.playerMeshes.values()) this.entityGroup.remove(m);
    for (const m of this.mobMeshes.values()) this.entityGroup.remove(m);
    for (const m of this.dropMeshes.values()) this.entityGroup.remove(m);
    this.playerMeshes.clear();
    this.mobMeshes.clear();
    this.dropMeshes.clear();
    this.localPos.set(0, 0, 0);
  }

  private onResize = () => {
    const { clientWidth, clientHeight } = this.canvas;
    this.renderer.setSize(clientWidth, clientHeight, false);
    this.camera.aspect = clientWidth / Math.max(1, clientHeight);
    this.camera.updateProjectionMatrix();
    this.minimapCanvas.width = 140;
    this.minimapCanvas.height = 140;
  };

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
    if (e.code.startsWith("Digit")) {
      const n = Number(e.code.replace("Digit", ""));
      if (n >= 1 && n <= 5) this.castSkill(n - 1);
    }
    if (e.code === "KeyE") this.interactNearest();
    if (e.code === "KeyF") this.tryPlaceOrBreak(true);
    if (e.code === "KeyG") this.tryPlaceOrBreak(false);
    if (e.code === "KeyP" && (this as any)._pendingParty) {
      this.send({ type: "party_accept" });
      (this as any)._pendingParty = false;
    }
    if (e.code === "KeyR" && useStore.getState().dead) {
      this.send({ type: "respawn" });
      useStore.getState().setDead(false);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.pointerLocked) return;
    this.yaw -= e.movementX * 0.004;
    this.pitch = Math.max(0.15, Math.min(1.2, this.pitch + e.movementY * 0.003));
  };

  private onWheel = (e: WheelEvent) => {
    this.distance = Math.max(4, Math.min(18, this.distance + e.deltaY * 0.01));
  };

  getLocalVitals() {
    if (!this.room) return { hp: 1, maxHp: 1, sp: MAX_SP, ep: MAX_EP, level: 1, name: "", classId: "bladewarden" as ClassId };
    const me = (this.room.state as any).players?.get(this.localId);
    if (!me) return { hp: 1, maxHp: 1, sp: MAX_SP, ep: MAX_EP, level: 1, name: "", classId: "bladewarden" as ClassId };
    return {
      hp: me.hp,
      maxHp: me.maxHp,
      sp: me.sp,
      ep: me.ep,
      level: me.level,
      name: me.name,
      classId: me.classId as ClassId,
    };
  }

  dispose() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.room?.leave();
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    document.removeEventListener("mousemove", this.onMouseMove);
    this.renderer.dispose();
  }
}

void EP_SEGMENT;
void createVoxelMesh;
