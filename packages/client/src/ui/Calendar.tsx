import { useEffect, useState, type ReactNode } from "react";
import { CALENDAR, COSMETICS, ITEMS, type CalendarReward, type ClientMessage } from "@lumerus/shared";
import { useStore } from "./store";
import { ItemIcon } from "./icons";
import { GemIcon } from "./CashShop";

/** The login calendar, a tab of the cash shop: 28 squares, one claimed per day. */

function RewardArt({ r, art }: { r: CalendarReward; art: (id: string) => ReactNode }) {
  if (r.cosmetic) return <span className="cal-art cosmetic">{art(r.cosmetic)}</span>;
  if (r.gems) return <GemIcon size={30} />;
  const it = r.items?.[0];
  if (it) return <ItemIcon item={ITEMS[it.itemId]} size={30} />;
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
      <path d="M16 3 27 12 16 29 5 12z" fill="#7ad8ff" stroke="#24183a" strokeWidth="2" strokeLinejoin="round" />
      <path d="M5 12h22M16 3v26" stroke="#24183a" strokeWidth="1.400" opacity="0.5" />
    </svg>
  );
}

function label(r: CalendarReward, owned: readonly string[]) {
  if (r.cosmetic) return owned.includes(r.cosmetic) ? `${r.fallbackShards} shards` : COSMETICS[r.cosmetic]?.name ?? r.cosmetic;
  if (r.gems) return `${r.gems} gems`;
  const it = r.items?.[0];
  if (it) return `${it.qty} × ${ITEMS[it.itemId]?.name ?? it.itemId}`;
  return `${r.shards} shards`;
}

function until(ms: number) {
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h ? `${h}h ${m}m` : `${m}m`;
}

export function Calendar({ send, art }: { send: (msg: ClientMessage) => void; art: (id: string) => ReactNode }) {
  const cash = useStore((s) => s.cash);
  const cal = cash.calendar;
  const [busy, setBusy] = useState(false);
  // the countdown ticks down from when the state arrived
  const [since] = useState(() => Date.now());
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => setBusy(false), [cal.claimed, cal.lastDay]);

  // a finished lap shows full until the next claim starts a new one
  const lapDone = cal.next === 0 && cal.claimed >= CALENDAR.length;
  const claimedOnLap = lapDone ? 0 : cal.claimed;
  const claim = () => {
    setBusy(true);
    send({ type: "calendar_claim" });
  };

  return (
    <div className="cal">
      <p className="cal-intro">
        Log in and claim one square a day. Missing a day doesn't reset anything. Day 7 and day 28 are cosmetics you can't buy.
      </p>
      <div className="cal-grid">
        {CALENDAR.map((r, i) => {
          const taken = i < claimedOnLap;
          const today = cal.next === i;
          const special = !!r.cosmetic;
          return (
            <div key={i} className={`cal-day ${taken ? "taken" : ""} ${today ? "today" : ""} ${special ? "special" : ""}`} title={label(r, cash.owned)}>
              <span className="cal-num">{i + 1}</span>
              <RewardArt r={r} art={art} />
              <small>{label(r, cash.owned)}</small>
              {taken && (
                <svg className="cal-check" viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="11" fill="#7ae08c" stroke="#24183a" strokeWidth="2" />
                  <path d="M6.500 12.500 10.500 16.500 17.500 8" fill="none" stroke="#24183a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </div>
          );
        })}
      </div>
      <div className="cal-foot">
        {cal.next !== null ? (
          <button className="shop-buy main cal-claim" disabled={busy} onClick={claim}>
            Claim day {cal.next + 1}: {label(CALENDAR[cal.next], cash.owned)}
          </button>
        ) : (
          <span className="cal-wait">Today's reward is claimed. The next one opens in {until(Math.max(0, cal.resetIn - (Date.now() - since)))}.</span>
        )}
      </div>
    </div>
  );
}
