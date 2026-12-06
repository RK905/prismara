import * as THREE from "three";
import { CLASSES, type ClassId } from "@prismara/shared";

const SKIN = [0xffe0bd, 0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffd5c2];
const HAIR = [0x2b2b2b, 0x5c4033, 0xc4a35a, 0xf2f2f2, 0xd94f70, 0x4a90d9];
const OUTFIT = [0x4a90d9, 0xe85d4c, 0x3cb371, 0x9b59b6, 0xf39c12, 0x1abc9c];

function toonMat(color: number): THREE.MeshToonMaterial {
  const gradientMap = new THREE.DataTexture(
    new Uint8Array([80, 80, 80, 255, 180, 180, 180, 255, 255, 255, 255, 255]),
    3,
    1
  );
  gradientMap.needsUpdate = true;
  return new THREE.MeshToonMaterial({ color, gradientMap });
}

export function createCharacterMesh(opts: {
  classId: ClassId;
  skin: number;
  hair: number;
  hairColor: number;
  outfit: number;
  name?: string;
}): THREE.Group {
  const root = new THREE.Group();
  root.name = "character";

  const skin = SKIN[opts.skin % SKIN.length];
  const hair = HAIR[opts.hairColor % HAIR.length];
  const outfit = OUTFIT[opts.outfit % OUTFIT.length];
  const accent = new THREE.Color(CLASSES[opts.classId].color).getHex();

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.55, 4, 8), toonMat(outfit));
  body.position.y = 0.85;
  body.castShadow = true;
  root.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), toonMat(skin));
  head.position.y = 1.55;
  head.castShadow = true;
  root.add(head);

  const hairMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    toonMat(hair)
  );
  hairMesh.position.y = 1.68;
  hairMesh.rotation.x = 0.15 + opts.hair * 0.05;
  root.add(hairMesh);

  // Eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a1a2e });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), eyeMat);
  const eyeR = eyeL.clone();
  eyeL.position.set(-0.09, 1.58, 0.24);
  eyeR.position.set(0.09, 1.58, 0.24);
  root.add(eyeL, eyeR);

  // Arms
  const armMat = toonMat(outfit);
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.35, 3, 6), armMat);
  const armR = armL.clone();
  armL.position.set(-0.38, 0.95, 0);
  armR.position.set(0.38, 0.95, 0);
  root.add(armL, armR);

  // Legs
  const legMat = toonMat(0x2c3e50);
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.35, 3, 6), legMat);
  const legR = legL.clone();
  legL.position.set(-0.14, 0.3, 0);
  legR.position.set(0.14, 0.3, 0);
  root.add(legL, legR);

  // Weapon hint
  const weapon = new THREE.Mesh(
    opts.classId === "pathfinder"
      ? new THREE.BoxGeometry(0.08, 0.8, 0.08)
      : opts.classId === "embermage"
        ? new THREE.CylinderGeometry(0.04, 0.06, 0.9, 6)
        : new THREE.BoxGeometry(0.12, 0.7, 0.05),
    toonMat(accent)
  );
  weapon.position.set(0.45, 0.95, 0.1);
  weapon.rotation.z = opts.classId === "pathfinder" ? 0.2 : -0.3;
  root.add(weapon);

  // Nameplate later via CSS2D or sprite — simple sprite text substitute
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.roundRect(20, 12, 216, 40, 10);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 28px Nunito, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(opts.name || "Player", 128, 40);
  const tex = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
  );
  sprite.position.y = 2.15;
  sprite.scale.set(1.6, 0.4, 1);
  root.add(sprite);

  (root as any).userData.parts = { armL, armR, legL, legR, body };
  return root;
}

export function animateCharacter(root: THREE.Group, anim: number, t: number) {
  const parts = (root as any).userData.parts;
  if (!parts) return;
  const swing = anim === 1 ? Math.sin(t * 10) * 0.45 : anim === 2 ? Math.sin(t * 20) * 0.6 : 0;
  parts.armL.rotation.x = swing;
  parts.armR.rotation.x = -swing;
  parts.legL.rotation.x = -swing * 0.8;
  parts.legR.rotation.x = swing * 0.8;
  if (anim === 4) {
    root.rotation.x = Math.PI / 2;
  } else {
    root.rotation.x = 0;
  }
}

export function createMobMesh(type: string, isBoss: boolean, isElite: boolean): THREE.Group {
  const root = new THREE.Group();
  let color = 0x7bed9f;
  let scale = 1;
  if (type === "meadow_sprout") color = 0x2ed573;
  if (type === "prism_mite") color = 0x70a1ff;
  if (type === "sunveil_brute") {
    color = 0xffa502;
    scale = 1.6;
  }
  if (type === "hollow_warden" || isBoss) {
    color = 0xa55eea;
    scale = 2.4;
  }
  if (isElite) scale *= 1.3;

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.8, 0.8),
    toonMat(color)
  );
  body.position.y = 0.45 * scale;
  body.scale.setScalar(scale);
  body.castShadow = true;
  root.add(body);

  if (isBoss) {
    const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.35), toonMat(0xffeaa7));
    crown.position.y = 1.5 * scale;
    root.add(crown);
  }

  const eyes = new THREE.Mesh(
    new THREE.BoxGeometry(0.35 * scale, 0.12 * scale, 0.1),
    new THREE.MeshBasicMaterial({ color: 0x111111 })
  );
  eyes.position.set(0, 0.55 * scale, 0.42 * scale);
  root.add(eyes);

  return root;
}
