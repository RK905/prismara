import { useEffect, useState } from "react";
import { ACHIEVEMENTS, ACHIEVEMENT_LIST, achievementValue, type AchievementCategory, type ClientMessage } from "@lumerus/shared";
import { useStore } from "./store";

/** Achievements and the titles they unlock. A worn title shows under your name for everyone. */

const CATEGORIES: AchievementCategory[] = ["Combat", "Life", "Adventure"];

function Trophy({ lit, size = 26 }: { lit: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <path
        d="M9 4h14v7a7 7 0 0 1-14 0zM9 6H4c0 5 2 8 6 8m13-8h5c0 5-2 8-6 8M13 18h6l1 5h-8zM9 27h14v3H9z"
        fill={lit ? "#ffd23f" : "rgba(255,255,255,0.18)"}
        stroke={lit ? "#24183a" : "rgba(255,255,255,0.35)"}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Achievements({ send, level, onClose }: { send: (msg: ClientMessage) => void; level: number; onClose: () => void }) {
  const progress = useStore((s) => s.progress);
  const quests = useStore((s) => s.quests);
  const [cat, setCat] = useState<AchievementCategory>("Combat");
  const done = Object.values(quests).filter((q) => q.status === "done").length;
  const got = new Set(progress.achievements);
  const worn = progress.title;

  return (
    <div className="bag-window ach-window" onPointerDown={(e) => e.stopPropagation()}>
      <div className="win-title">
        Achievements
        <span className="ach-count">
          {got.size}/{ACHIEVEMENT_LIST.length}
        </span>
        <button className="win-close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      <div className="ach-worn">
        <span>Title</span>
        <b>{worn ? `✦ ${ACHIEVEMENTS[worn]?.title} ✦` : "None"}</b>
        {worn && (
          <button className="shop-buy" onClick={() => send({ type: "title_set", id: null })}>
            Take it off
          </button>
        )}
      </div>
      <div className="cash-tabs">
        {CATEGORIES.map((c) => (
          <button key={c} className={cat === c ? "on" : ""} onClick={() => setCat(c)}>
            {c}
          </button>
        ))}
      </div>
      <div className="ach-list">
        {ACHIEVEMENT_LIST.filter((d) => d.category === cat).map((d) => {
          const have = got.has(d.id);
          const value = Math.min(d.goal, achievementValue(d, progress.stats, { level, quests: done }));
          return (
            <div key={d.id} className={`ach-row ${have ? "got" : ""}`}>
              <Trophy lit={have} />
              <div className="ach-text">
                <b>{d.title}</b>
                <small>
                  {d.description} · {d.shards} shards
                </small>
                {!have && (
                  <div className="ach-bar">
                    <i style={{ width: `${(value / d.goal) * 100}%` }} />
                    <span>
                      {value.toLocaleString("en-US")}/{d.goal.toLocaleString("en-US")}
                    </span>
                  </div>
                )}
              </div>
              {have &&
                (worn === d.id ? (
                  <span className="cash-have">Wearing</span>
                ) : (
                  <button className="shop-buy main" onClick={() => send({ type: "title_set", id: d.id })}>
                    Wear title
                  </button>
                ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The banner that drops in when an achievement unlocks. */
export function AchievementBanner({ onOpen }: { onOpen: () => void }) {
  const pop = useStore((s) => s.achievementPop);
  const [shown, setShown] = useState<typeof pop>(null);
  useEffect(() => {
    if (!pop) return;
    setShown(pop);
    const id = setTimeout(() => setShown(null), 4500);
    return () => clearTimeout(id);
  }, [pop]);
  const d = shown ? ACHIEVEMENTS[shown.id] : null;
  if (!d) return null;
  return (
    <button className="ach-banner" key={shown!.at} onClick={onOpen}>
      <Trophy lit size={38} />
      <span>
        <small>Achievement unlocked</small>
        <b>{d.title}</b>
        <small>New title! Tap to wear it.</small>
      </span>
    </button>
  );
}
