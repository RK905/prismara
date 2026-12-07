import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { Appearance, ClassId } from "@lumerus/shared";
import { animateCharacter, createCharacterMesh } from "../game/characters";
import { blockTexture, spriteTexture } from "../game/textures";

interface Stage {
  scene: THREE.Scene;
  hero: THREE.Group | null;
  spin: number;
}

function block(id: number, x: number, y: number, z: number) {
  const side = new THREE.MeshLambertMaterial({ map: blockTexture(id, "side") });
  const top = new THREE.MeshLambertMaterial({ map: blockTexture(id, "top") });
  const bottom = new THREE.MeshLambertMaterial({ map: blockTexture(id, "bottom") });
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [side, side, top, bottom, side, side]);
  m.position.set(x, y - 0.5, z);
  m.receiveShadow = true;
  m.castShadow = true;
  return m;
}

function sprite(kind: "tuft" | "flower" | "flower2", x: number, z: number, s: number) {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ map: spriteTexture(kind), alphaTest: 0.45, side: THREE.DoubleSide });
  for (const r of [0, Math.PI / 2]) {
    const q = new THREE.Mesh(new THREE.PlaneGeometry(s, s), mat);
    q.position.y = s / 2;
    q.rotation.y = r + 0.5;
    g.add(q);
  }
  g.position.set(x, 0, z);
  return g;
}

/** The character standing on a little block island; drag to turn them. */
export function CharacterPreview({ classId, appearance }: { classId: ClassId; appearance: Appearance }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);

    scene.add(new THREE.HemisphereLight(0xdff1ff, 0x7fa650, 1.7));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
    sun.position.set(3.5, 6, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -4;
    sun.shadow.camera.right = sun.shadow.camera.top = 4;
    sun.shadow.bias = -0.0008;
    sun.shadow.radius = 4;
    scene.add(sun);

    // island: a plus-shaped grass platform with a path tile under the hero
    const island = new THREE.Group();
    for (let x = -2; x <= 2; x++) {
      for (let z = -2; z <= 1; z++) {
        if (Math.abs(x) === 2 && z === -2) continue;
        const center = x === 0 && (z === 0 || z === 1);
        island.add(block(center ? 13 : 1, x, 0, z));
        if (!(Math.abs(x) === 2 && z === 1)) island.add(block(2, x, -1, z));
      }
    }
    island.add(block(1, -2, 1, -1), block(1, -1, 1, -2), block(1, -2, 1, -2), block(1, -2, 2, -2));
    island.add(block(4, 2, 1, -1), block(4, 2, 2, -1), block(105, 2, 3, -1), block(105, 1, 3, -1), block(105, 2, 3, -2), block(105, 2, 4, -1));
    island.add(block(15, -1, 2.2, -2));
    for (const [k, x, z, s] of [
      ["tuft", -1.3, 0.2, 0.5],
      ["tuft", 1.4, 0.3, 0.45],
      ["flower", 1.1, -0.5, 0.5],
      ["flower2", -0.9, 0.3, 0.45],
      ["tuft", 0.9, -1.3, 0.55],
      ["flower", -1.5, -0.4, 0.4],
      ["tuft", -0.7, -1.2, 0.5],
    ] as const) {
      island.add(sprite(k, x, z, s));
    }
    scene.add(island);

    const s: Stage = { scene, hero: null, spin: 0.35 };
    stage.current = s;

    const resize = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // keep the hero comfortably framed on tall and wide stages alike
      const dist = camera.aspect < 0.9 ? 10.5 : 9;
      camera.position.set(0.7, 2.3, dist);
      camera.lookAt(0, 0.95, 0);
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let dragging = false;
    let lastX = 0;
    const down = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    };
    const up = () => (dragging = false);
    const move = (e: PointerEvent) => {
      // our own delta: movementX is unreliable for touch on some phones
      if (dragging) s.spin += (e.clientX - lastX) * 0.012;
      lastX = e.clientX;
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointermove", move);

    const clock = new THREE.Clock();
    let raf = 0;
    const tick = () => {
      const t = clock.getElapsedTime();
      if (s.hero) {
        s.hero.rotation.y += (s.spin - s.hero.rotation.y) * 0.18;
        animateCharacter(s.hero, 0, t);
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointermove", move);
      renderer.dispose();
      stage.current = null;
    };
  }, []);

  useEffect(() => {
    const s = stage.current;
    if (!s) return;
    const prevRot = s.hero?.rotation.y ?? s.spin;
    if (s.hero) s.scene.remove(s.hero);
    const hero = createCharacterMesh({ classId, ...appearance });
    hero.rotation.y = prevRot;
    // the blob shadow is redundant here: the stage has real shadows
    hero.children.forEach((c) => {
      if ((c as THREE.Mesh).geometry?.type === "CircleGeometry") c.visible = false;
    });
    s.hero = hero;
    s.scene.add(hero);
  }, [classId, appearance.skin, appearance.hair, appearance.hairColor, appearance.eyes, appearance.outfit]);

  return <canvas ref={ref} className="preview-canvas" />;
}
