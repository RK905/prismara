import { useEffect, useState, type ReactNode } from "react";
import { COSMETICS, INVITE_GEMS, INVITE_GEM_CAP, INVITE_LEVEL, INVITE_MILESTONES, type InviteState } from "@lumerus/shared";
import { fetchInvites } from "../net/api";
import { useStore } from "./store";
import { GemIcon } from "./CashShop";

/** The Friends tab of the cash shop: your invite link, what it has earned, and who joined with it. */
export function Invites({ art }: { art: (id: string) => ReactNode }) {
  const token = useStore((s) => s.token);
  // a payout changes the gems, so a change there means the list is worth asking for again
  const gems = useStore((s) => s.cash.gems);
  const [state, setState] = useState<InviteState | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!token) return;
    let live = true;
    fetchInvites(token)
      .then((s) => live && (setState(s), setError("")))
      .catch((e) => live && setError(e instanceof Error ? e.message : "Could not load your invites"));
    return () => void (live = false);
  }, [token, gems]);

  if (error) return <p className="inv-error">{error}</p>;
  if (!state) return <p className="inv-loading">Loading your invite link…</p>;

  const link = `${location.origin}/?invite=${state.code}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* the field is selectable, so it can still be copied by hand */
    }
  };
  const share = () => void navigator.share?.({ title: "Lumerus", text: "Come play Lumerus with me! A voxel MMO in your browser.", url: link }).catch(() => {});
  const waiting = state.friends.filter((f) => !f.counted).length;

  return (
    <div className="inv">
      <p className="inv-intro">
        Send your link to a friend. When one of their characters reaches level {INVITE_LEVEL}, you each get{" "}
        <b>{INVITE_GEMS} Prism Gems</b> and the <b>Kindred Sparks</b> aura.
      </p>

      <div className="inv-link">
        <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label="Your invite link" />
        <button className="btn" onClick={() => void copy()}>
          {copied ? "Copied!" : "Copy link"}
        </button>
        {"share" in navigator && (
          <button className="btn secondary" onClick={share}>
            Share
          </button>
        )}
      </div>

      <div className="inv-miles">
        {INVITE_MILESTONES.map((m) => {
          const done = state.counted >= m.friends;
          return (
            <div key={m.friends} className={`inv-mile ${done ? "done" : ""}`}>
              <span className="inv-art">{m.cosmetic ? art(m.cosmetic) : <GemIcon size={40} />}</span>
              <strong>{m.cosmetic ? COSMETICS[m.cosmetic]?.name ?? m.label : m.label}</strong>
              <span>
                {m.friends} friend{m.friends > 1 ? "s" : ""}
                {done ? " ✓" : ` · ${state.counted}/${m.friends}`}
              </span>
            </div>
          );
        })}
      </div>
      <p className="inv-note">
        Every friend who counts also gives you {INVITE_GEMS} gems (your first {INVITE_GEM_CAP} friends).
      </p>

      <h3 className="inv-head">
        Your friends <span>{state.counted} counted{waiting ? `, ${waiting} on the way` : ""}</span>
      </h3>
      {state.friends.length === 0 ? (
        <p className="inv-empty">Nobody has joined with your link yet.</p>
      ) : (
        <ul className="inv-list">
          {state.friends.map((f, i) => (
            <li key={`${f.joinedAt}-${i}`} className={f.counted ? "counted" : ""}>
              <span className="inv-name">{f.name ?? "New player"}</span>
              <span className="inv-level">{f.name ? `Lv ${f.level}` : "no character yet"}</span>
              {f.counted ? (
                <span className="inv-state ok">Counted ✓</span>
              ) : (
                <span className="inv-state">
                  <span className="inv-bar">
                    <i style={{ width: `${Math.min(100, (f.level / INVITE_LEVEL) * 100)}%` }} />
                  </span>
                  Lv {f.level}/{INVITE_LEVEL}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {state.invitedBy !== null || state.invitedCounted ? (
        <p className="inv-note">
          {state.invitedBy ?? "A friend"} invited you.{" "}
          {state.invitedCounted ? "You've both had your reward." : `Reach level ${INVITE_LEVEL} and you both get a reward.`}
        </p>
      ) : null}
    </div>
  );
}
