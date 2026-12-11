import { useEffect, useRef, useState } from "react";
import {
  DERBY_PRIZES,
  DERBY_SHOP,
  DERBY_TAKING_PART,
  DERBY_MAP,
  FISH,
  FISH_LIST,
  ITEMS,
  derbyGoal,
  fishSpeciesCaught,
  fishTrophies,
  formatWeight,
  professionLevel,
  bestRod,
  type ClientMessage,
  type FishRarity,
  type Water,
} from "@lumerus/shared";
import { useStore } from "./store";
import { ItemIcon } from "./icons";

const RARITY_COLOR: Record<FishRarity, string> = {
  common: "#d8e2ee",
  uncommon: "#6fe08a",
  rare: "#5cb6ff",
  epic: "#c58bff",
  legendary: "#ffb23f",
};
const RARITY_NAME: Record<FishRarity, string> = { common: "Common", uncommon: "Uncommon", rare: "Rare", epic: "Epic", legendary: "Legendary" };
const WATER_NAME: Record<Water, string> = { pond: "Pond", shore: "Shore", tidepool: "Tide pools", reef: "Reef", deep: "Deep water" };

/** A small side-on fish in the species' colour. */
export function FishShape({ color, size = 40, unknown = false }: { color: string; size?: number; unknown?: boolean }) {
  const body = unknown ? "#3a3156" : color;
  return (
    <svg width={size} height={size * 0.6} viewBox="0 0 40 24" aria-hidden="true">
      <path d="M2 12c5-8 17-10 26-4l8-6v20l-8-6c-9 6-21 4-26-4z" fill={body} stroke="#24183a" strokeWidth="1.6" strokeLinejoin="round" />
      {!unknown && <path d="M14 6c2 4 2 8 0 12" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.6" strokeLinecap="round" />}
      <circle cx="8" cy="11" r={unknown ? 0 : 1.8} fill="#24183a" />
      {unknown && (
        <text x="17" y="17" fontSize="13" fontWeight="900" fill="#8a7fb0" textAnchor="middle">
          ?
        </text>
      )}
    </svg>
  );
}

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}:${String(ss).padStart(2, "0")}`;
};

/* ------------------------------------------------------------ the fight */

/**
 * The reeling game: the fish darts along the bar; hold to push your green zone right, let go and
 * it drifts back. Keep the fish inside it to fill the meter. Space, E, or press and hold the bar.
 */
export function FishingGame({ send }: { send: (m: ClientMessage) => void }) {
  const fight = useStore((s) => s.fishFight);
  const [view, setView] = useState({ fish: 0.5, zone: 0.35, meter: 0.4, inside: false, left: 0 });
  const hold = useRef(false);

  useEffect(() => {
    if (!fight) return;
    const s = { fish: 0.5, target: 0.5, nextTurn: fight.grace, zone: 0.5 - fight.zone / 2, vel: 0, meter: fight.start, done: false };
    const down = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "KeyE") {
        hold.current = true;
        e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "KeyE") hold.current = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    let last = performance.now();
    let raf = 0;
    const finish = (ok: boolean) => {
      if (s.done) return;
      s.done = true;
      send({ type: "reel_end", ok });
    };
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - fight.startedAt) / 1000;
      // the fish picks somewhere new to swim now and then; harder fish dart further and more often
      if (t >= s.nextTurn) {
        const reach = 0.25 + fight.difficulty * 0.12;
        s.target = Math.min(0.97, Math.max(0.03, s.fish + (Math.random() * 2 - 1) * reach));
        s.nextTurn = t + (0.4 + Math.random()) / fight.jitter;
      }
      const dir = Math.sign(s.target - s.fish);
      s.fish += dir * Math.min(Math.abs(s.target - s.fish), fight.speed * dt);
      // the zone: held, it's pushed right; let go, it falls back left
      s.vel += (hold.current ? 2.6 : -2.2) * dt;
      s.vel = Math.max(-1.2, Math.min(1.2, s.vel));
      s.zone += s.vel * dt;
      if (s.zone < 0) {
        s.zone = 0;
        s.vel = Math.abs(s.vel) * 0.3;
      }
      if (s.zone > 1 - fight.zone) {
        s.zone = 1 - fight.zone;
        s.vel = -Math.abs(s.vel) * 0.3;
      }
      const inside = s.fish >= s.zone && s.fish <= s.zone + fight.zone;
      s.meter = Math.min(1, Math.max(0, s.meter + (inside ? fight.gain : t < fight.grace ? 0 : -fight.drain) * dt));
      const left = fight.maxMs / 1000 - t;
      setView({ fish: s.fish, zone: s.zone, meter: s.meter, inside, left });
      if (s.meter >= 1) return finish(true);
      if (s.meter <= 0 || left <= 0) return finish(false);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      hold.current = false;
    };
  }, [fight, send]);

  if (!fight) return null;
  const color = RARITY_COLOR[fight.rarity];
  return (
    <div
      className="fish-game"
      onPointerDown={(e) => {
        e.stopPropagation();
        hold.current = true;
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      }}
      onPointerUp={() => (hold.current = false)}
      onPointerCancel={() => (hold.current = false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="fish-game-head">
        <b style={{ color }}>{fight.difficulty >= 5 ? "Something huge is on the line!" : fight.difficulty >= 4 ? "A strong one!" : "Fish on!"}</b>
        <small>{Math.ceil(view.left)}s</small>
      </div>
      <div className={`fish-track ${view.inside ? "inside" : ""}`}>
        <i className="fish-zone" style={{ left: `${view.zone * 100}%`, width: `${fight.zone * 100}%` }} />
        <span className="fish-dot" style={{ left: `${view.fish * 100}%` }}>
          <FishShape color={color} size={30} />
        </span>
      </div>
      <div className="fish-meter">
        <i style={{ width: `${view.meter * 100}%` }} />
      </div>
      <small className="fish-help">Hold Space or E (or press and hold here) to keep the fish in the green</small>
    </div>
  );
}

/* --------------------------------------------------------- catch card */

export function CatchCard() {
  const c = useStore((s) => s.fishCatch);
  const setCatch = useStore((s) => s.setFishCatch);
  useEffect(() => {
    if (!c) return;
    const t = window.setTimeout(() => setCatch(null), c.record || c.trophy || c.first ? 6000 : 3800);
    return () => window.clearTimeout(t);
  }, [c, setCatch]);
  if (!c) return null;
  const sp = FISH[c.species];
  if (!sp) return null;
  const tags: string[] = [];
  if (c.record) tags.push("New server record!");
  else if (c.best) tags.push("Personal best");
  if (c.first) tags.push("New in your Fish Log");
  if (c.derbyPlace) tags.push(`Derby: you're #${c.derbyPlace}`);
  return (
    <div className={`catch-card r-${sp.rarity} ${c.trophy ? "trophy" : ""}`} onClick={() => setCatch(null)}>
      <FishShape color={sp.color} size={64} />
      <div className="catch-body">
        <small style={{ color: RARITY_COLOR[sp.rarity] }}>{RARITY_NAME[sp.rarity]}</small>
        <b>{sp.name}</b>
        <span className="catch-weight">
          {formatWeight(c.weight)}
          {c.trophy && <em title="Trophy-sized: top 15% for its kind"> ★ Trophy</em>}
        </span>
        {tags.length > 0 && <span className="catch-tags">{tags.join(" · ")}</span>}
        <small className="catch-xp">+{c.xp} Fishing XP</small>
      </div>
    </div>
  );
}

/* ------------------------------------------------------- derby banner */

/** On Coral Coast: the running derby with your place, or when the next one starts. */
export function DerbyBanner({ mapId, me, onOpen }: { mapId: string; me: string; onOpen: () => void }) {
  const derby = useStore((s) => s.derby);
  const [, tick] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => tick((n) => n + 1), 1000);
    return () => window.clearInterval(t);
  }, []);
  if (mapId !== DERBY_MAP || !derby) return null;
  const now = Date.now() + useStore.getState().derbySkew;
  if (!derby.active) {
    const wait = derby.slot.start - now;
    return (
      <button className="derby-banner idle" onClick={onOpen}>
        <b>Coral Derby</b>
        <span>
          in {clock(wait)} · {derbyGoal(derby.slot)}
        </span>
      </button>
    );
  }
  const mine = derby.board.findIndex((e) => e.name === me);
  const lead = derby.board[0];
  return (
    <button className="derby-banner live" onClick={onOpen}>
      <b>Coral Derby live</b>
      <span>
        {clock(derby.slot.end - now)} left · {derbyGoal(derby.slot)}
      </span>
      <small>
        {lead ? `Leader: ${lead.name}, ${formatWeight(lead.weight)}` : "No catches yet"}
        {mine >= 0 ? ` · You: #${mine + 1}` : ""}
      </small>
    </button>
  );
}

/* --------------------------------------------------------- the Fish Log */

export function FishLogWindow({ send, mapId, onClose }: { send: (m: ClientMessage) => void; mapId: string; onClose: () => void }) {
  const tab = useStore((s) => s.fishLogTab) ?? "log";
  const setTab = useStore((s) => s.setFishLogTab);
  const progress = useStore((s) => s.progress);
  const inventory = useStore((s) => s.inventory);
  const records = useStore((s) => s.fishRecords);
  const derby = useStore((s) => s.derby);
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => {
    send({ type: "fish_info" });
    const t = window.setInterval(() => send({ type: "fish_info" }), 15_000);
    return () => window.clearInterval(t);
  }, [send]);

  const log = progress.fishLog ?? {};
  const level = professionLevel(progress.professions.fishing ?? 0);
  const rod = bestRod(inventory, level);
  const medals = inventory.filter((s) => s.itemId === "derby_medal").reduce((n, s) => n + s.qty, 0);
  const recordOf = new Map(records.map((r) => [r.species, r]));
  const sel = pick ? FISH[pick] : null;
  const now = Date.now() + useStore.getState().derbySkew;

  return (
    <div className="bag-window fishlog-window" onPointerDown={(e) => e.stopPropagation()}>
      <div className="win-title">
        Fish Log
        <span className="cash-balance" title="Kinds caught">
          {fishSpeciesCaught(log)} / {FISH_LIST.length}
        </span>
        <button className="win-close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      <div className="cash-tabs">
        <button className={tab === "log" ? "on" : ""} onClick={() => setTab("log")}>
          Log
        </button>
        <button className={tab === "records" ? "on" : ""} onClick={() => setTab("records")}>
          Records
        </button>
        <button className={tab === "derby" ? "on" : ""} onClick={() => setTab("derby")}>
          Coral Derby
        </button>
      </div>

      {tab === "log" && (
        <>
          <div className="shop-head">
            Fishing {level} <small>{rod.name} · {fishTrophies(log)} trophies</small>
          </div>
          <div className="fish-grid">
            {FISH_LIST.map((sp) => {
              const e = log[sp.id];
              return (
                <button key={sp.id} className={`fish-cell r-${sp.rarity} ${e ? "" : "unknown"} ${pick === sp.id ? "on" : ""}`} onClick={() => setPick(pick === sp.id ? null : sp.id)} title={e ? sp.name : "Not caught yet"}>
                  <FishShape color={sp.color} size={36} unknown={!e} />
                  <small>{e ? sp.name : "???"}</small>
                  {e && e.trophies > 0 && <em>★</em>}
                </button>
              );
            })}
          </div>
          {sel && (
            <div className="fish-detail">
              <b style={{ color: RARITY_COLOR[sel.rarity] }}>{log[sel.id] ? sel.name : "Not caught yet"}</b>
              <small>
                {RARITY_NAME[sel.rarity]} · {sel.waters.map((w) => WATER_NAME[w]).join(", ")} · Fishing {sel.level}+
                {sel.rarity === "legendary" ? " · needs a Tidecaller Rod or better" : ""}
              </small>
              {log[sel.id] ? (
                <small>
                  Caught {log[sel.id].n} · Best {formatWeight(log[sel.id].best)} · Trophies {log[sel.id].trophies} (over {formatWeight(sel.weight[0] + (sel.weight[1] - sel.weight[0]) * 0.85)})
                </small>
              ) : (
                <small>Grows up to about {formatWeight(sel.weight[1])}.</small>
              )}
              {log[sel.id] && <p>{sel.description}</p>}
            </div>
          )}
          <p className="cash-note">Shore and tide pools take any rod. The reef needs a Bamboo Rod and Fishing 3, deep water off the pier a Coral Rod and Fishing 5. Marin on Coral Coast sells rods.</p>
        </>
      )}

      {tab === "records" && (
        <>
          <div className="shop-head">
            Heaviest ever landed <small>Every server, every player</small>
          </div>
          <div className="record-list">
            {FISH_LIST.map((sp) => {
              const r = recordOf.get(sp.id);
              const mine = log[sp.id];
              return (
                <div key={sp.id} className="record-row">
                  <FishShape color={sp.color} size={28} unknown={!mine} />
                  <span className="record-name">{mine ? sp.name : "???"}</span>
                  <span className="record-holder">{r ? `${formatWeight(r.weight)} · ${r.name}` : "No record yet"}</span>
                  <small>{mine ? `You: ${formatWeight(mine.best)}` : ""}</small>
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === "derby" && (
        <>
          {derby ? (
            derby.active ? (
              <div className="shop-head">
                Live now: {derbyGoal(derby.slot)} <small>{clock(derby.slot.end - now)} left</small>
              </div>
            ) : (
              <div className="shop-head">
                Next: {derbyGoal(derby.slot)} <small>starts in {clock(derby.slot.start - now)}</small>
              </div>
            )
          ) : (
            <div className="shop-head">Loading…</div>
          )}
          {derby?.active && (
            <ol className="derby-board">
              {derby.board.length === 0 && <li className="empty">No catches yet. Be the first!</li>}
              {derby.board.map((e, i) => (
                <li key={e.name}>
                  <b>{i + 1}.</b> {e.name}
                  <span>
                    {FISH[e.species]?.name} · {formatWeight(e.weight)}
                  </span>
                </li>
              ))}
            </ol>
          )}
          {!derby?.active && derby?.last && derby.last.board.length > 0 && (
            <>
              <div className="shop-head">
                Last derby <small>{derbyGoal(derby.last.slot)}</small>
              </div>
              <ol className="derby-board">
                {derby.last.board.map((e, i) => (
                  <li key={e.name}>
                    <b>{i + 1}.</b> {e.name}
                    <span>
                      {FISH[e.species]?.name} · {formatWeight(e.weight)}
                    </span>
                  </li>
                ))}
              </ol>
            </>
          )}
          <p className="cash-note">
            A derby runs every two hours on the even hour (UTC) for 20 minutes, only on Coral Coast. Prizes: 1st {DERBY_PRIZES[0].shards} shards + {DERBY_PRIZES[0].medals} medals, 2nd{" "}
            {DERBY_PRIZES[1].shards} + {DERBY_PRIZES[1].medals}, 3rd {DERBY_PRIZES[2].shards} + {DERBY_PRIZES[2].medals}. Everyone who weighs in gets {DERBY_TAKING_PART.shards} shards and a medal.
          </p>
          <div className="shop-head">
            Medal exchange <small>Old Tully, by the beach hut · you have {medals} medals</small>
          </div>
          <div className="bounty-shop">
            {DERBY_SHOP.map((o) => {
              const item = ITEMS[o.itemId];
              return (
                <div key={o.itemId} className="bounty-offer">
                  <span className="bounty-offer-icon">
                    <ItemIcon item={item} />
                  </span>
                  <span className="bounty-offer-body">
                    <b>{item.name}</b>
                    <small>{item.description}</small>
                  </span>
                  <button className="shop-buy main" disabled={medals < o.medals || mapId !== DERBY_MAP} onClick={() => send({ type: "derby_buy", itemId: o.itemId })} title={mapId !== DERBY_MAP ? "Trade with Old Tully on Coral Coast" : undefined}>
                    {o.medals} medals
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
