import { useEffect, useState } from "react";
import { CLASS_LABELS, type ClassId, type Appearance } from "@prismara/shared";
import { createCharacter, fetchMe, login, register } from "../net/api";
import { useStore } from "./store";
import { GameView } from "./GameView";

export function App() {
  const screen = useStore((s) => s.screen);
  const token = useStore((s) => s.token);
  const setCharacters = useStore((s) => s.setCharacters);
  const setScreen = useStore((s) => s.setScreen);

  useEffect(() => {
    if (!token) return;
    fetchMe(token)
      .then((data) => setCharacters(data.characters))
      .catch(() => useStore.getState().logout());
  }, [token, setCharacters]);

  if (screen === "game") return <GameView />;
  if (screen === "create") return <CreateScreen />;
  if (screen === "chars") return <CharsScreen />;
  return <AuthScreen />;
}

function AuthScreen() {
  const setAuth = useStore((s) => s.setAuth);
  const [email, setEmail] = useState("hero@prismara.local");
  const [password, setPassword] = useState("prismara");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(mode: "login" | "register") {
    setBusy(true);
    setError("");
    try {
      const data = mode === "login" ? await login(email, password) : await register(email, password);
      setAuth(data.token, data.user.email);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      <div>
        <h1 className="brand">PRISMARA</h1>
        <p className="tagline">Cube worlds. Corebound hearts. Adventure in your browser.</p>
        <div className="panel">
          <h2>Enter the shard</h2>
          <div className="field">
            <label>Email</label>
            <input value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="field">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && <div className="error">{error}</div>}
          <button className="btn" disabled={busy} onClick={() => void submit("login")}>
            Login
          </button>
          <button className="btn secondary" disabled={busy} onClick={() => void submit("register")}>
            Create account
          </button>
        </div>
      </div>
    </div>
  );
}

function CharsScreen() {
  const characters = useStore((s) => s.characters);
  const selectCharacter = useStore((s) => s.selectCharacter);
  const setScreen = useStore((s) => s.setScreen);
  const logout = useStore((s) => s.logout);
  const email = useStore((s) => s.email);

  return (
    <div className="chars-shell">
      <div className="panel" style={{ width: "min(480px, 100%)" }}>
        <h2>Characters</h2>
        <p style={{ color: "var(--muted)", marginTop: 0 }}>{email}</p>
        <div className="char-list">
          {characters.length === 0 && <p style={{ color: "var(--muted)" }}>No characters yet.</p>}
          {characters.map((c) => (
            <button key={c.id} className="char-card" onClick={() => selectCharacter(c.id)}>
              <strong>{c.name}</strong>
              <div style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
                {CLASS_LABELS[c.classId]} · Lv {c.level}
              </div>
            </button>
          ))}
        </div>
        <button className="btn" onClick={() => setScreen("create")}>
          Create character
        </button>
        <button className="btn secondary" onClick={logout}>
          Logout
        </button>
      </div>
    </div>
  );
}

function CreateScreen() {
  const token = useStore((s) => s.token)!;
  const setCharacters = useStore((s) => s.setCharacters);
  const setScreen = useStore((s) => s.setScreen);
  const selectCharacter = useStore((s) => s.selectCharacter);
  const [name, setName] = useState("");
  const [classId, setClassId] = useState<ClassId>("bladewarden");
  const [appearance, setAppearance] = useState<Appearance>({
    skin: 0,
    hair: 0,
    hairColor: 0,
    eyes: 0,
    outfit: 0,
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const classes: { id: ClassId; blurb: string }[] = [
    { id: "bladewarden", blurb: "Melee tank/DPS — sword, guard, shatter smash" },
    { id: "embermage", blurb: "Ranged magic — bolts, nova, ash blink" },
    { id: "pathfinder", blurb: "Ranged physical — shots, volley, trail roll" },
  ];

  async function create() {
    setBusy(true);
    setError("");
    try {
      const data = await createCharacter(token, { name, classId, appearance });
      const me = await fetchMe(token);
      setCharacters(me.characters);
      selectCharacter(data.character.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="chars-shell">
      <div className="panel" style={{ width: "min(520px, 100%)" }}>
        <h2>Create Corebound</h2>
        <div className="field">
          <label>Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ashveil" />
        </div>
        <div className="class-grid">
          {classes.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`class-opt ${classId === c.id ? "active" : ""}`}
              onClick={() => setClassId(c.id)}
            >
              <strong>{CLASS_LABELS[c.id]}</strong>
              <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>{c.blurb}</div>
            </button>
          ))}
        </div>
        <div className="field">
          <label>Hair style ({appearance.hair})</label>
          <input
            type="range"
            min={0}
            max={5}
            value={appearance.hair}
            onChange={(e) => setAppearance({ ...appearance, hair: Number(e.target.value) })}
          />
        </div>
        <div className="field">
          <label>Outfit tint ({appearance.outfit})</label>
          <input
            type="range"
            min={0}
            max={5}
            value={appearance.outfit}
            onChange={(e) => setAppearance({ ...appearance, outfit: Number(e.target.value) })}
          />
        </div>
        {error && <div className="error">{error}</div>}
        <button className="btn" disabled={busy} onClick={() => void create()}>
          Enter Prismara
        </button>
        <button className="btn secondary" onClick={() => setScreen("chars")}>
          Back
        </button>
      </div>
    </div>
  );
}
