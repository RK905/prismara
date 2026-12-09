import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { ClassId } from "@lumerus/shared";
import { CLASSES } from "@lumerus/shared";
import { animateCharacter, createCharacterMesh, createMobMesh, createMountMesh, triggerAttack } from "../game/characters";
import { animateMobRig, type MobRig } from "../game/mobModels";

/** Dev-only contact sheet (open /#gallery): every hair style, three angles. */
/** #gallery?gear=1 puts a different armour set on each character. */
/** #gallery?yule=1 dresses everyone in the Yulekeeper set with each class's candy-cane weapon (?santa beside it to compare). */
/** #gallery?mobs=yule lines up the Christmas mobs beside the Sunveil mobs they are tiered against. */
const YULE_WEAPON: Record<ClassId, string> = { bladewarden: "yule_blade", embermage: "yule_staff", pathfinder: "yule_bow", duskblade: "yule_dagger" };
const MOB_ROW = [
  ["cube_slime", "jolly_slime"],
  ["meadow_sprout", "gingerbrute"],
  ["prism_mite", "tinsel_mite"],
  ["sunveil_brute", "coalheart"],
] as const;
/** #gallery?mobs=all: every mob family, walking, in the order you meet them. */
const ALL_MOBS: [string, boolean, boolean][] = [
  ["cube_slime", false, false],
  ["meadow_sprout", false, false],
  ["prism_mite", false, false],
  ["sunveil_brute", false, true],
  ["ember_wisp", false, false],
  ["ash_crawler", false, false],
  ["magma_golem", false, false],
  ["cinder_drake", false, true],
  ["frost_hare", false, false],
  ["ice_shardling", false, false],
  ["snow_stalker", false, false],
  ["frost_colossus", true, false],
  ["glass_acolyte", false, false],
  ["prism_sentinel", false, false],
  ["hollow_warden", true, false],
  ["forge_tyrant", true, false],
  ["glass_seraph", true, false],
  ["tinsel_mite", false, false],
];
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
    const yule = params.has("yule");
    const classes: ClassId[] = params.has("rogue")
      ? ["duskblade", "duskblade", "duskblade"]
      : yule
        ? ["bladewarden", "embermage", "pathfinder", "duskblade", "bladewarden", "embermage"]
        : ["bladewarden", "embermage", "pathfinder"];
    const all: THREE.Group[] = [];
    const angles = [0, 0.7, Math.PI];
    const mobs: THREE.Group[] = [];
    if (params.get("mobs") === "all") {
      // six to a row; ?a=<radians> turns them all, ?atk=<0..1> freezes a strike
      const turn = Number(params.get("a") ?? 0.5);
      ALL_MOBS.forEach(([type, boss, elite], i) => {
        const m = createMobMesh(type, boss, elite);
        const fit = 1.15 / Math.max(1.2, m.userData.bodyScale as number);
        m.scale.setScalar(fit);
        m.position.set(((i % 6) - 2.5) * 1.75, 1.6 - Math.floor(i / 6) * 2.1, 0);
        m.rotation.y = turn;
        scene.add(m);
        mobs.push(m);
      });
    } else if (params.has("mobs")) {
      // each Yule mob beside the mob of its tier, from three angles
      angles.forEach((angle, row) => {
        MOB_ROW.forEach((pair, col) =>
          pair.forEach((type, k) => {
            const elite = type === "sunveil_brute" || type === "coalheart";
            const m = createMobMesh(type, false, elite);
            m.scale.setScalar(0.62);
            m.position.set((col * 2 + k - 3.5) * 1.15, 1.1 - row * 2.1, 0);
            m.rotation.y = angle;
            scene.add(m);
          })
        );
      });
    }
    if (!params.has("mobs")) angles.forEach((angle, row) => {
      for (let i = 0; i < 6; i++) {
        const c = createCharacterMesh({
          classId: classes[i % classes.length],
          skin: i,
          hair: i,
          hairColor: [5, 0, 2, 4, 1, 6][i],
          eyes: i + 6 * (i % 3),
          outfit: i,
          ...(params.has("gear") ? GEAR_SETS[i] : {}),
          ...(params.has("santa") && (!yule || i % 2 === 1) ? { head: "santa_hat", chest: "santa_coat", legs: "santa_pants" } : {}),
          ...(yule && !(params.has("santa") && i % 2 === 1) ? { head: "yule_cap", chest: "yule_tunic", legs: "yule_leggings", weapon: YULE_WEAPON[classes[i % classes.length]] } : {}),
          ...(params.has("rogue") ? { weapon: ["thorn_dagger", "meadow_dagger", "prism_dagger", "frost_dagger", "", "ember_dagger"][i] } : {}),
        });
        c.position.set((i - 2.5) * 1.5, 1.7 - row * 2.1, 0);
        c.rotation.y = angle;
        scene.add(c);
        if (params.has("santa") && !yule && i % 2 === 1) {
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
          const cls = classes[i % classes.length];
          triggerAttack(c, CLASSES[cls].skills[Number(skill)].id, 0);
          const a = c.userData.attack as { dur: number };
          animateCharacter(c, 0, Number(params.get("u") ?? 0.5) * a.dur);
        } else animateCharacter(c, run ? 1 : 0, t);
      });
      const atk = params.has("atk") ? Number(params.get("atk")) : 0;
      for (const m of mobs) {
        const rig = m.userData.rig as MobRig | undefined;
        if (rig) animateMobRig(rig, t, run ? 1 : 0, atk);
      }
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
