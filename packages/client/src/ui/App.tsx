import { useEffect, useState, type ReactNode } from "react";
import { CLASS_LABELS, MAX_CHARS_PER_ACCOUNT, type ClassId, type Appearance } from "@lumerus/shared";
import { EYE_COLORS, EYE_SHAPES, HAIR_COLORS, HAIR_STYLES, OUTFITS, SKIN_TONES, eyeColorOf, eyeShapeOf } from "../game/characters";
import { ResetLinkExpired, SessionExpired, createCharacter, fetchInviteFrom, fetchMe, fetchWorldStats, countStep, login, playAsGuest, register, requestPasswordReset, resetPassword, type WorldStats } from "../net/api";
import { useStore } from "./store";
import { GameView } from "./GameView";
import { CharacterPreview } from "./CharacterPreview";
import { Gallery } from "./Gallery";
import { FullscreenIcon, useFullscreen } from "./fullscreen";
import { LegalLink, LegalLinks } from "./legal";
import { SaveAccount } from "./SaveAccount";
import { InstallButton } from "./install";

/** An invite link (?invite=CODE) is kept until an account is made, and taken out of the address bar. */
const INVITE_KEY = "lumerus.invite";
{
  const url = new URL(location.href);
  const code = url.searchParams.get("invite");
  // a tagged link (?ref=crazygames, ?utm_source=reddit) says where a visit came from; an invite link counts as "invite"
  const tag = url.searchParams.get("ref") || url.searchParams.get("utm_source") || (code ? "invite" : "");
  countStep("visit", { ref: document.referrer, ...(tag ? { tag } : {}) });
  for (const p of ["ref", "utm_source", "utm_medium", "utm_campaign"]) url.searchParams.delete(p);
  if (code) {
    localStorage.setItem(INVITE_KEY, code);
    url.searchParams.delete("invite");
  }
  const clean = url.pathname + url.search + url.hash;
  if (clean !== location.pathname + location.search + location.hash) history.replaceState(null, "", clean);
}

/** Who invited you, shown over the sign-up form. Says nothing for a link that isn't valid. */
function InvitedBy({ code }: { code: string }) {
  const [from, setFrom] = useState<{ name: string | null } | null>(null);
  useEffect(() => {
    let live = true;
    fetchInviteFrom(code)
      .then((f) => live && setFrom(f))
      .catch(() => {});
    return () => void (live = false);
  }, [code]);
  if (!from) return null;
  return (
    <div className="invited-by">
      <strong>{from.name ? `${from.name} invited you!` : "A friend invited you!"}</strong>
      <span>Create an account and reach level 10: you both get 100 Prism Gems and the Kindred Sparks aura.</span>
    </div>
  );
}

export function App() {
  const screen = useStore((s) => s.screen);
  const token = useStore((s) => s.token);
  const setCharacters = useStore((s) => s.setCharacters);
  const setScreen = useStore((s) => s.setScreen);

  // bumped to ask again when the server couldn't be reached
  const [meTry, setMeTry] = useState(0);
  useEffect(() => {
    if (!token) return;
    let retry: ReturnType<typeof setTimeout> | undefined;
    fetchMe(token)
      .then((data) => {
        setCharacters(data.characters);
        // a brand-new account has nothing to pick: straight to making a character
        if (!data.characters.length && useStore.getState().screen === "chars") setScreen("create");
        // the server knows best: a guest saved in another tab is no longer a guest here either
        if (data.user.guest !== useStore.getState().guest) useStore.setState({ guest: data.user.guest });
      })
      // log out only when the token is no good. A server that is down or restarting (a deploy) must
      // not: a guest has no password, so dropping their token would lose the account for good.
      .catch((e) => {
        if (e instanceof SessionExpired) useStore.getState().logout();
        else retry = setTimeout(() => setMeTry((n) => n + 1), 3000);
      });
    return () => clearTimeout(retry);
  }, [token, setCharacters, setScreen, meTry]);

  if (import.meta.env.DEV && location.hash.startsWith("#gallery")) return <Gallery />;
  if (screen === "game") return <GameView />;
  if (screen === "create") return <CreateScreen />;
  if (screen === "chars") return <CharsScreen />;
  return <AuthScreen />;
}

/** The secret in a password reset link, which lives after the # so it never reaches a server log. */
function resetSecret() {
  const m = location.hash.match(/^#reset=([A-Za-z0-9_-]+)/);
  return m ? m[1] : null;
}

function AuthScreen() {
  const setAuth = useStore((s) => s.setAuth);
  const [view, setView] = useState<"login" | "forgot" | "reset">(() => (resetSecret() ? "reset" : "login"));
  const [secret] = useState(resetSecret);
  const [password2, setPassword2] = useState("");
  const [sent, setSent] = useState("");
  const [expired, setExpired] = useState(false);
  const [email, setEmail] = useState(import.meta.env.DEV && !resetSecret() ? "hero@lumerus.local" : "");
  const [password, setPassword] = useState(import.meta.env.DEV && !resetSecret() ? "lumerus" : "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  /** Needed to create an account, not to log in. */
  const [agreed, setAgreed] = useState(false);
  const [invite] = useState(() => localStorage.getItem(INVITE_KEY));

  /** Which part of the form the error belongs to, so it shows next to the button that caused it. */
  const [errorAt, setErrorAt] = useState<"guest" | "account">("account");

  async function playNow() {
    countStep("play_click");
    setErrorAt("guest");
    if (!agreed) return setError("Tick the box to say you're 13 or older and agree to the Terms.");
    setBusy(true);
    setError("");
    try {
      const data = await playAsGuest(agreed, invite);
      localStorage.removeItem(INVITE_KEY);
      setAuth(data.token, null, true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function submit(mode: "login" | "register") {
    setErrorAt(mode === "register" && !agreed ? "guest" : "account");
    if (mode === "register" && !agreed) return setError("Tick the box above to create an account.");
    setBusy(true);
    setError("");
    try {
      const data = mode === "login" ? await login(email, password) : await register(email, password, agreed, invite);
      if (mode === "register") localStorage.removeItem(INVITE_KEY);
      setAuth(data.token, data.user.email);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  /** Leave the reset link behind: drop the secret from the address bar and history. */
  function forgetLink() {
    history.replaceState(null, "", location.pathname + location.search);
  }

  async function sendLink() {
    setBusy(true);
    setError("");
    try {
      setSent(await requestPasswordReset(email));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveNewPassword() {
    if (!secret) return;
    if (password !== password2) return setError("The two passwords don't match.");
    setBusy(true);
    setError("");
    try {
      const data = await resetPassword(secret, password);
      forgetLink();
      setAuth(data.token, data.user.email);
    } catch (e) {
      if (e instanceof ResetLinkExpired) {
        forgetLink();
        setExpired(true);
      }
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const back = () => {
    forgetLink();
    setView("login");
    setError("");
    setSent("");
    setExpired(false);
    setPassword("");
    setPassword2("");
  };

  if (view === "reset")
    return (
      <AuthFrame>
        <h2>Choose a new password</h2>
        {expired ? (
          <>
            <div className="error">{error}</div>
            <button className="btn" onClick={() => (back(), setView("forgot"))}>
              Send a new link
            </button>
          </>
        ) : (
          <form onSubmit={(e) => (e.preventDefault(), void saveNewPassword())}>
            <div className="field">
              <label>New password</label>
              <input type="password" autoComplete="new-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div className="field">
              <label>Type it again</label>
              <input type="password" autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} />
            </div>
            <p className="auth-note">At least 8 characters. Saving it signs you out everywhere else.</p>
            {error && <div className="error">{error}</div>}
            <button className="btn" type="submit" disabled={busy || password.length < 8 || !password2}>
              Save and log in
            </button>
          </form>
        )}
        <button className="link-btn" onClick={back}>
          Back to login
        </button>
      </AuthFrame>
    );

  if (view === "forgot")
    return (
      <AuthFrame>
        <h2>Forgot your password?</h2>
        {sent ? (
          <p className="auth-note big">{sent}</p>
        ) : (
          <form onSubmit={(e) => (e.preventDefault(), void sendLink())}>
            <p className="auth-note">Enter the email you signed up with and we'll send you a link to choose a new password.</p>
            <div className="field">
              <label>Email</label>
              <input type="email" autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {error && <div className="error">{error}</div>}
            <button className="btn" type="submit" disabled={busy || !email.includes("@")}>
              Send reset link
            </button>
          </form>
        )}
        <button className="link-btn" onClick={back}>
          Back to login
        </button>
      </AuthFrame>
    );

  return (
    <div className="auth-shell">
      <div>
        <h1 className="brand">LUMERUS</h1>
        <p className="tagline">Cube worlds. Corebound hearts. Adventure in your browser.</p>
        <div className="panel">
          <h2>Enter the shard</h2>
          {invite && <InvitedBy code={invite} />}
          <button className="btn play-now" disabled={busy} onClick={() => void playNow()}>
            Play now
            <small>No sign-up. Save your progress whenever you like.</small>
          </button>
          <label className="agree">
            <input type="checkbox" checked={agreed} onChange={(e) => (setAgreed(e.target.checked), setError(""))} />
            <span>
              I'm 13 or older and agree to the <LegalLink to="terms">Terms of Service</LegalLink> and{" "}
              <LegalLink to="privacy">Privacy Policy</LegalLink>.
            </span>
          </label>
          {error && errorAt === "guest" && <div className="error">{error}</div>}
          <div className="auth-or">
            <span>or use an account</span>
          </div>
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
          {error && errorAt === "account" && <div className="error">{error}</div>}
          <button className="btn secondary" disabled={busy} onClick={() => void submit("login")}>
            Login
          </button>
          <button className="btn secondary" disabled={busy} onClick={() => void submit("register")}>
            Create account
          </button>
          <button className="link-btn" onClick={() => (setView("forgot"), setError(""), setSent(""))}>
            Forgot password?
          </button>
        </div>
        <InstallButton className="link-btn install-btn on-dark" />
        <WorldStatsStrip />
        <LegalLinks />
      </div>
    </div>
  );
}

function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="auth-shell">
      <div>
        <h1 className="brand">LUMERUS</h1>
        <p className="tagline">Cube worlds. Corebound hearts. Adventure in your browser.</p>
        <div className="panel">{children}</div>
        <LegalLinks />
      </div>
    </div>
  );
}

const STAT_TILES: [keyof WorldStats, string][] = [
  ["online", "Online now"],
  ["heroes", "Heroes"],
  ["monstersSlain", "Monsters slain"],
  ["fishCaught", "Fish caught"],
  ["raidClears", "Raid clears"],
  ["guilds", "Guilds"],
];
const compactNumber = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/** Live world totals under the login panel, refreshed while the screen is open. */
function WorldStatsStrip() {
  const [stats, setStats] = useState<WorldStats | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => void fetchWorldStats().then((s) => live && s && setStats(s));
    load();
    const timer = setInterval(load, 30_000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, []);
  if (!stats) return null;
  return (
    <dl className="world-stats">
      {STAT_TILES.map(([key, label]) => (
        <div key={key} className={key === "online" ? "live" : undefined}>
          <dd title={stats[key].toLocaleString()}>{stats[key] < 10_000 ? stats[key].toLocaleString() : compactNumber.format(stats[key])}</dd>
          <dt>{label}</dt>
        </div>
      ))}
    </dl>
  );
}

function CharsScreen() {
  const fullscreen = useFullscreen();
  const characters = useStore((s) => s.characters);
  const selectCharacter = useStore((s) => s.selectCharacter);
  const setScreen = useStore((s) => s.setScreen);
  const logout = useStore((s) => s.logout);
  const email = useStore((s) => s.email);
  const guest = useStore((s) => s.guest);
  const [saving, setSaving] = useState(false);
  const leave = () => {
    if (guest && characters.length && !confirm("You're on a guest account. Logging out loses it for good unless you save it first. Log out anyway?")) return;
    logout();
  };
  const lobbyNotice = useStore((s) => s.lobbyNotice);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const picked = characters.find((c) => c.id === pickedId) ?? characters[0];
  const emptySlots = Math.max(0, MAX_CHARS_PER_ACCOUNT - characters.length);

  return (
    <div className="lobby">
      <div className="lobby-stage">
        {picked ? (
          <>
            <CharacterPreview classId={picked.classId} appearance={{ ...DEFAULT_LOOK, ...picked.appearance }} />
            <div className="stage-name">
              <small>
                Lv.{picked.level} {CLASS_LABELS[picked.classId]}
              </small>
              {picked.name}
            </div>
          </>
        ) : (
          <div className="stage-empty">Create your first Corebound to begin.</div>
        )}
        <div className="stage-hint">Drag to turn</div>
      </div>

      <aside className="lobby-panel">
        <header>
          <h2>Select Character</h2>
          {guest ? (
            <button className="guest-save" onClick={() => setSaving(true)}>
              Guest · <b>Save your progress</b>
            </button>
          ) : (
            <span>{email}</span>
          )}
        </header>
        {lobbyNotice && <div className="error">{lobbyNotice}</div>}
        <div className="slot-list">
          {characters.map((c) => (
            <button
              key={c.id}
              className={`slot ${picked?.id === c.id ? "on" : ""}`}
              onClick={() => setPickedId(c.id)}
              onDoubleClick={() => selectCharacter(c.id)}
            >
              <span className={`slot-emblem cls-${c.classId}`}>{CLASS_LABELS[c.classId][0]}</span>
              <span className="slot-body">
                <strong>{c.name}</strong>
                <em>{CLASS_LABELS[c.classId]}</em>
              </span>
              <span className="slot-lv">
                <small>Lv</small>
                {c.level}
              </span>
            </button>
          ))}
          {Array.from({ length: emptySlots }, (_, i) => (
            <button key={`empty-${i}`} className="slot empty" onClick={() => setScreen("create")}>
              + Create new character
            </button>
          ))}
        </div>
        <footer>
          {fullscreen.supported && (
            <button className="btn icon secondary" onClick={fullscreen.toggle} title={fullscreen.on ? "Leave fullscreen" : "Fullscreen"}>
              <FullscreenIcon on={fullscreen.on} size={20} />
            </button>
          )}
          <button className="btn icon secondary" onClick={leave} title="Log out">
            ⎋
          </button>
          <button className="btn" disabled={!picked} onClick={() => picked && selectCharacter(picked.id)}>
            Start
          </button>
        </footer>
        <InstallButton />
        <LegalLinks className="lobby-legal" />
      </aside>
      {saving && <SaveAccount onClose={() => setSaving(false)} />}
    </div>
  );
}

const DEFAULT_LOOK: Appearance = { skin: 0, hair: 0, hairColor: 0, eyes: 0, outfit: 0 };
const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;

const CLASS_INFO: { id: ClassId; role: string; blurb: string }[] = [
  { id: "bladewarden", role: "Melee · Tank", blurb: "Sword and shield. Guards allies, shatters foes." },
  { id: "embermage", role: "Ranged · Magic", blurb: "Bolts, novas and a blink through ash." },
  { id: "pathfinder", role: "Ranged · Agile", blurb: "Quick shots, volleys and a trail roll." },
  { id: "duskblade", role: "Melee · Rogue", blurb: "Twin daggers, a smoke veil and a step through shade." },
];

function Swatches({
  colors,
  value,
  onPick,
  label,
}: {
  colors: (number | [number, number])[];
  value: number;
  onPick: (i: number) => void;
  label: string;
}) {
  return (
    <div className="swatches" role="radiogroup" aria-label={label}>
      {colors.map((c, i) => (
        <button
          key={i}
          role="radio"
          aria-checked={value === i}
          aria-label={`${label} ${i + 1}`}
          className={value === i ? "on" : ""}
          style={{
            background: Array.isArray(c) ? `linear-gradient(135deg, ${hex(c[0])} 50%, ${hex(c[1])} 50%)` : hex(c),
          }}
          onClick={() => onPick(i)}
        />
      ))}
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
  const [look, setLook] = useState<Appearance>({ skin: 0, hair: 0, hairColor: 5, eyes: 0, outfit: 0 });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Appearance>) => setLook((l) => ({ ...l, ...patch }));
  const eyeColor = eyeColorOf(look.eyes);
  const eyeShape = eyeShapeOf(look.eyes);

  function randomize() {
    const r = (n: number) => Math.floor(Math.random() * n);
    setLook({
      skin: r(SKIN_TONES.length),
      hair: r(HAIR_STYLES.length),
      hairColor: r(HAIR_COLORS.length),
      eyes: r(EYE_COLORS.length) + 6 * r(EYE_SHAPES.length),
      outfit: r(OUTFITS.length),
    });
  }

  async function create() {
    if (!name.trim()) {
      setError("Give your character a name first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data = await createCharacter(token, { name: name.trim(), classId, appearance: look });
      const me = await fetchMe(token);
      setCharacters(me.characters);
      selectCharacter(data.character.id);
    } catch (e) {
      if (e instanceof SessionExpired) return useStore.getState().logout();
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="lobby">
      <div className="lobby-stage">
        <CharacterPreview classId={classId} appearance={look} />
        <div className="stage-name">
          <small>{CLASS_LABELS[classId]}</small>
          {name || "Corebound"}
        </div>
        <div className="stage-hint">Drag to turn</div>
      </div>

      <aside className="lobby-panel">
        <header>
          <h2>Customize Character</h2>
        </header>
        <div className="custom-scroll">
          <section>
            <h3>Name</h3>
            <input className="name-input" value={name} maxLength={16} onChange={(e) => setName(e.target.value)} placeholder="Enter a name" />
          </section>

          <section>
            <h3>Class</h3>
            <div className="class-row">
              {CLASS_INFO.map((c) => (
                <button key={c.id} className={`class-card cls-${c.id} ${classId === c.id ? "on" : ""}`} onClick={() => setClassId(c.id)}>
                  <strong>{CLASS_LABELS[c.id]}</strong>
                  <em>{c.role}</em>
                </button>
              ))}
            </div>
            <p className="class-blurb">{CLASS_INFO.find((c) => c.id === classId)!.blurb}</p>
          </section>

          <section>
            <h3>
              Hair <span>{HAIR_STYLES[look.hair]}</span>
            </h3>
            <div className="chip-row">
              {HAIR_STYLES.map((h, i) => (
                <button key={h} className={look.hair === i ? "on" : ""} onClick={() => set({ hair: i })}>
                  {h}
                </button>
              ))}
            </div>
            <Swatches label="Hair colour" colors={HAIR_COLORS} value={look.hairColor} onPick={(i) => set({ hairColor: i })} />
          </section>

          <section>
            <h3>
              Face <span>{EYE_SHAPES[eyeShape]}</span>
            </h3>
            <div className="chip-row">
              {EYE_SHAPES.map((h, i) => (
                <button key={h} className={eyeShape === i ? "on" : ""} onClick={() => set({ eyes: eyeColor + 6 * i })}>
                  {h}
                </button>
              ))}
            </div>
            <Swatches label="Eye colour" colors={EYE_COLORS} value={eyeColor} onPick={(i) => set({ eyes: i + 6 * eyeShape })} />
          </section>

          <section>
            <h3>Skin</h3>
            <Swatches label="Skin tone" colors={SKIN_TONES} value={look.skin} onPick={(i) => set({ skin: i })} />
          </section>

          <section>
            <h3>
              Outfit <span>{OUTFITS[look.outfit].name}</span>
            </h3>
            <Swatches
              label="Outfit"
              colors={OUTFITS.map((o) => [o.top, o.bottom] as [number, number])}
              value={look.outfit}
              onPick={(i) => set({ outfit: i })}
            />
          </section>
        </div>
        {error && <div className="error">{error}</div>}
        <footer>
          <button className="btn icon secondary" onClick={randomize} title="Randomize">
            ⚄
          </button>
          <button className="btn" disabled={busy} onClick={() => void create()}>
            Create
          </button>
          <button className="btn icon secondary" onClick={() => setScreen("chars")} title="Back">
            ↩
          </button>
        </footer>
      </aside>
    </div>
  );
}
