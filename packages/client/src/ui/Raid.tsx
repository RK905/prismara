import { useEffect, useState } from "react";
import { CORES, CORE_FAMILIES, CORE_SET_SIZE, coreBuyBlocker, coreSet, type ClientMessage, type CoreFamily } from "@prismara/shared";
import { useStore } from "./store";

type Send = (msg: ClientMessage) => void;

/** The strip at the top of the raid: who is here, what is left, what the group is doing. */
export function RaidBanner() {
  const raid = useStore((s) => s.raid);
  const [, tick] = useState(0);
  useEffect(() => {
    if (raid?.phase !== "countdown") return;
    const id = setInterval(() => tick((n) => n + 1), 200);
    return () => clearInterval(id);
  }, [raid?.phase]);
  if (!raid) return null;

  let line = "";
  let sub = "";
  if (raid.phase === "gathering") {
    line = `Gathering ${raid.players} / ${raid.need}`;
    sub = "The gate opens when the group is full. No fewer, no more.";
  } else if (raid.phase === "countdown") {
    line = `The gate opens in ${Math.max(0, Math.ceil(((raid.startAt ?? 0) - Date.now()) / 1000))}`;
    sub = "Everyone is here.";
  } else if (raid.phase === "trash") {
    line = `Clear the nave · ${raid.trashLeft} left`;
    sub = "Nothing here comes back unless the raid falls.";
  } else if (raid.phase === "boss") {
    line = "The Glass Seraph";
    sub = "Sidestep the lance. Step off the circles. Run to the lit ring for Requiem.";
  } else if (raid.phase === "wipe") {
    line = "The raid has fallen";
    sub = "The Cathedral is resetting.";
  } else {
    line = "Cathedral cleared";
    sub = "Leave by the door you came in.";
  }
  return (
    <div className={`raid-banner phase-${raid.phase}`}>
      <span className="raid-tag">Raid{raid.attempt > 1 ? ` · attempt ${raid.attempt}` : ""}</span>
      <b>{line}</b>
      <small>{sub}</small>
      {raid.phase === "gathering" && (
        <div className="raid-pips">
          {Array.from({ length: raid.need }, (_, i) => (
            <i key={i} className={i < raid.players ? "on" : ""} />
          ))}
        </div>
      )}
    </div>
  );
}

const clock = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Your own numbers for the run. Nobody else's are shown. */
export function RaidRecapCard() {
  const recap = useStore((s) => s.raidRecap);
  if (!recap) return null;
  return (
    <div className="death-overlay raid-recap">
      <div className="death-card">
        <h2>Cathedral cleared</h2>
        <p>
          {recap.paid
            ? `${recap.sigils} Cathedral Sigils. Sister Vael in Solhaven trades them for core shards.`
            : "You had already cleared it this week, so there are no sigils this time."}
        </p>
        <div className="recap-grid">
          <span>Time</span>
          <b>{clock(recap.durationMs)}</b>
          <span>Attempts</span>
          <b>{recap.attempts}</b>
          <span>Damage dealt</span>
          <b>
            {recap.damage.toLocaleString()} <small>{Math.round(recap.share * 100)}% of the raid</small>
          </b>
          <span>Damage taken</span>
          <b>{recap.taken.toLocaleString()}</b>
          <span>Times fallen</span>
          <b>{recap.deaths}</b>
        </div>
        <p className="recap-lock">Locked until Monday's reset.</p>
        <button className="btn" onClick={() => useStore.getState().setRaidRecap(null)}>
          Done
        </button>
      </div>
    </div>
  );
}

/** Sister Vael's window: four slots, the nine cores, and what three of a kind gives. */
export function CoresWindow({ send }: { send: Send }) {
  const npcId = useStore((s) => s.coresNpc);
  const progress = useStore((s) => s.progress);
  const [pick, setPick] = useState(0);
  if (!npcId) return null;
  const { cores, sigils } = progress;
  const set = coreSet(cores.slots);
  const count = (f: CoreFamily) => cores.slots.filter((id) => id && CORES[id]?.family === f).length;

  return (
    <div className="bag-window party-window cores-window">
      <div className="win-title">
        Core Shards
        <button className="win-close" onClick={() => useStore.getState().setCoresNpc(null)} aria-label="Close">
          ×
        </button>
      </div>
      <div className="shop-head">
        Equipped <small>Pick a slot, then a core you own.</small>
        <span className="sigil-count">
          <i className="sigil" /> {sigils} sigils
        </span>
      </div>
      <div className="core-slots">
        {cores.slots.map((id, i) => {
          const def = id ? CORES[id] : null;
          return (
            <button key={i} className={`core-slot ${pick === i ? "picked" : ""} ${def ? `fam-${def.family}` : "empty"}`} onClick={() => setPick(i)}>
              <i className="core-gem" />
              <b>{def ? def.name : `Slot ${i + 1}`}</b>
              <small>{def ? def.desc : "Empty"}</small>
              {def && (
                <span
                  className="core-clear"
                  role="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    send({ type: "core_equip", slot: i, coreId: null });
                  }}
                >
                  Remove
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="core-list">
        {(Object.keys(CORE_FAMILIES) as CoreFamily[]).map((f) => (
          <div key={f} className={`core-family fam-${f}`}>
            <div className={`core-family-head ${set === f ? "active" : ""}`}>
              <b>{CORE_FAMILIES[f].name}</b>
              <span>
                {count(f)} / {CORE_SET_SIZE} · {CORE_FAMILIES[f].set}
              </span>
            </div>
            {Object.values(CORES)
              .filter((c) => c.family === f)
              .map((c) => {
                const owned = cores.owned.includes(c.id);
                const worn = cores.slots.indexOf(c.id);
                const blocker = owned ? null : coreBuyBlocker(cores, sigils, c.id);
                return (
                  <div key={c.id} className={`pf-row core-row ${worn >= 0 ? "mine" : ""}`}>
                    <i className="core-gem" />
                    <span className="forge-what">
                      <b>{c.name}</b>
                      <small>{c.desc}</small>
                    </span>
                    {owned ? (
                      <button className="shop-buy" disabled={worn === pick} onClick={() => send({ type: "core_equip", slot: pick, coreId: c.id })}>
                        {worn === pick ? "Equipped" : worn >= 0 ? `Move to ${pick + 1}` : `Set in ${pick + 1}`}
                      </button>
                    ) : (
                      <button className="shop-buy main" disabled={!!blocker} title={blocker ?? ""} onClick={() => send({ type: "core_buy", npcId, coreId: c.id })}>
                        {c.cost} sigils
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
        ))}
      </div>
      <div className="forge-foot">
        <span className="forge-hint">A clear of the Glass Cathedral pays sigils once a week. Three cores of one family wake its set bonus.</span>
      </div>
    </div>
  );
}
