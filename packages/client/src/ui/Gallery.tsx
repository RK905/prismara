import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { ClassId } from "@lumerus/shared";
import { CLASSES } from "@lumerus/shared";
import { animateCharacter, createCharacterMesh, createMountMesh, triggerAttack } from "../game/characters";

/** Dev-only contact sheet (open /#gallery): every hair style, three angles. */
/** #gallery?gear=1 puts a different armour set on each character. */
const GEAR_SETS = [
  { head: "leather_cap", chest: "cloth_vest", legs: "traveler_pants" },
  { head: "meadow_hood", chest: "meadow_tunic", legs: "meadow_greaves" },
  { head: "prism_helm", chest: "frost_mail", legs: "prism_greaves" },
  { head: "ember_helm", chest: "ember_mail", legs: "ember_greaves" },
  { head: "frost_helm", chest: "frost_mail", legs: "frost_greaves" },
  { head: "leather_cap", chest: "meadow_tunic", legs: "" },
];

export function Gallery() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#bfe3ff");
    const aspect = window.innerWidth / window.innerHeight;
    const h = 6.6;
    const camera = new THREE.OrthographicCamera((-h * aspect) / 2, (h * aspect) / 2, h / 2, -h / 2, 0.1, 50);
    const params = new URLSearchParams(location.hash.split("?")[1] ?? "");
    const run = params.get("anim") === "run";
    // ?z=<zoom>&x=<col>&y=<row> frames one part of the sheet
    const z = Number(params.get("z") ?? 1);
    camera.zoom = z;
    const cx = params.has("x") ? (Number(params.get("x")) - 2.5) * 1.5 : 0;
    const cy = params.has("y") ? 2.5 - Number(params.get("y")) * 2.1 : 0.6;
    camera.position.set(cx, cy, 10);
    camera.lookAt(cx, cy, 0);
    camera.updateProjectionMatrix();
    const classes: ClassId[] = params.has("rogue") ? ["duskblade", "duskblade", "duskblade"] : ["bladewarden", "embermage", "pathfinder"];
    const all: THREE.Group[] = [];
    const angles = [0, 0.7, Math.PI];
    angles.forEach((angle, row) => {
      for (let i = 0; i < 6; i++) {
        const c = createCharacterMesh({
          classId: classes[i % 3],
          skin: i,
          hair: i,
          hairColor: [5, 0, 2, 4, 1, 6][i],
          eyes: i + 6 * (i % 3),
          outfit: i,
          ...(params.has("gear") ? GEAR_SETS[i] : {}),
          ...(params.has("santa") ? { head: "santa_hat", chest: "santa_coat", legs: "santa_pants" } : {}),
          ...(params.has("rogue") ? { weapon: ["thorn_dagger", "meadow_dagger", "prism_dagger", "frost_dagger", "", "ember_dagger"][i] } : {}),
        });
        c.position.set((i - 2.5) * 1.5, 1.7 - row * 2.1, 0);
        c.rotation.y = angle;
        scene.add(c);
        if (params.has("santa") && i % 2 === 1) {
          // every other one rides the reindeer
          const mount = createMountMesh(0x9a6a44, 0xf3e2c8, "reindeer");
          mount.position.set(c.position.x, c.position.y, 0);
          mount.rotation.y = angle;
          c.position.y += 0.62;
          scene.add(mount);
        }
        all.push(c);
      }
    });
    let raf = 0;
    const clock = new THREE.Clock();
    const tick = () => {
      const t = clock.getElapsedTime();
      // ?skill=<0-4>&u=<0..1> freezes every character at that point of the attack
      const skill = params.get("skill");
      all.forEach((c, i) => {
        if (skill != null) {
          const cls = classes[i % 3];
          triggerAttack(c, CLASSES[cls].skills[Number(skill)].id, 0);
          const a = c.userData.attack as { dur: number };
          animateCharacter(c, 0, Number(params.get("u") ?? 0.5) * a.dur);
        } else animateCharacter(c, run ? 1 : 0, t);
      });
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(raf);
      renderer.dispose();
    };
  }, []);
  return <canvas ref={ref} style={{ width: "100vw", height: "100vh", display: "block" }} />;
}
