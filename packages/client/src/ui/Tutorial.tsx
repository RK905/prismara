import { useEffect, useRef, useState } from "react";
import type { World } from "../game/World";
import { useStore } from "./store";

/**
 * The first ten minutes, guided: walk, look, meet Mira, take her quest, read the map, go through
 * the gate, win a fight, check the bag. Each step ticks itself off when the player does it, so it
 * never stops play to explain; it only says what to try next and, where it helps, points the way.
 */

interface Ctx {
  world: World;
  moved: number;
  turned: number;
  showMap: boolean;
  showInv: boolean;
  /** XP or level went up since this step began: something was defeated. */
  won: boolean;
}

interface Step {
  id: string;
  title: string;
  text: (touch: boolean) => string;
  done: (c: Ctx) => boolean;
  /** Where the arrow points: a spot on a map. */
  goal?: { mapId: string; x: number; z: number; label: string };
}

const MIRA = { mapId: "solhaven", x: 44.5, z: 57.5, label: "Mira" };
const NORTH_GATE = { mapId: "solhaven", x: 48.5, z: 6.5, label: "North gate" };

const STEPS: Step[] = [
  {
    id: "move",
    title: "Find your feet",
    text: (t) => (t ? "Push the stick on the left to walk around." : "Walk with W A S D (or the arrow keys). Space jumps."),
    done: (c) => c.moved > 4,
  },
  {
    id: "look",
    title: "Look around",
    text: (t) => (t ? "Drag anywhere on the right to turn the camera. Pinch to zoom." : "Drag with the mouse to turn the camera. Scroll to zoom in and out."),
    done: (c) => c.turned > 0.9,
  },
  {
    id: "mira",
    title: "Meet Mira",
    text: (t) => `Mira is waiting by the shrine with a yellow ! over her head. Walk up to her and ${t ? "tap Talk" : "press E"}.`,
    done: () => !!useStore.getState().dialogue?.name.includes("Mira") || !!useStore.getState().quests.first_steps,
    goal: MIRA,
  },
  {
    id: "quest",
    title: "Take her quest",
    text: () => "Read what she has to say and accept First Steps. Quests show on the right of the screen.",
    done: () => !!useStore.getState().quests.first_steps,
    goal: MIRA,
  },
  {
    id: "map",
    title: "Open the map",
    text: (t) => (t ? "Open the menu and tap Map to see where you are and where the roads lead." : "Press N to open the world map. It shows where every road leads."),
    done: (c) => c.showMap,
  },
  {
    id: "gate",
    title: "Out into the meadow",
    text: (t) => `Follow the avenue north to the gate. At the swirling portal, ${t ? "tap Travel" : "press E"} to reach Sunveil Meadows.`,
    done: () => useStore.getState().mapId === "sunveil" || useStore.getState().quests.first_steps?.status === "done",
    goal: NORTH_GATE,
  },
  {
    id: "fight",
    title: "Your first fight",
    text: (t) =>
      t
        ? "Walk up to a slime and tap the attack button. Skills sit around it: try them too."
        : "Walk up to a slime and press 1 to attack. Keys 2 to 5 are your other skills.",
    done: (c) => c.won,
  },
  {
    id: "bag",
    title: "Check your bag",
    text: (t) => (t ? "Open the menu and tap Bag. Loot lands there, and better gear can be equipped with a tap." : "Press I to open your bag. Loot lands there; click gear to equip it."),
    done: (c) => c.showInv,
  },
];

const KEY = (charId: string) => `lumerus.tutorial.${charId}`;

/** New characters only: low level, and not finished or skipped before on this device. */
export function tutorialWanted(charId: string, level: number) {
  if (level > 4) return false;
  try {
    return localStorage.getItem(KEY(charId)) !== "done";
  } catch {
    return false;
  }
}

export function Tutorial({
  world,
  charId,
  touch,
  showMap,
  showInv,
  onClose,
}: {
  world: World | null;
  charId: string;
  touch: boolean;
  showMap: boolean;
  showInv: boolean;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(() => {
    const saved = Number(localStorage.getItem(KEY(charId)));
    return Number.isFinite(saved) ? Math.min(saved, STEPS.length) : 0;
  });
  const [arrow, setArrow] = useState<{ angle: number; dist: number } | null>(null);
  const [pop, setPop] = useState(false);
  const panels = useRef({ showMap, showInv });
  panels.current = { showMap, showInv };
  const mapId = useStore((s) => s.mapId);

  // per step: how far we've walked, how much we've turned, what XP we started on
  const track = useRef({ from: null as null | { x: number; z: number }, moved: 0, yaw: 0, turned: 0, xp: -1, level: -1 });

  useEffect(() => {
    localStorage.setItem(KEY(charId), String(index));
    track.current = { from: null, moved: 0, yaw: NaN, turned: 0, xp: -1, level: -1 };
    if (index > 0) {
      setPop(true);
      const id = setTimeout(() => setPop(false), 700);
      return () => clearTimeout(id);
    }
  }, [charId, index]);

  useEffect(() => {
    if (!world || index >= STEPS.length) return;
    const step = STEPS[index];
    const id = setInterval(() => {
      const tr = track.current;
      const pos = world.localPos;
      if (pos.lengthSq() === 0) return;
      if (!tr.from) tr.from = { x: pos.x, z: pos.z };
      tr.moved = Math.max(tr.moved, Math.hypot(pos.x - tr.from.x, pos.z - tr.from.z));
      if (Number.isNaN(tr.yaw)) tr.yaw = world.yaw;
      tr.turned += Math.abs(Math.atan2(Math.sin(world.yaw - tr.yaw), Math.cos(world.yaw - tr.yaw)));
      tr.yaw = world.yaw;
      const me = (world.room?.state as any)?.players?.get(world.localId);
      let won = false;
      if (me) {
        if (tr.xp < 0) {
          tr.xp = me.xp;
          tr.level = me.level;
        }
        won = me.level > tr.level || me.xp > tr.xp;
      }
      if (step.done({ world, moved: tr.moved, turned: tr.turned, ...panels.current, won })) {
        setIndex((i) => (i === STEPS.indexOf(step) ? i + 1 : i));
        return;
      }
      // the arrow: where the goal lies, turned to match the camera (up on screen is straight ahead)
      const g = step.goal;
      if (g && useStore.getState().mapId === g.mapId) {
        const dx = g.x - pos.x;
        const dz = g.z - pos.z;
        const dist = Math.hypot(dx, dz);
        const ahead = world.yaw + Math.PI;
        const rel = Math.atan2(dx, dz) - ahead;
        setArrow(dist > 3 ? { angle: -rel, dist } : null);
      } else setArrow(null);
    }, 150);
    return () => clearInterval(id);
  }, [world, index]);

  const finish = () => {
    localStorage.setItem(KEY(charId), "done");
    onClose();
  };

  if (index >= STEPS.length) {
    return (
      <div className="tutorial done">
        <div className="tutorial-head">
          <b>You're ready, Corebound</b>
        </div>
        <ul className="tutorial-tips">
          <li>Go back to Mira to finish First Steps: quests pay XP, shards and gear when you hand them in.</li>
          <li>Warden Pell's Bounty Board, north of the plaza, has three new jobs every day.</li>
          <li>Press {touch ? "the menu" : "H"} any time to see every control.</li>
          <li>Better gear opens new areas: the map shows what each one needs.</li>
        </ul>
        <button className="shop-buy main" onClick={finish}>
          Let's go
        </button>
      </div>
    );
  }

  const step = STEPS[index];
  const away = step.goal && step.goal.mapId !== mapId;
  return (
    <div className={`tutorial ${pop ? "pop" : ""}`}>
      <div className="tutorial-head">
        <span className="tutorial-count">
          {index + 1}/{STEPS.length}
        </span>
        <b>{step.title}</b>
        <button className="tutorial-skip" onClick={finish} title="Skip the tutorial">
          Skip
        </button>
      </div>
      <p>{away ? `Head back to Solhaven first: ${step.text(touch)}` : step.text(touch)}</p>
      <div className="tutorial-dots">
        {STEPS.map((s, i) => (
          <i key={s.id} className={i < index ? "done" : i === index ? "now" : ""} />
        ))}
      </div>
      {arrow && step.goal && (
        <div className="tutorial-arrow">
          <svg viewBox="0 0 40 40" width="34" height="34" style={{ transform: `rotate(${arrow.angle}rad)` }} aria-hidden="true">
            <path d="M20 3 34 31 20 24 6 31z" fill="#ffe27a" stroke="#24183a" strokeWidth="2.5" strokeLinejoin="round" />
          </svg>
          <span>
            {step.goal.label} · {Math.round(arrow.dist)}m
          </span>
        </div>
      )}
    </div>
  );
}
