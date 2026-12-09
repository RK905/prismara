import { useEffect, useState, useRef } from "react";
import { BUNDLES, COSMETICS, GEM_NAME, GEM_PACKS, bundlePrice, onSale, type ClientMessage, type CosmeticDef, type CosmeticKind } from "@lumerus/shared";
import { startGemCheckout } from "../net/api";
import { Calendar } from "./Calendar";
import { Invites } from "./Invites";
import { LegalLink } from "./legal";
import { useStore } from "./store";

export function GemIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d="M12 2 21 9l-9 13L3 9z" fill="#7ad8ff" stroke="#24183a" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M3 9h18M8.500 9 12 2l3.500 7L12 22z" fill="none" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M12 2 8.500 9h7z" fill="#e3f6ff" />
    </svg>
  );
}

const KIND_LABEL: Record<CosmeticKind, string> = { outfit: "Outfit", mount: "Mount", aura: "Aura" };

/** A small picture for each cosmetic, drawn here so the shop needs no image files. */
function Art({ id }: { id: string }) {
  const ink = { stroke: "#24183a", strokeWidth: 2, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  if (id === "santa_suit")
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d="M14 40c2-20 14-30 30-26 6 2 10 8 8 12-8-6-14-2-16 14z" fill="#d62f3a" {...ink} />
        <rect x="10" y="38" width="38" height="11" rx="5.500" fill="#fffaf2" {...ink} />
        <circle cx="52" cy="27" r="6" fill="#fffaf2" {...ink} />
      </svg>
    );
  if (id === "reindeer")
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d="M22 22 16 8m6 14-10-4m30 4 6-14m-6 14 10-4" fill="none" {...ink} stroke="#8a6a3c" strokeWidth="3.500" />
        <path d="M18 26c0-6 28-6 28 0v14c0 12-28 12-28 0z" fill="#9a6a44" {...ink} />
        <ellipse cx="32" cy="44" rx="9" ry="7" fill="#f3e2c8" {...ink} />
        <circle cx="32" cy="42" r="4.500" fill="#ff3b30" {...ink} />
        <circle cx="25" cy="32" r="2" fill="#24183a" />
        <circle cx="39" cy="32" r="2" fill="#24183a" />
      </svg>
    );
  if (id === "firefly_ring")
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <ellipse cx="32" cy="38" rx="22" ry="8" fill="none" stroke="#ffe27a" strokeWidth="2" strokeDasharray="4 5" />
        {[
          [12, 36, 4],
          [24, 46, 3.200],
          [42, 45, 4.200],
          [52, 35, 3],
          [32, 22, 5],
          [20, 20, 2.600],
          [46, 18, 3.400],
        ].map(([x, y, r]) => (
          <g key={`${x}${y}`}>
            <circle cx={x} cy={y} r={r * 2.200} fill="#fff6a0" opacity="0.35" />
            <circle cx={x} cy={y} r={r} fill="#fff6a0" {...ink} strokeWidth="1.400" />
          </g>
        ))}
      </svg>
    );
  if (id === "moonlit_fox")
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d="M44 40c10 0 14-10 10-18-2 8-8 10-12 10z" fill="#e4ecff" {...ink} />
        <path d="M16 12l6 12h20l6-12-10 8H26z" fill="#3b4a9e" {...ink} />
        <path d="M16 24h32l-4 16c-2 8-22 8-24 0z" fill="#3b4a9e" {...ink} />
        <path d="M26 40c2 6 10 6 12 0l-6-6z" fill="#e4ecff" {...ink} />
        <circle cx="26" cy="30" r="2.200" fill="#fff" />
        <circle cx="38" cy="30" r="2.200" fill="#fff" />
        <path d="M50 8a6 6 0 1 0 6 8 5 5 0 0 1-6-8z" fill="#ffe27a" {...ink} strokeWidth="1.600" />
      </svg>
    );
  if (id === "kindred_sparks")
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <ellipse cx="32" cy="40" rx="22" ry="8" fill="none" stroke="#ffb3d6" strokeWidth="2" strokeDasharray="3 5" />
        <path d="M32 50C18 40 14 32 18 25c3-6 11-6 14 1 3-7 11-7 14-1 4 7 0 15-14 25z" fill="#ff8fc8" {...ink} />
        {[
          [11, 34, 3],
          [53, 33, 3.400],
          [16, 16, 2.400],
          [49, 14, 2.800],
        ].map(([x, y, r]) => (
          <g key={`${x}${y}`}>
            <circle cx={x} cy={y} r={r * 2.200} fill="#ffd27a" opacity="0.35" />
            <circle cx={x} cy={y} r={r} fill="#ffe1a8" {...ink} strokeWidth="1.400" />
          </g>
        ))}
      </svg>
    );
  if (id === "kindred_lynx")
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d="M16 8l4 16h6zm32 0-4 16h-6z" fill="#2f9e8f" {...ink} />
        <path d="M16 8v-3m32 3v-3" {...ink} />
        <path d="M14 24h36l-4 16c-2 9-26 9-28 0z" fill="#2f9e8f" {...ink} />
        <path d="M12 30l-6 4 7 1m39-5 6 4-7 1" fill="#fff1d6" {...ink} />
        <path d="M24 40c2 7 14 7 16 0l-8-6z" fill="#fff1d6" {...ink} />
        <path d="M26 29l3 2m9-2-3 2" {...ink} />
        <circle cx="32" cy="36" r="2" fill="#24183a" />
      </svg>
    );
  if (id === "snowfall")
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d="M18 30a9 9 0 0 1 3-17 12 12 0 0 1 23 2 8 8 0 0 1 1 15z" fill="#fff" {...ink} />
        {[
          [20, 40],
          [32, 46],
          [44, 40],
          [26, 54],
          [38, 56],
        ].map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="2.800" fill="#fff" {...ink} strokeWidth="1.600" />
        ))}
      </svg>
    );
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="12" y="26" width="40" height="28" rx="4" fill="#d62f3a" {...ink} />
      <rect x="9" y="18" width="46" height="10" rx="3" fill="#ff5a66" {...ink} />
      <path d="M32 18v36" {...ink} stroke="#ffd75e" strokeWidth="5" />
      <path d="M32 18c-10-12-18 0-6 0m6 0c10-12 18 0 6 0" fill="#ffd75e" {...ink} />
    </svg>
  );
}

function Price({ gems }: { gems: number }) {
  return (
    <span className="cash-price">
      <GemIcon size={14} /> {gems.toLocaleString("en-US")}
    </span>
  );
}

export type CashTab = "daily" | "shop" | "yours" | "friends" | "gems";

export function CashShop({
  send,
  tryOn,
  onClose,
  initialTab,
}: {
  send: (msg: ClientMessage) => void;
  tryOn: (ids: string[] | null) => void;
  onClose: () => void;
  initialTab?: CashTab;
}) {
  const cash = useStore((s) => s.cash);
  const offset = useStore((s) => s.season.offset);
  const token = useStore((s) => s.token);
  // with a reward waiting, the shop opens on the calendar
  const [tab, setTab] = useState<CashTab>(() => initialTab ?? (useStore.getState().cash.calendar.next !== null ? "daily" : "shop"));
  /** The buyer asks for the gems at once; required before checkout (EU/UK right to cancel). */
  const [instant, setInstant] = useState(false);
  /** Listing waiting for its second click: buying takes two, so a stray tap never spends gems. */
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  /** What is being tried on: a cosmetic or a bundle id. Shown on your own character only. */
  const [trying, setTrying] = useState<string | null>(null);
  /** Shop shrunk to a small bar while trying on, so the character can be seen. */
  const [fitting, setFitting] = useState(false);
  const toggleTry = (id: string, items: string[]) => {
    const next = trying === id ? null : id;
    setTrying(next);
    setFitting(!!next);
    tryOn(next ? items : null);
  };
  // bought it: off comes the preview, and over to Yours where it can be worn for real
  useEffect(() => {
    if (!trying) return;
    const items = BUNDLES[trying]?.items ?? [trying];
    if (items.every((id) => cash.owned.includes(id))) {
      setTrying(null);
      setFitting(false);
      tryOn(null);
      setTab("yours");
    }
  }, [cash.owned, trying, tryOn]);
  // closing the shop, or leaving the shop tab, takes it off again
  const tryOnRef = useRef(tryOn);
  tryOnRef.current = tryOn;
  useEffect(() => () => tryOnRef.current(null), []);
  useEffect(() => {
    if (tab !== "shop" && trying) {
      setTrying(null);
      tryOn(null);
    }
  }, [tab, trying, tryOn]);
  const now = Date.now() + offset;

  // gems bought in the payment tab land on the account: ask again whenever this window is looked at
  useEffect(() => {
    const sync = () => send({ type: "cash_sync" });
    sync();
    window.addEventListener("focus", sync);
    return () => window.removeEventListener("focus", sync);
  }, [send]);

  const buy = (id: string, price: number) => {
    if (cash.gems < price) return setTab("gems");
    if (confirm !== id) return setConfirm(id);
    setConfirm(null);
    send({ type: "cash_buy", id });
  };

  const checkout = async (packId: string) => {
    if (!token) return;
    setError("");
    setBusy(packId);
    // opened straight from the click so the browser allows the new tab; pointed at Stripe once we have the address
    const tab = window.open("", "_blank");
    try {
      const url = await startGemCheckout(token, packId);
      if (tab) tab.location.href = url;
      else location.href = url;
    } catch (err) {
      tab?.close();
      setError(err instanceof Error ? err.message : "The payment page did not open. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const listings = Object.values(COSMETICS).filter((c) => onSale(c, now));
  const bundles = Object.values(BUNDLES).filter((b) => onSale(b, now));
  const owned = Object.values(COSMETICS).filter((c) => cash.owned.includes(c.id));

  const card = (c: CosmeticDef) => {
    const has = cash.owned.includes(c.id);
    return (
      <div key={c.id} className={`cash-card ${has ? "owned" : ""} ${trying === c.id ? "trying" : ""}`}>
        <div className="cash-art">
          <Art id={c.id} />
        </div>
        <span className="cash-kind">{KIND_LABEL[c.kind]}</span>
        <b>{c.name}</b>
        <small>{c.description}</small>
        {!has && (
          <button className={`shop-buy cash-try ${trying === c.id ? "on" : ""}`} onClick={() => toggleTry(c.id, [c.id])}>
            {trying === c.id ? "Take it off" : "Try on"}
          </button>
        )}
        {has ? (
          <span className="cash-have">Owned</span>
        ) : (
          <button className={`shop-buy main ${confirm === c.id ? "sure" : ""}`} onClick={() => buy(c.id, c.gems)}>
            {confirm === c.id ? "Tap again to buy" : <Price gems={c.gems} />}
          </button>
        )}
      </div>
    );
  };

  if (trying && fitting) {
    const c = COSMETICS[trying];
    const b = BUNDLES[trying];
    const price = c ? c.gems : bundlePrice(b, cash.owned);
    return (
      <div className="cash-fitting" onPointerDown={(e) => e.stopPropagation()}>
        <div>
          <b>Trying on {c?.name ?? b?.name}</b>
          <small>Only you can see it. Drag to turn the camera.</small>
        </div>
        <div className="cash-fitting-buttons">
          <button className={`shop-buy main ${confirm === trying ? "sure" : ""}`} onClick={() => buy(trying, price)}>
            {confirm === trying ? "Tap again to buy" : <Price gems={price} />}
          </button>
          <button className="shop-buy" onClick={() => toggleTry(trying, [])}>
            Take it off
          </button>
          <button className="shop-buy" onClick={() => setFitting(false)}>
            Back to shop
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bag-window cash-window" onPointerDown={(e) => e.stopPropagation()}>
      <div className="win-title">
        Cash Shop
        <span className="cash-balance" title={GEM_NAME}>
          <GemIcon /> {cash.gems.toLocaleString("en-US")}
        </span>
        <button className="win-close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      <div className="cash-tabs">
        {(["daily", "shop", "yours", "friends", "gems"] as const).map((t) => (
          <button key={t} className={tab === t ? "on" : ""} onClick={() => (setTab(t), setConfirm(null))}>
            {t === "daily" ? "Daily" : t === "shop" ? "Shop" : t === "yours" ? `Yours (${owned.length})` : t === "friends" ? "Invite" : "Get gems"}
            {t === "daily" && cash.calendar.next !== null && <span className="menu-badge">!</span>}
          </button>
        ))}
      </div>

      {tab === "daily" && <Calendar send={send} art={(id) => <Art id={id} />} />}
      {tab === "friends" && <Invites art={(id) => <Art id={id} />} />}

      {tab === "shop" && (
        <>
          {bundles.map((b) => {
            const price = bundlePrice(b, cash.owned);
            const all = b.items.every((id) => cash.owned.includes(id));
            return (
              <div key={b.id} className="cash-bundle">
                <div className="cash-art">
                  <Art id={b.id} />
                </div>
                <div>
                  <b>{b.name}</b>
                  <small>{b.description}</small>
                  <em>In the shop through December 30th. Yours to keep.</em>
                </div>
                {all ? (
                  <span className="cash-have">Owned</span>
                ) : (
                  <div className="cash-bundle-buy">
                    <button className={`shop-buy cash-try ${trying === b.id ? "on" : ""}`} onClick={() => toggleTry(b.id, b.items)}>
                      {trying === b.id ? "Take it off" : "Try it all on"}
                    </button>
                    <button className={`shop-buy main ${confirm === b.id ? "sure" : ""}`} onClick={() => buy(b.id, price)}>
                      {confirm === b.id ? "Tap again to buy" : <Price gems={price} />}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          {trying && (
            <p className="cash-trying">
              Trying on {COSMETICS[trying]?.name ?? BUNDLES[trying]?.name}. Only you can see it. Turn the camera to look all round.
            </p>
          )}
          {listings.length ? <div className="cash-grid">{listings.map(card)}</div> : <p className="cash-note">Nothing on the shelves right now. New things arrive with each season.</p>}
          <p className="cash-note">Cosmetics change how you look, never how hard you hit. They belong to your account, so every character can wear them.</p>
        </>
      )}

      {tab === "yours" &&
        (owned.length ? (
          <div className="cash-grid">
            {owned.map((c) => {
              const on = cash.worn[c.kind] === c.id;
              return (
                <div key={c.id} className={`cash-card ${on ? "worn" : ""}`}>
                  <div className="cash-art">
                    <Art id={c.id} />
                  </div>
                  <span className="cash-kind">{KIND_LABEL[c.kind]}</span>
                  <b>{c.name}</b>
                  <small>{c.kind === "mount" ? (on ? "Press V to ride." : "Pick it, then press V to ride.") : c.description}</small>
                  <button className={`shop-buy ${on ? "" : "main"}`} onClick={() => send({ type: "cash_wear", kind: c.kind, id: on ? null : c.id })}>
                    {c.kind === "mount" ? (on ? "Stop using" : "Use this mount") : on ? "Take off" : "Put on"}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="cash-note">You do not own any cosmetics yet. Have a look in the shop.</p>
        ))}

      {tab === "gems" && (
        <>
          <div className="cash-packs">
            {GEM_PACKS.map((p) => (
              <button key={p.id} className="cash-pack" disabled={!cash.payments || !instant || busy !== null} onClick={() => void checkout(p.id)}>
                {p.tag && <i>{p.tag}</i>}
                <GemIcon size={30} />
                <b>{p.gems.toLocaleString("en-US")}</b>
                <small>{p.label}</small>
                <span>{busy === p.id ? "Opening…" : `$${(p.cents / 100).toFixed(2)}`}</span>
              </button>
            ))}
          </div>
          {cash.payments && (
            <label className="agree cash-agree">
              <input type="checkbox" checked={instant} onChange={(e) => setInstant(e.target.checked)} />
              <span>
                Deliver my gems right away. I understand that once they arrive the purchase is final and I can no longer cancel it. See the{" "}
                <LegalLink to="refunds">Refund Policy</LegalLink>.
              </span>
            </label>
          )}
          {error && <p className="cash-note bad">{error}</p>}
          <p className="cash-note">
            {cash.payments
              ? "Payment opens in a new tab, handled by Stripe. Your gems arrive here a few seconds after you pay."
              : "Buying gems is not switched on yet. Check back soon."}
          </p>
        </>
      )}
    </div>
  );
}

/** Time to the ball drop, counted on the server's clock. Shown on Midnight Plaza, and in town on New Year's Eve. */
export function Countdown({ mapId }: { mapId: string }) {
  const { theme, dropAt, offset } = useStore((s) => s.season);
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(id);
  }, []);
  const plaza = mapId === "midnight_plaza";
  if (!dropAt || (!plaza && !(mapId === "solhaven" && theme === "newyear"))) return null;
  const left = dropAt - (Date.now() + offset);
  const year = new Date(dropAt + 12 * 3600_000).getUTCFullYear();
  if (left <= 0) return plaza ? <div className="countdown done">Happy New Year {year}!</div> : null;
  const s = Math.ceil(left / 1000);
  if (plaza && s <= 60) return <div className="countdown final aside">{s}</div>;
  const pad = (n: number) => String(n).padStart(2, "0");
  const d = Math.floor(s / 86400);
  const clock = `${d ? `${d}d ` : ""}${pad(Math.floor((s % 86400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
  return (
    <div className={`countdown ${plaza ? "aside" : ""}`}>
      <small>{plaza ? "The ball drops in" : "Ball drop at Midnight Plaza in"}</small>
      <b>{clock}</b>
      {!plaza && <small>Talk to Tolly by the shrine to go</small>}
    </div>
  );
}
