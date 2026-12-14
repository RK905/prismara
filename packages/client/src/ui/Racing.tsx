import { useEffect, useRef, useState } from "react";
import {
  KART_MAX_TIER,
  KART_PARTS,
  KART_STAT_IDS,
  MAP_LABELS,
  MOUNTS,
  RACE_DAILY_FULL,
  RACE_GRID,
  RACE_ITEMS,
  RACE_MAPS,
  RACE_MOUNT,
  RACE_MOUNT_WINS,
  RACE_POINTS,
  RACE_SHARDS,
  TRACK_OF_HOME,
  TRACK_SPECS,
  formatRaceTime,
  isRaceMap,
  kartUpgradeBlocker,
  kartUpgradeCost,
  ordinal,
  roadsterBlocker,
  utcDay,
  type ClientMessage,
  type RaceHome,
  type RaceItemId,
  type RaceMapId,
} from "@lumerus/shared";
import type { HudInfo, World } from "../game/World";
import { kartColorCss, raceBlip } from "../game/kart";
import { useStore } from "./store";

/** A small picture for each item, drawn in its own colour. */
export function RaceItemIcon({ id, size = 40 }: { id: RaceItemId; size?: number }) {
  const c = RACE_ITEMS[id].color;
  const ink = "#24183a";
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      {id === "spark" && <path d="M23 3 8 23h9l-3 14 16-21h-9z" fill={c} stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />}
      {id === "ward" && (
        <>
          <circle cx="20" cy="20" r="14" fill={c} fillOpacity="0.55" stroke={ink} strokeWidth="2.2" />
          <path d="M12 16a9 9 0 0 1 8-6" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
      {id === "puddle" && (
        <>
          <path d="M5 27c0-5 5-6 8-10s4-8 8-8 5 5 8 8 6 5 6 10-7 8-15 8S5 32 5 27z" fill={c} stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="15" cy="24" r="2" fill="#fff" fillOpacity="0.8" />
          <circle cx="24" cy="21" r="1.4" fill="#fff" fillOpacity="0.8" />
        </>
      )}
      {id === "wisp" && (
        <>
          <path d="M20 5c8 0 13 6 13 12s-5 11-12 11c-3 0-4 3-8 6 1-4-1-5-3-8-2-3-3-6-3-9C7 11 12 5 20 5z" fill={c} stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="16" cy="16" r="2.2" fill={ink} />
          <circle cx="25" cy="16" r="2.2" fill={ink} />
        </>
      )}
      {id === "gale" && (
        <>
          <path d="M6 15l14-6v22L6 25z" fill={c} stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M25 13c3 2 3 12 0 14M30 9c5 4 5 18 0 22" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

const secs = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/* ---------------------------------------------------------------- on track */

/** Everything on screen during a race: place, lap, clock, item, the field, the lights, and the result. */
export function RaceHud({ world, hud, touch }: { world: World | null; hud: HudInfo; touch: boolean }) {
  const race = useStore((s) => s.race);
  const skew = useStore((s) => s.raceSkew);
  const results = useStore((s) => s.raceResults);
  const [sure, setSure] = useState(false);
  const lastBeat = useRef("");
  const now = Date.now() + skew;
  const myId = world?.localId ?? "";
  const me = race?.racers.find((r) => r.id === myId);
  const track = race ? TRACK_SPECS[race.trackId] : null;

  // the lights: 3, 2, 1, then go for a moment
  const toGo = race ? race.goAt - now : 0;
  const lights = !race || race.phase === "waiting" ? null : toGo > 0 ? String(Math.min(3, Math.ceil(toGo / 1000))) : toGo > -1100 && race.phase === "racing" ? "GO!" : null;
  useEffect(() => {
    if (!lights || lights === lastBeat.current) return;
    lastBeat.current = lights;
    if (toGo < 3200) raceBlip(lights === "GO!" ? "go" : "tick");
  }, [lights, toGo]);

  if (!race) {
    return (
      <div className="race-hud">
        <div className="race-wait">Rolling out to the grid…</div>
      </div>
    );
  }
  const elapsed = me?.finishMs ?? (race.phase === "racing" ? Math.max(0, now - race.goAt) : 0);
  const finalLap = race.phase === "racing" && me && me.finishMs === null && me.lap === race.laps;
  const item = race.me.item;

  return (
    <div className="race-hud">
      <div className="race-place">
        <b>{me ? me.place : "-"}</b>
        <sup>{me ? ordinal(me.place).slice(-2) : ""}</sup>
        <small>of {race.racers.length}</small>
      </div>

      <div className="race-top">
        <div className="race-track">{track?.name}</div>
        <div className="race-lap">
          <span>
            Lap <b>{me ? me.lap : 1}</b>/{race.laps}
          </span>
          <span className="race-clock">{formatRaceTime(elapsed)}</span>
        </div>
        {finalLap && <div className="race-final">Final lap!</div>}
      </div>

      <button className={`race-item ${item ? "has" : ""}`} onClick={() => world?.raceAction("item")} disabled={!item} title={item ? RACE_ITEMS[item].description : "Drive through an item box"}>
        {item ? <RaceItemIcon id={item} size={44} /> : <span className="race-item-empty">?</span>}
        <small>{item ? RACE_ITEMS[item].name : "No item"}</small>
        {item && !touch && <kbd>E</kbd>}
      </button>

      <ol className="race-field">
        {race.racers.map((r) => (
          <li key={r.id} className={`${r.id === myId ? "me" : ""} ${r.finishMs !== null ? "home" : ""}`}>
            <b>{r.place}</b>
            <i style={{ background: kartColorCss(r.slot) }} />
            <span>{r.name}</span>
            {r.finishMs !== null ? <em>{formatRaceTime(r.finishMs)}</em> : r.bot ? <em className="npc">NPC</em> : null}
          </li>
        ))}
      </ol>

      {hud.kart && race.phase !== "results" && (
        <div className="race-dials">
          <div className={`race-speed ${hud.kart.boosting ? "boost" : ""}`}>
            <i style={{ width: `${Math.min(100, (hud.kart.speed / (hud.kart.top * 1.38)) * 100)}%` }} />
            <b>{Math.round(hud.kart.speed * 6)}</b>
            <small>km/h</small>
          </div>
          <div className={`race-drift ${hud.kart.drifting ? "on" : ""} ${hud.kart.charge >= 1 ? "full" : ""}`}>
            <i style={{ width: `${hud.kart.charge * 100}%` }} />
            <small>{hud.kart.charge >= 1 ? "Let go to boost!" : hud.kart.drifting ? "Drifting…" : touch ? "Hold Drift in a corner" : "Hold Space in a corner to drift"}</small>
          </div>
        </div>
      )}

      {race.phase === "waiting" && <div className="race-wait">Waiting for the other racers…</div>}
      {lights && <div key={lights} className={`race-lights ${lights === "GO!" ? "go" : ""}`}>{lights}</div>}
      {race.phase === "racing" && me?.finishMs === null && hud.kart?.wrongWay && <div className="race-warn">Wrong way!</div>}
      {race.phase === "racing" && me?.finishMs === null && race.me.offCourse && !hud.kart?.wrongWay && (
        <div className="race-warn soft">Off the course · {touch ? "tap Reset" : "press R"} to get back on the road</div>
      )}
      {race.phase === "racing" && me && me.finishMs !== null && !results && (
        <div className="race-wait done">
          Finished {ordinal(me.place)}! <small>The flag falls in {secs(race.endsAt - now)}</small>
        </div>
      )}

      {!results && (
        <div className="race-side">
          {touch && (
            <button className="shop-buy" onClick={() => world?.raceAction("reset")}>
              Reset
            </button>
          )}
          <button className={`shop-buy ${sure ? "danger" : ""}`} onClick={() => (sure ? world?.raceAction("exit") : (setSure(true), window.setTimeout(() => setSure(false), 3000)))}>
            {sure ? "Sure? No prize" : "Leave race"}
          </button>
        </div>
      )}
      {!touch && race.phase !== "results" && <div className="race-keys">W/S drive · A/D steer · Space drift · E item · R back on the road</div>}

      {results && <RaceResultsCard world={world} myId={myId} />}
    </div>
  );
}

function RaceResultsCard({ world, myId }: { world: World | null; myId: string }) {
  const results = useStore((s) => s.raceResults)!;
  const skew = useStore((s) => s.raceSkew);
  const progress = useStore((s) => s.progress);
  const [, tick] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => tick((n) => n + 1), 500);
    return () => window.clearInterval(t);
  }, []);
  const you = results.you;
  const wins = you?.wins ?? progress.racing.wins;
  const owned = progress.mounts.includes(RACE_MOUNT);
  return (
    <div className="race-results">
      <div className="death-card">
        <h2>{you ? (you.finishMs === null ? "Flag's down" : you.win ? "You won!" : `${ordinal(you.place)} place`) : "Race over"}</h2>
        <p>
          {TRACK_SPECS[results.trackId].name}
          {you?.record ? " · New track record!" : you?.best ? " · Personal best!" : ""}
        </p>
        <ol className="derby-board race-rows">
          {results.rows.map((r) => (
            <li key={r.id} className={r.id === myId ? "me" : ""}>
              <b>{r.place}.</b> {r.name}
              {r.bot && <em className="npc">NPC</em>}
              <span>
                {r.finishMs === null ? "did not finish" : formatRaceTime(r.finishMs)}
                {!r.bot && (r.points > 0 || r.shards > 0) && (
                  <>
                    {" · "}+{r.points} pts · <i className="shard-gem" /> {r.shards}
                  </>
                )}
              </span>
            </li>
          ))}
        </ol>
        {you && (
          <p className="race-career">
            {you.totalPoints.toLocaleString()} race points · {wins} win{wins === 1 ? "" : "s"}
            {!owned && (wins >= RACE_MOUNT_WINS ? ` · The ${MOUNTS[RACE_MOUNT].name} is waiting with the Rally Marshal!` : ` · ${RACE_MOUNT_WINS - wins} more for the ${MOUNTS[RACE_MOUNT].name}`)}
          </p>
        )}
        <button className="shop-buy main" onClick={() => world?.raceAction("exit")}>
          Back to {MAP_LABELS[TRACK_SPECS[results.trackId].home]} ({secs(results.leaveAt - (Date.now() + skew))})
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ in town */

/** While you are signed up and the window is shut: when the race leaves. */
export function RaceQueueChip({ send }: { send: (m: ClientMessage) => void }) {
  const queue = useStore((s) => s.raceQueue);
  const skew = useStore((s) => s.raceSkew);
  const open = useStore((s) => s.rallyOpen);
  const [, tick] = useState(0);
  const on = !!queue?.joined;
  useEffect(() => {
    if (!on) return;
    const t = window.setInterval(() => tick((n) => n + 1), 500);
    return () => window.clearInterval(t);
  }, [on]);
  if (!queue?.joined || open) return null;
  return (
    <div className="derby-banner race-chip">
      <b>{TRACK_SPECS[queue.trackId].name}</b>
      <span>
        {queue.entrants.length}/{RACE_GRID} signed up · leaves in {secs(queue.startsAt - (Date.now() + skew))}
      </span>
      <button className="shop-buy" onClick={() => useStore.getState().setRallyOpen(queue.trackId)}>
        Open
      </button>
      <button className="shop-buy" onClick={() => send({ type: "race_leave" })}>
        Leave
      </button>
    </div>
  );
}

type Tab = "race" | "garage" | "board";

/** The Rally window: sign up for a race, tune the kart, see who is fastest. */
export function RallyWindow({ send, mapId, onClose }: { send: (m: ClientMessage) => void; mapId: string; onClose: () => void }) {
  const open = useStore((s) => s.rallyOpen);
  const progress = useStore((s) => s.progress);
  const shards = useStore((s) => s.shards);
  const queue = useStore((s) => s.raceQueue);
  const board = useStore((s) => s.raceBoard);
  const skew = useStore((s) => s.raceSkew);
  const [tab, setTab] = useState<Tab>(open === "any" ? "garage" : "race");
  const [by, setBy] = useState<"points" | "wins">("points");
  const [, tick] = useState(0);
  // the track this hub's marshal runs, if we are standing in one
  const here = (TRACK_OF_HOME as Record<string, RaceMapId | undefined>)[mapId];
  const trackId = open && open !== "any" && isRaceMap(open) ? open : here;
  useEffect(() => {
    const pull = () => send({ type: "race_info", trackId });
    pull();
    const t = window.setInterval(pull, 3000);
    const c = window.setInterval(() => tick((n) => n + 1), 500);
    return () => {
      window.clearInterval(t);
      window.clearInterval(c);
    };
  }, [send, trackId]);

  const racing = progress.racing;
  const spec = trackId ? TRACK_SPECS[trackId] : null;
  const q = queue && queue.trackId === trackId ? queue : null;
  const owned = progress.mounts.includes(RACE_MOUNT);
  const blocker = roadsterBlocker(racing, progress.mounts);
  const today = racing.day === utcDay(Date.now() + skew) ? racing.today : 0;
  const rows = board ? (by === "points" ? board.byPoints : board.byWins) : [];
  const rank = board?.rank[by] ?? null;

  return (
    <div className="bag-window rally-window" onPointerDown={(e) => e.stopPropagation()}>
      <div className="win-title">
        Lumerus Rally
        <span className="cash-balance" title="Your shards">
          <i className="shard-gem" /> {shards.toLocaleString()}
        </span>
        <button className="win-close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      <div className="cash-tabs">
        <button className={tab === "race" ? "on" : ""} onClick={() => setTab("race")}>
          Race
        </button>
        <button className={tab === "garage" ? "on" : ""} onClick={() => setTab("garage")}>
          Garage
        </button>
        <button className={tab === "board" ? "on" : ""} onClick={() => setTab("board")}>
          Leaderboard
        </button>
      </div>

      {tab === "race" && (
        <>
          {spec && open !== "any" ? (
            <>
              <div className="shop-head">
                {spec.name} <small>3 laps · up to {RACE_GRID} karts</small>
              </div>
              <p className="cash-note rally-blurb">{spec.blurb}</p>
              <ol className="derby-board rally-queue">
                {(!q || q.entrants.length === 0) && <li className="empty">Nobody signed up yet. NPC racers fill the empty grid slots.</li>}
                {q?.entrants.map((e) => (
                  <li key={e.name}>
                    {e.name}
                    <span>
                      kart tier {e.tiers}
                      {e.ready ? " · ready" : ""}
                    </span>
                  </li>
                ))}
              </ol>
              <div className="rally-actions">
                {q?.joined ? (
                  <>
                    <span className="rally-timer">Leaves in {secs(q.startsAt - (Date.now() + skew))}</span>
                    <button className="shop-buy main" onClick={() => send({ type: "race_ready" })} title="The race leaves as soon as everyone signed up is ready">
                      Start now
                    </button>
                    <button className="shop-buy" onClick={() => send({ type: "race_leave" })}>
                      Leave
                    </button>
                  </>
                ) : (
                  <>
                    {q && q.entrants.length > 0 && <span className="rally-timer">Leaves in {secs(q.startsAt - (Date.now() + skew))}</span>}
                    <button className="shop-buy main" onClick={() => send({ type: "race_join", trackId: spec.id })} disabled={!!q && q.entrants.length >= RACE_GRID}>
                      {q && q.entrants.length > 0 ? "Join the race" : "Sign up"}
                    </button>
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="shop-head">
                The circuits <small>sign up with a Rally Marshal</small>
              </div>
              <ol className="derby-board">
                {RACE_MAPS.map((id) => (
                  <li key={id}>
                    {TRACK_SPECS[id].name}
                    <span>
                      {MAP_LABELS[TRACK_SPECS[id].home as RaceHome]}
                      {racing.best[id] ? ` · your best ${formatRaceTime(racing.best[id])}` : ""}
                    </span>
                  </li>
                ))}
              </ol>
            </>
          )}
          <div className="shop-head">
            Prizes <small>race points · shards</small>
          </div>
          <div className="rally-prizes">
            {RACE_POINTS.map((pts, i) => (
              <span key={i} className={i === 0 ? "first" : ""}>
                <b>{ordinal(i + 1)}</b>
                {pts} pts
                <em>
                  <i className="shard-gem" /> {RACE_SHARDS[i]}
                </em>
              </span>
            ))}
          </div>
          <p className="cash-note">
            Racing with other players pays more shards (+10% each, up to +50%). Shards are paid in full for your first {RACE_DAILY_FULL} races a day ({Math.min(today, RACE_DAILY_FULL)}/{RACE_DAILY_FULL} today); points and wins always count.
          </p>
          <div className="shop-head">
            {MOUNTS[RACE_MOUNT].name} <small>a car to drive anywhere, for {RACE_MOUNT_WINS} wins</small>
          </div>
          <div className="rally-roadster">
            <div className="rally-bar">
              <i style={{ width: `${Math.min(100, (racing.wins / RACE_MOUNT_WINS) * 100)}%` }} />
              <b>
                {Math.min(racing.wins, RACE_MOUNT_WINS)} / {RACE_MOUNT_WINS} wins
              </b>
            </div>
            {owned ? (
              progress.favMount === RACE_MOUNT ? (
                <button className="shop-buy" onClick={() => send({ type: "mount_pick", mountId: null })} title="V will call your usual mount again">
                  Garage it
                </button>
              ) : (
                <button className="shop-buy main" onClick={() => send({ type: "mount_pick", mountId: RACE_MOUNT })} title="V will call the roadster">
                  Drive it
                </button>
              )
            ) : (
              <button className="shop-buy main" disabled={!!blocker} onClick={() => send({ type: "race_redeem" })} title={blocker ?? "Claim your car"}>
                {blocker ? "Locked" : "Claim"}
              </button>
            )}
          </div>
          {owned && <p className="cash-note">{progress.favMount === RACE_MOUNT ? "Press V anywhere outside a race to drive it." : "Yours. Choose Drive it and V will call it."}</p>}
        </>
      )}

      {tab === "garage" && (
        <>
          <div className="shop-head">
            Your kart <small>upgrades are paid in shards and last forever</small>
          </div>
          <div className="rally-parts">
            {KART_STAT_IDS.map((id) => {
              const part = KART_PARTS[id];
              const tier = racing.upgrades[id];
              const cost = kartUpgradeCost(racing.upgrades, id);
              const why = kartUpgradeBlocker(racing.upgrades, id, shards);
              return (
                <div key={id} className="rally-part">
                  <div className="shop-text">
                    <b>{part.name}</b>
                    <small>
                      {part.description} {part.perTier} a tier.
                    </small>
                    <span className="rally-pips">
                      {Array.from({ length: KART_MAX_TIER }, (_, i) => (
                        <i key={i} className={i < tier ? "on" : ""} />
                      ))}
                    </span>
                  </div>
                  {cost === null ? (
                    <span className="rally-max">Max</span>
                  ) : (
                    <button className="shop-buy main" disabled={!!why} title={why ?? `Upgrade to tier ${tier + 1}`} onClick={() => send({ type: "race_upgrade", stat: id })}>
                      <i className="shard-gem" /> {cost.toLocaleString()}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <p className="cash-note">Karts are only for the track. NPC racers are tuned to the players they line up with, so a new kart still gets a fair race.</p>
        </>
      )}

      {tab === "board" && (
        <>
          <div className="rally-by">
            <button className={`shop-buy ${by === "points" ? "main" : ""}`} onClick={() => setBy("points")}>
              Points
            </button>
            <button className={`shop-buy ${by === "wins" ? "main" : ""}`} onClick={() => setBy("wins")}>
              Wins
            </button>
            <span>
              You: {racing.points.toLocaleString()} pts · {racing.wins} wins{rank ? ` · #${rank}` : ""}
            </span>
          </div>
          <ol className="derby-board rally-board">
            {!board && <li className="empty">Loading…</li>}
            {board && rows.length === 0 && <li className="empty">No races run yet. Be the first on the board!</li>}
            {rows.map((r, i) => (
              <li key={r.name}>
                <b>{i + 1}.</b> {r.name}
                <span>{by === "points" ? `${r.points.toLocaleString()} pts · ${r.wins} wins` : `${r.wins} wins · ${r.points.toLocaleString()} pts`}</span>
              </li>
            ))}
          </ol>
          <div className="shop-head">Track records</div>
          <ol className="derby-board">
            {RACE_MAPS.map((id) => {
              const rec = board?.records.find((r) => r.trackId === id);
              return (
                <li key={id}>
                  {TRACK_SPECS[id].name}
                  <span>
                    {rec ? `${formatRaceTime(rec.ms)} · ${rec.name}` : "no time set"}
                    {racing.best[id] ? ` · you ${formatRaceTime(racing.best[id])}` : ""}
                  </span>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );
}
