import { useState } from "react";
import { saveAccount } from "../net/api";
import { useStore } from "./store";

/**
 * Saving a guest account: an email and password, and everything on the account stays. Until
 * then the account lives only in this browser, so clearing it or switching device loses it.
 */
export function SaveAccount({ onClose }: { onClose: () => void }) {
  const token = useStore((s) => s.token);
  const savedAccount = useStore((s) => s.savedAccount);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      const data = await saveAccount(token, email, password);
      savedAccount(data.token, data.user.email);
      useStore.getState().showToast("Account saved. Log in with your email from any device.");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your account");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="save-shade" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="panel save-acct" onSubmit={(e) => void submit(e)} onKeyDown={(e) => e.stopPropagation()}>
        <button type="button" className="save-x" onClick={onClose} aria-label="Close">
          ×
        </button>
        {done ? (
          <>
            <h2>You're saved!</h2>
            <p className="auth-note">Your characters, items and gems are safe. Log in with {email} on any device.</p>
            <button type="button" className="btn" onClick={onClose}>
              Back to the game
            </button>
          </>
        ) : (
          <>
            <h2>Save your progress</h2>
            <p className="auth-note">
              You're playing as a guest, so this account only lives in this browser. Add an email and password to keep your characters and play on
              any device.
            </p>
            <div className="field">
              <label>Email</label>
              <input type="email" autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="field">
              <label>Password (8 or more characters)</label>
              <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            {error && <div className="error">{error}</div>}
            <button className="btn" type="submit" disabled={busy || !email.includes("@") || password.length < 8}>
              {busy ? "Saving…" : "Save my account"}
            </button>
          </>
        )}
      </form>
    </div>
  );
}
