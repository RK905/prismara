import { useEffect, useMemo, useRef, useState } from "react";
import {
  CLASSES,
  ITEMS,
  MAP_LABELS,
  QUESTS,
  SHOPS,
  bagRoomFor,
  buyPrice,
  equipBlocker,
  gearTotals,
  objectiveLabel,
  objectiveTarget,
  questBlocker,
  questProgress,
  questReady,
  skillUnlocked,
  sellPrice,
  statsFor,
  turnInNpc,
  type ClassId,
  type ItemDef,
  type QuestDef,
} from "@prismara/shared";
import { HAIR_COLORS, SKIN_TONES, paintFace } from "../game/characters";
import { World, type HudInfo } from "../game/World";
import { useStore } from "./store";
import { ItemIcon, SkillIcon, SlotIcon } from "./icons";

const MAP_SUBTITLES: Record<string, string> = {
  solhaven: "Town of the Prism Core",
  sunveil: "Field · Recommended Lv 1–8",
  housing: "Your Homestead",
  hollow_prism: "Dungeon · Party of up to 4",
};

const CHANNELS = [
  { id: "global", label: "All" },
  { id: "proximity", label: "Near" },
  { id: "party", label: "Party" },
] as const;

const BAG_SLOTS = 24;
const NPC_NAMES: Record<string, string> = { mira: "Mira the Guide", borin: "Borin the Vendor", selene: "Selene of the Board" };

function RewardList({ quest, classId }: { quest: QuestDef; classId: ClassId }) {
  const r = quest.rewards;
  const items = [...(r.items ?? [])];
  const ci = r.classItem?.[classId];
  if (ci) items.push({ itemId: ci, qty: 1 });
  return (
    <div className="rewards">
      <span className="rw xp">{r.xp} EXP</span>
      <span className="rw shards">
        <i className="shard-gem" /> {r.shards}
      </span>
      {items.map((it) => (
        <span key={it.itemId} className={`rw item r-${ITEMS[it.itemId]?.rarity ?? "common"}`}>
          <ItemIcon item={ITEMS[it.itemId]} size={16} /> {ITEMS[it.itemId]?.name ?? it.itemId}
          {it.qty > 1 && ` ×${it.qty}`}
        </span>
      ))}
    </div>
  );
}
const EQUIP_SLOTS = ["weapon", "head", "chest", "legs", "accessory"] as const;

function Stat({ label, base, bonus }: { label: string; base: number; bonus: number }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <b>
        {Math.round(base + bonus)}
        {bonus > 0 && <i>+{bonus}</i>}
      </b>
    </div>
  );
}

/** Item tooltip. `versus` is what's worn in that slot (null = nothing), used to show the change on equip. */
function ItemTip({ item, versus, blocker, action }: { item: ItemDef; versus?: ItemDef | null; blocker?: string | null; action?: string }) {
  const rows: [string, number, number][] = [
    ["ATK", item.atk ?? 0, versus?.atk ?? 0],
    ["DEF", item.def ?? 0, versus?.def ?? 0],
    ["HP", item.hp ?? 0, versus?.hp ?? 0],
  ];
  return (
    <span className="tip">
      <strong className={`r-${item.rarity}`}>{item.name}</strong>
      <em>
        {item.rarity} {item.slot ?? item.type}
      </em>
      {rows.map(([label, v, old]) => {
        if (!v && !(versus !== undefined && old)) return null;
        const d = v - old;
        return (
          <span key={label} className="tip-stat">
            {label} +{v}
            {versus !== undefined && d !== 0 && <b className={d > 0 ? "up" : "down"}>{d > 0 ? `▲ ${d}` : `▼ ${-d}`}</b>}
          </span>
        );
      })}
      {item.heal && !item.description.includes("Restores") ? <span>Restores {item.heal} HP</span> : null}
      {item.classId && <span className={blocker === "Wrong class" ? "req bad" : "req"}>{CLASSES[item.classId].name} only</span>}
      {item.level && <span className={blocker?.startsWith("Requires") ? "req bad" : "req"}>Requires level {item.level}</span>}
      {item.description}
      {action && <i>{action}</i>}
    </span>
  );
}

export function GameView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const minimapRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<World | null>(null);
  const token = useStore((s) => s.token)!;
  const characterId = useStore((s) => s.selectedCharacterId)!;
  const inventory = useStore((s) => s.inventory);
  const equipment = useStore((s) => s.equipment);
  const shards = useStore((s) => s.shards);
  const chat = useStore((s) => s.chat);
  const mapId = useStore((s) => s.mapId);
  const dialogue = useStore((s) => s.dialogue);
  const party = useStore((s) => s.party);
  const dead = useStore((s) => s.dead);
  const banner = useStore((s) => s.banner);
  const toast = useStore((s) => s.toast);
  const loot = useStore((s) => s.loot);
  const quests = useStore((s) => s.quests);
  const shopId = useStore((s) => s.shop);
  const shop = shopId ? SHOPS[shopId] : undefined;
  const [shopHover, setShopHover] = useState<string | null>(null);
  const [showQuests, setShowQuests] = useState(false);
  const look = useStore((s) => s.characters.find((c) => c.id === s.selectedCharacterId)?.appearance);
  const [vitals, setVitals] = useState({
    hp: 100,
    maxHp: 100,
    sp: 100,
    ep: 120,
    level: 1,
    name: "",
    classId: "bladewarden" as ClassId,
  });
  const [hud, setHud] = useState<HudInfo>({ prompt: null, target: null, xp: 0, xpNext: 1, cooldowns: [], x: 0, z: 0 });
  const [chatText, setChatText] = useState("");
  const [showInv, setShowInv] = useState(false);
  const [showKeys, setShowKeys] = useState(true);
  const [page, setPage] = useState(0);
  const portraitRef = useRef<HTMLCanvasElement>(null);
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]["id"]>("global");
  const chatEnd = useRef<HTMLDivElement>(null);
  const chatInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const minimap = minimapRef.current;
    if (!canvas || !minimap) return;
    const world = new World(canvas, minimap);
    worldRef.current = world;
    if (import.meta.env.DEV) (window as any).__world = world;
    void world.connect(token, characterId, "solhaven");
    const id = setInterval(() => {
      setVitals(world.getLocalVitals());
      setHud(world.getHudInfo());
    }, 60);
    return () => {
      clearInterval(id);
      world.dispose();
    };
  }, [token, characterId]);

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ block: "end" });
  }, [chat]);

  useEffect(() => setPage(0), [dialogue]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === "INPUT") return;
      if (e.code === "KeyI" || e.code === "KeyB") setShowInv((v) => !v);
      if (e.code === "KeyH") setShowKeys((v) => !v);
      if (e.code === "KeyL" || e.code === "KeyJ") setShowQuests((v) => !v);
      if (e.code === "Escape") {
        setShowInv(false);
        setShowQuests(false);
        useStore.getState().setDialogue(null);
        useStore.getState().setShop(null);
      }
      if (e.code === "Enter") {
        e.preventDefault();
        chatInput.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const canvas = portraitRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const s = canvas.width;
    paintFace(ctx, s, s, { eyes: look?.eyes ?? 0, hairColor: look?.hairColor ?? 0 });
    const face = ctx.getImageData(0, 0, s, s);
    ctx.clearRect(0, 0, s, s);
    const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;
    ctx.fillStyle = hex(SKIN_TONES[(look?.skin ?? 0) % SKIN_TONES.length]);
    ctx.fillRect(0, 0, s, s);
    const tmp = document.createElement("canvas");
    tmp.width = tmp.height = s;
    tmp.getContext("2d")!.putImageData(face, 0, 0);
    // zoom in on the face, then lay a simple fringe over the forehead
    ctx.drawImage(tmp, s * 0.12, s * 0.2, s * 0.76, s * 0.76, 0, 0, s, s);
    ctx.fillStyle = hex(HAIR_COLORS[(look?.hairColor ?? 0) % HAIR_COLORS.length]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(s, 0);
    ctx.lineTo(s, s * 0.3);
    for (let i = 5; i >= 0; i--) {
      ctx.quadraticCurveTo((i + 0.5) * (s / 6), s * (i % 2 ? 0.2 : 0.14), i * (s / 6), s * (i % 2 ? 0.34 : 0.28));
    }
    ctx.closePath();
    ctx.fill();
  }, [look]);

  const skills = useMemo(() => CLASSES[vitals.classId]?.skills || [], [vitals.classId]);
  const epSegments = Math.floor(vitals.ep / 20);
  const hpPct = Math.max(0, Math.min(100, (vitals.hp / Math.max(1, vitals.maxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpNext)) * 100));

  function sendChat() {
    const text = chatText.trim();
    if (text) worldRef.current?.send({ type: "chat", channel, text });
    setChatText("");
    chatInput.current?.blur();
  }

  const bannerVisible = banner && Date.now() - banner.at < 3600;
  const toastVisible = toast && Date.now() - toast.at < 2600;
  const unlocked = useStore((s) => s.unlocked);
  const unlockedVisible = unlocked && Date.now() - unlocked.at < 5000;
  const dlgQuest = dialogue?.quest ? QUESTS[dialogue.quest.id] : undefined;
  const active = Object.values(QUESTS).filter((q) => quests[q.id]?.status === "active");
  const doneCount = Object.values(quests).filter((e) => e.status === "done").length;
  const sheet = { base: statsFor(vitals.classId, vitals.level), gear: gearTotals(equipment) };

  return (
    <div className={`game-root ${dead ? "is-dead" : ""}`}>
      <canvas ref={canvasRef} />
      <div className="hud">
        {/* ── player frame ─────────────────────────────── */}
        <div className="player-frame">
          <div className="portrait">
            <canvas ref={portraitRef} width={112} height={112} />
            <span className="lv-badge">
              <small>Lv</small>
              {vitals.level}
            </span>
          </div>
          <div className="pf-body">
            <div className="pf-name">{vitals.name || "Corebound"}</div>
            <div className="pf-class" style={{ color: CLASSES[vitals.classId]?.color }}>
              {CLASSES[vitals.classId]?.name}
            </div>
            <div className="pf-shards">
              <i className="shard-gem" /> {shards.toLocaleString()}
            </div>
          </div>
          {party.length > 0 && (
            <div className="party-list">
              {party.map((p) => (
                <div key={p} className="party-member">
                  {p}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── target frame ─────────────────────────────── */}
        {hud.target && (
          <div className={`target-frame ${hud.target.boss ? "boss" : ""}`}>
            <div className="tf-name">
              <span className="tf-lv">Lv.{hud.target.level}</span> {hud.target.name}
              {hud.target.elite && <span className="tf-tag">Elite</span>}
              {hud.target.boss && <span className="tf-tag boss">Boss</span>}
            </div>
            <div className="tf-bar">
              <span style={{ width: `${(hud.target.hp / Math.max(1, hud.target.maxHp)) * 100}%` }} />
              <b>
                {Math.ceil(hud.target.hp).toLocaleString()} / {Math.ceil(hud.target.maxHp).toLocaleString()}
              </b>
            </div>
          </div>
        )}

        {/* ── minimap ──────────────────────────────────── */}
        <div className="map-cluster">
          <div className="map-ribbon">{MAP_LABELS[mapId] || mapId}</div>
          <div className="minimap">
            <canvas ref={minimapRef} width={360} height={360} />
            <span className="compass">N</span>
          </div>
          <div className="map-coords">
            {Math.floor(hud.x)}, {Math.floor(hud.z)}
          </div>
          <div className="menu-row">
            <button className={`menu-btn ${showInv ? "on" : ""}`} onClick={() => setShowInv((v) => !v)} title="Bag (I)">
              <ItemIcon type="armor" size={22} />
              <kbd>I</kbd>
            </button>
            <button className={`menu-btn ${showQuests ? "on" : ""}`} onClick={() => setShowQuests((v) => !v)} title="Quests (L)">
              <span className="q">!</span>
              <kbd>L</kbd>
            </button>
            <button className={`menu-btn ${showKeys ? "on" : ""}`} onClick={() => setShowKeys((v) => !v)} title="Controls (H)">
              <span className="q">?</span>
              <kbd>H</kbd>
            </button>
          </div>
        </div>

        {/* ── interaction prompt ───────────────────────── */}
        {hud.prompt && !dialogue && !shop && (
          <div className="interact-prompt">
            <kbd>E</kbd> {hud.prompt}
          </div>
        )}

        {/* ── action bar ───────────────────────────────── */}
        <div className="action-dock">
          <div className="orb hp" title="Health">
            <div className="orb-fill" style={{ height: `${hpPct}%` }} />
            <div className="orb-gloss" />
            <div className="orb-text">
              <b>{Math.ceil(vitals.hp)}</b>
              <small>/{Math.ceil(vitals.maxHp)}</small>
            </div>
          </div>

          <div className="skill-cluster">
            <div className="ep-row" title="Energy">
              {Array.from({ length: 6 }, (_, i) => (
                <i key={i} className={i < epSegments ? "on" : ""} />
              ))}
            </div>
            <div className="hotbar">
              {skills.map((s, i) => {
                const cd = hud.cooldowns[i] ?? 0;
                const remaining = (cd * s.cooldownMs) / 1000;
                const locked = !skillUnlocked(s, vitals.level);
                const lacking = !locked && (s.spCost > vitals.sp || s.epCost > vitals.ep);
                return (
                  <button
                    key={s.id}
                    className={`hotkey ${s.kind} ${lacking ? "lacking" : ""} ${cd > 0 ? "cooling" : ""} ${locked ? "locked" : ""}`}
                    onClick={() => worldRef.current?.castSkill(i)}
                  >
                    <span className="hk-icon">
                      <SkillIcon id={s.id} size={30} />
                    </span>
                    {cd > 0 && (
                      <span className="hk-cd" style={{ ["--cd" as string]: `${cd * 360}deg` }}>
                        {remaining >= 1 ? Math.ceil(remaining) : ""}
                      </span>
                    )}
                    <kbd>{i + 1}</kbd>
                    {locked && (
                      <span className="hk-lock">
                        <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                          <path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                          <rect x="3" y="7" width="10" height="7.5" rx="2" fill="currentColor" />
                        </svg>
                        Lv {s.unlockLevel}
                      </span>
                    )}
                    {!locked && (s.spCost > 0 || s.epCost > 0) && (
                      <span className="hk-cost">{s.spCost > 0 ? s.spCost : s.epCost}</span>
                    )}
                    <span className="tip">
                      <strong>{s.name}</strong>
                      <em>
                        {s.spCost > 0 && `${s.spCost} SP · `}
                        {s.epCost > 0 && `${s.epCost} EP · `}
                        {(s.cooldownMs / 1000).toFixed(1)}s cooldown
                      </em>
                      {s.description}
                      {locked && <span className="req bad">Unlocks at level {s.unlockLevel}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="orb sp" title="Spirit">
            <div className="orb-fill" style={{ height: `${Math.max(0, Math.min(100, vitals.sp))}%` }} />
            <div className="orb-gloss" />
            <div className="orb-text">
              <b>{Math.floor(vitals.sp)}</b>
              <small>SP</small>
            </div>
          </div>
        </div>

        <div className="xp-bar" title="Experience">
          <span style={{ width: `${xpPct}%` }} />
          <b>
            EXP {xpPct.toFixed(1)}%
          </b>
        </div>

        {/* ── chat ─────────────────────────────────────── */}
        <div className="chat-panel">
          <div className="chat-tabs">
            {CHANNELS.map((c) => (
              <button key={c.id} className={channel === c.id ? "on" : ""} onClick={() => setChannel(c.id)}>
                {c.label}
              </button>
            ))}
          </div>
          <div className="chat-log">
            {chat.map((m, i) => (
              <div key={i} className={`line ch-${m.channel}`}>
                <span className="from">{m.from}</span>
                <span className="msg">{m.text}</span>
              </div>
            ))}
            <div ref={chatEnd} />
          </div>
          <div className="chat-input">
            <input
              ref={chatInput}
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") sendChat();
                if (e.key === "Escape") chatInput.current?.blur();
                e.stopPropagation();
              }}
              placeholder="Press Enter to chat…"
            />
          </div>
        </div>

        {/* ── key legend ───────────────────────────────── */}
        {showKeys && !showInv && (
          <div className="key-legend">
            <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move</div>
            <div><kbd>Space</kbd> Jump</div>
            <div><kbd>Drag</kbd> Rotate camera</div>
            <div><kbd>Wheel</kbd> Zoom</div>
            <div><kbd>1</kbd>–<kbd>5</kbd> Skills</div>
            <div><kbd>E</kbd> Talk / Travel</div>
            <div><kbd>I</kbd> Bag</div>
            {mapId === "housing" && (
              <div>
                <kbd>F</kbd>/<kbd>G</kbd> Place / Break
              </div>
            )}
          </div>
        )}

        {/* ── quest tracker ────────────────────────────── */}
        {active.length > 0 && !showInv && !showQuests && !shop && (
          <div className="quest-tracker">
            {active.slice(0, 3).map((q) => {
              const prog = questProgress(q, quests[q.id], inventory);
              const ready = questReady(q, quests[q.id], inventory);
              return (
                <div key={q.id} className={`qt ${ready ? "ready" : ""}`}>
                  <b>{q.name}</b>
                  {ready ? (
                    <span className="qt-return">Return to {NPC_NAMES[turnInNpc(q)] ?? "the quest giver"}</span>
                  ) : (
                    q.objectives.map((o, i) => (
                      <span key={i} className={prog[i] >= objectiveTarget(o) ? "done" : ""}>
                        {objectiveLabel(o)} {objectiveTarget(o) > 1 && `${prog[i]}/${objectiveTarget(o)}`}
                      </span>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* ── quest log ────────────────────────────────── */}
        {showQuests && !shop && (
          <div className="bag-window quest-log">
            <div className="win-title">
              Quests
              <button className="win-close" onClick={() => setShowQuests(false)} aria-label="Close">
                ×
              </button>
            </div>
            <div className="ql-scroll custom-scroll">
              {active.length === 0 && <p className="ql-empty">No active quests. Look for a gold ! above someone's head in Solhaven.</p>}
              {active.map((q) => {
                const prog = questProgress(q, quests[q.id], inventory);
                const ready = questReady(q, quests[q.id], inventory);
                return (
                  <div key={q.id} className={`ql-quest ${ready ? "ready" : ""}`}>
                    <div className="ql-head">
                      <b>{q.name}</b>
                      <small>Lv.{q.level}</small>
                    </div>
                    <p>{q.summary}</p>
                    {q.objectives.map((o, i) => (
                      <div key={i} className={`ql-obj ${prog[i] >= objectiveTarget(o) ? "done" : ""}`}>
                        <span>{objectiveLabel(o)}</span>
                        <b>
                          {prog[i]}/{objectiveTarget(o)}
                        </b>
                      </div>
                    ))}
                    {ready && <div className="ql-return">Return to {NPC_NAMES[turnInNpc(q)]}</div>}
                    <RewardList quest={q} classId={vitals.classId} />
                  </div>
                );
              })}
              {Object.values(QUESTS)
                .filter((q) => !quests[q.id] && (!q.requires || quests[q.requires]?.status === "done"))
                .map((q) => (
                  <div key={q.id} className="ql-quest avail">
                    <div className="ql-head">
                      <b>{q.name}</b>
                      <small className={questBlocker(q, quests, vitals.level) ? "bad" : ""}>Lv.{q.level}</small>
                    </div>
                    <p>Available from {NPC_NAMES[q.giver]}.</p>
                  </div>
                ))}
            </div>
            <div className="bag-footer">
              {doneCount} of {Object.keys(QUESTS).length} completed
            </div>
          </div>
        )}

        {/* ── loot feed ────────────────────────────────── */}
        <div className="loot-feed">
          {loot
            .filter((l) => Date.now() - l.at < 4000)
            .map((l) => (
              <div key={l.id} className={`loot-line r-${l.rarity}`}>
                <span>Obtained</span> <b>{l.name}</b>
                {l.qty > 1 && <i>×{l.qty}</i>}
              </div>
            ))}
        </div>

        {/* ── character & bag ──────────────────────────── */}
        {showInv && !shop && (
          <div className="bag-window">
            <div className="win-title">
              Character
              <button className="win-close" onClick={() => setShowInv(false)} aria-label="Close">
                ×
              </button>
            </div>
            <div className="sheet">
              <div className="equip-col">
                {EQUIP_SLOTS.map((slot) => {
                  const id = equipment[slot];
                  const item = id ? ITEMS[id] : undefined;
                  return (
                    <button
                      key={slot}
                      className={`equip-slot ${item ? `filled r-${item.rarity}` : ""}`}
                      disabled={!item}
                      onClick={() => worldRef.current?.send({ type: "unequip", equipSlot: slot })}
                    >
                      <span className="equip-icon">
                        {item ? <ItemIcon item={item} size={26} /> : <SlotIcon slot={slot} classId={vitals.classId} size={22} />}
                      </span>
                      <span className="equip-text">
                        <small>{slot}</small>
                        <b>{item?.name ?? "Empty"}</b>
                      </span>
                      {item && <ItemTip item={item} action="Click to unequip" />}
                    </button>
                  );
                })}
              </div>
              <div className="stat-col">
                <div className="stat-head">
                  <b>{vitals.name}</b>
                  <small>
                    Lv.{vitals.level} {CLASSES[vitals.classId].name}
                  </small>
                </div>
                <Stat label="Attack" base={sheet.base.atk} bonus={sheet.gear.atk} />
                <Stat label="Defense" base={sheet.base.def} bonus={sheet.gear.def} />
                <Stat label="Max HP" base={sheet.base.maxHp} bonus={sheet.gear.hp} />
                <div className="stat">
                  <span>Crit</span>
                  <b>{Math.round(sheet.base.critChance * 100)}%</b>
                </div>
              </div>
            </div>
            <div className="bag-grid">
              {Array.from({ length: Math.max(BAG_SLOTS, inventory.length) }, (_, i) => {
                const slot = inventory[i];
                const item = slot ? ITEMS[slot.itemId] : undefined;
                if (!slot) return <div key={i} className="bag-slot empty" />;
                const canUse = item?.type === "consumable";
                const blocker = item?.slot ? equipBlocker(item, vitals.classId, vitals.level) : null;
                const canEquip = !!item?.slot && !blocker;
                const worn = item?.slot ? ITEMS[equipment[item.slot] ?? ""] : undefined;
                return (
                  <button
                    key={`${slot.itemId}-${i}`}
                    className={`bag-slot r-${item?.rarity ?? "common"} ${blocker ? "locked" : ""}`}
                    onClick={() => {
                      if (canUse) worldRef.current?.send({ type: "use_item", slot: i });
                      else if (item?.slot) worldRef.current?.send({ type: "equip", slot: i });
                    }}
                  >
                    <ItemIcon item={item} size={30} />
                    {slot.qty > 1 && <span className="qty">{slot.qty}</span>}
                    {item && (
                      <ItemTip
                        item={item}
                        versus={item.slot ? (worn ?? null) : undefined}
                        blocker={blocker}
                        action={canUse ? "Click to use" : canEquip ? "Click to equip" : undefined}
                      />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="bag-footer">
              <i className="shard-gem" /> {shards.toLocaleString()} shards
              <span className="bag-count">
                {inventory.length} / 40
              </span>
            </div>
          </div>
        )}

        {/* ── shop ─────────────────────────────────────── */}
        {shop && (
          <div className="bag-window shop-window">
            <div className="win-title">
              {shop.name}
              <button className="win-close" onClick={() => useStore.getState().setShop(null)} aria-label="Close">
                ×
              </button>
            </div>
            <div className="shop-cols">
              <div>
                <div className="shop-head">For sale</div>
                <div className="shop-list">
                  {shop.stock
                    .map((id) => ITEMS[id])
                    .filter((item) => item && (!item.classId || item.classId === vitals.classId))
                    .map((item) => {
                      const price = buyPrice(item);
                      const room = bagRoomFor(inventory, item.id);
                      const blocker = item.slot ? equipBlocker(item, vitals.classId, vitals.level) : null;
                      const buy = (qty: number) => worldRef.current?.send({ type: "shop_buy", npcId: shop.npcId, itemId: item.id, qty });
                      return (
                        <div key={item.id} className={`shop-row r-${item.rarity} ${shopHover === item.id ? "on" : ""}`} onMouseEnter={() => setShopHover(item.id)}>
                          <span className="shop-icon">
                            <ItemIcon item={item} size={26} />
                          </span>
                          <span className="shop-text">
                            <b>{item.name}</b>
                            <small className={blocker ? "bad" : ""}>{blocker ?? (item.slot ? item.slot : item.type)}</small>
                          </span>
                          <span className={`shop-price ${shards < price ? "bad" : ""}`}>
                            <i className="shard-gem" /> {price}
                          </span>
                          {item.stackable && (
                            <button className="shop-buy" disabled={shards < price * 10 || room < 10} onClick={() => buy(10)}>
                              ×10
                            </button>
                          )}
                          <button className="shop-buy main" disabled={shards < price || room < 1} onClick={() => buy(1)}>
                            Buy
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
              <div>
                <div className="shop-head">
                  Your bag <small>Click to sell · Shift-click sells the stack</small>
                </div>
                <div className="bag-grid">
                  {Array.from({ length: Math.max(BAG_SLOTS, inventory.length) }, (_, i) => {
                    const slot = inventory[i];
                    const item = slot ? ITEMS[slot.itemId] : undefined;
                    if (!slot || !item) return <div key={i} className="bag-slot empty" />;
                    const each = sellPrice(item);
                    return (
                      <button
                        key={`${slot.itemId}-${i}`}
                        className={`bag-slot r-${item.rarity}`}
                        onClick={(e) => worldRef.current?.send({ type: "shop_sell", npcId: shop.npcId, slot: i, qty: e.shiftKey ? slot.qty : 1 })}
                      >
                        <ItemIcon item={item} size={30} />
                        {slot.qty > 1 && <span className="qty">{slot.qty}</span>}
                        <ItemTip item={item} action={`Sells for ${each} shard${each === 1 ? "" : "s"}${slot.qty > 1 ? " each" : ""}`} />
                      </button>
                    );
                  })}
                </div>
                <div className="bag-footer">
                  <i className="shard-gem" /> {shards.toLocaleString()} shards
                  <span className="bag-count">{inventory.length} / 40</span>
                </div>
                {(() => {
                  const item = shopHover ? ITEMS[shopHover] : undefined;
                  if (!item) return <div className="shop-detail empty">Point at an item to see its details.</div>;
                  const worn = item.slot ? ITEMS[equipment[item.slot] ?? ""] : undefined;
                  return (
                    <div className="shop-detail">
                      <ItemTip
                        item={item}
                        versus={item.slot ? (worn ?? null) : undefined}
                        blocker={item.slot ? equipBlocker(item, vitals.classId, vitals.level) : null}
                      />
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {/* ── dialogue ─────────────────────────────────── */}
        {dialogue && (
          <div className="dialogue">
            <div className="dlg-name">{dialogue.name}</div>
            <p key={page}>{dialogue.lines[page]}</p>
            {dlgQuest && page === dialogue.lines.length - 1 && (
              <div className="dlg-quest">
                <b>
                  {dialogue.quest!.action === "accept" ? "Quest" : "Rewards"}: {dlgQuest.name}
                </b>
                {dialogue.quest!.action === "accept" && <span>{dlgQuest.summary}</span>}
                <RewardList quest={dlgQuest} classId={vitals.classId} />
              </div>
            )}
            <div className="dlg-actions">
              <span className="dlg-page">
                {page + 1} / {dialogue.lines.length}
              </span>
              {page < dialogue.lines.length - 1 ? (
                <button className="btn" onClick={() => setPage((p) => p + 1)}>
                  Next ▸
                </button>
              ) : dlgQuest ? (
                <>
                  {dialogue.quest!.action === "accept" && (
                    <button className="btn ghost" onClick={() => useStore.getState().setDialogue(null)}>
                      Not now
                    </button>
                  )}
                  <button
                    className="btn"
                    onClick={() => {
                      worldRef.current?.send({ type: dialogue.quest!.action === "accept" ? "quest_accept" : "quest_turn_in", questId: dlgQuest.id });
                      useStore.getState().setDialogue(null);
                    }}
                  >
                    {dialogue.quest!.action === "accept" ? "Accept quest" : "Complete quest"}
                  </button>
                </>
              ) : (
                <button className={`btn ${dialogue.shop ? "ghost" : ""}`} onClick={() => useStore.getState().setDialogue(null)}>
                  Farewell
                </button>
              )}
              {dialogue.shop && page === dialogue.lines.length - 1 && (
                <button
                  className="btn"
                  onClick={() => {
                    useStore.getState().setShop(dialogue.shop!);
                    useStore.getState().setDialogue(null);
                  }}
                >
                  Browse wares
                </button>
              )}
            </div>
          </div>
        )}

        {bannerVisible && (
          <div className="map-banner" key={banner!.at}>
            <small>{MAP_SUBTITLES[banner!.mapId] ?? ""}</small>
            <h1>{MAP_LABELS[banner!.mapId] || banner!.mapId}</h1>
          </div>
        )}

        {unlockedVisible && (
          <div className="unlock-card" key={unlocked!.at}>
            <small>New skill unlocked</small>
            {unlocked!.skillIds.map((id) => {
              const i = skills.findIndex((s) => s.id === id);
              if (i < 0) return null;
              return (
                <div key={id} className="unlock-skill">
                  <span className="unlock-icon">
                    <SkillIcon id={id} size={34} />
                  </span>
                  <span>
                    <b>{skills[i].name}</b>
                    <i>{skills[i].description}</i>
                  </span>
                  <kbd>{i + 1}</kbd>
                </div>
              );
            })}
          </div>
        )}

        {toastVisible && (
          <div className="toast" key={toast!.at}>
            {toast!.text}
          </div>
        )}

        {dead && (
          <div className="death-overlay">
            <div className="death-card">
              <h2>You were knocked out</h2>
              <p>Your Prism Core will carry you back to the shrine.</p>
              <button
                className="btn"
                onClick={() => {
                  worldRef.current?.send({ type: "respawn" });
                  useStore.getState().setDead(false);
                }}
              >
                Revive <kbd>R</kbd>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
