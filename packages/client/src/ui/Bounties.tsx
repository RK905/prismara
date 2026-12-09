import { useEffect, useState } from "react";
import {
  BOUNTIES,
  BOUNTY_CHEST,
  BOUNTY_MARKS,
  BOUNTY_SHARDS,
  BOUNTY_SHOP,
  ITEMS,
  WEEKLY_BOUNTIES,
  WEEKLY_REWARD,
  bountyProgress,
  msToBountyReset,
  rerollCost,
  type BountyDef,
  type ClientMessage,
} from "@lumerus/shared";
import { useStore } from "./store";
import { ItemIcon } from "./icons";

const KIND_ICON: Record<BountyDef["kind"], string> = { kill: "⚔", hunt: "⚔", collect: "◆", fish: "≈", gather: "⛏" };

function MarkIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" className="mark-icon">
      <path d="M8 1 10 6h5l-4 3.2L12.5 15 8 11.6 3.5 15 5 9.2 1 6h5z" fill="#ffc23f" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}m`;
};

/** The bounty board: today's three jobs, the weekly job, and the Mark Exchange. */
export function Bounties({ send, onClose }: { send: (msg: ClientMessage) => void; onClose: () => void }) {
  const progress = useStore((s) => s.progress);
  const inventory = useStore((s) => s.inventory);
  const shards = useStore((s) => s.shards);
  const [tab, setTab] = useState<"board" | "shop">("board");
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);
  const st = progress.bounties;
  const picks = st.picks.map((id) => BOUNTIES[id]).filter(Boolean);
  const weekly = WEEKLY_BOUNTIES[st.weeklyId];
  const used = st.rerolls.reduce((n, r) => n + (r ?? 0), 0);
  const nextReroll = rerollCost(used);
  const allDone = picks.length > 0 && picks.every((d) => st.claimed.includes(d.id));

  const card = (def: BountyDef, slot: number | null) => {
    const isWeekly = slot === null;
    const have = bountyProgress(def, st, inventory, isWeekly);
    const claimed = isWeekly ? st.weeklyClaimed : st.claimed.includes(def.id);
    const ready = !claimed && have >= def.count;
    return (
      <div key={def.id} className={`bounty-card ${ready ? "ready" : ""} ${claimed ? "claimed" : ""} ${isWeekly ? "weekly" : ""}`}>
        <span className="bounty-kind">{KIND_ICON[def.kind]}</span>
        <div className="bounty-body">
          <b>{def.label}</b>
          <span className="bounty-bar">
            <i style={{ width: `${(have / def.count) * 100}%` }} />
            <small>
              {have} / {def.count}
            </small>
          </span>
          <small className="bounty-pay">
            {isWeekly ? (
              <>
                <MarkIcon /> {WEEKLY_REWARD.marks} · {WEEKLY_REWARD.enchantCharges} enchant charges · big XP
              </>
            ) : (
              <>
                <MarkIcon /> {BOUNTY_MARKS[def.tier]} · {BOUNTY_SHARDS[def.tier]} shards · XP
              </>
            )}
          </small>
        </div>
        <div className="bounty-acts">
          {claimed ? (
            <span className="bounty-done">Done ✓</span>
          ) : ready ? (
            <button className="shop-buy main" onClick={() => send(isWeekly ? { type: "bounty_weekly" } : { type: "bounty_claim", id: def.id })}>
              Claim
            </button>
          ) : (
            !isWeekly && (
              <button className="shop-buy" onClick={() => send({ type: "bounty_reroll", slot: slot! })} title="Swap this bounty for another one">
                {nextReroll ? `Reroll · ${nextReroll}` : "Reroll (free)"}
              </button>
            )
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="bag-window bounty-window" onPointerDown={(e) => e.stopPropagation()}>
      <div className="win-title">
        Bounty Board
        <span className="cash-balance" title="Bounty Marks">
          <MarkIcon size={16} /> {progress.marks}
        </span>
        <button className="win-close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      <div className="cash-tabs">
        <button className={tab === "board" ? "on" : ""} onClick={() => setTab("board")}>
          Bounties
        </button>
        <button className={tab === "shop" ? "on" : ""} onClick={() => setTab("shop")}>
          Mark Exchange
        </button>
      </div>

      {tab === "board" && (
        <>
          <div className="shop-head">
            Today <small>New bounties in {clock(msToBountyReset(Date.now()))}</small>
          </div>
          <div className="bounty-list">{picks.map((d, i) => card(d, i))}</div>
          <button className={`bounty-chest ${allDone && !st.chestClaimed ? "ready" : ""}`} disabled={!allDone || st.chestClaimed} onClick={() => send({ type: "bounty_chest" })}>
            {st.chestClaimed ? "Today's chest opened ✓" : allDone ? `Open today's chest: ${BOUNTY_CHEST.marks} marks and XP` : `Finish all three for a bonus chest (${st.claimed.length}/3)`}
          </button>
          {weekly && (
            <>
              <div className="shop-head">
                This week <small>Resets Thursday 00:00 UTC</small>
              </div>
              {card(weekly, null)}
            </>
          )}
          <p className="cash-note">Hand bounties in to Warden Pell at the board on Solhaven's west road. Kills you share with your party count for everyone.</p>
        </>
      )}

      {tab === "shop" && (
        <>
          <div className="bounty-shop">
            {BOUNTY_SHOP.map((e) => {
              const item = e.itemId ? ITEMS[e.itemId] : undefined;
              return (
                <div key={e.id} className="bounty-offer">
                  <span className="bounty-offer-icon">{item ? <ItemIcon item={item} /> : <span className="bounty-charge">✦</span>}</span>
                  <span className="bounty-offer-body">
                    <b>{e.label}</b>
                    <small>{item?.description ?? "Banked toward your next enchant, like a failed attempt."}</small>
                  </span>
                  <button className="shop-buy main" disabled={progress.marks < e.marks} onClick={() => send({ type: "bounty_buy", entryId: e.id })}>
                    <MarkIcon /> {e.marks}
                  </button>
                </div>
              );
            })}
          </div>
          <p className="cash-note">Bought at the board. You have {shards.toLocaleString()} shards and {progress.marks} marks.</p>
        </>
      )}
    </div>
  );
}
