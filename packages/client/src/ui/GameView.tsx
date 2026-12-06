import { useEffect, useMemo, useRef, useState } from "react";
import { CLASSES, ITEMS, MAP_LABELS, type ClassId } from "@prismara/shared";
import { World } from "../game/World";
import { useStore } from "./store";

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
  const [vitals, setVitals] = useState({
    hp: 100,
    maxHp: 100,
    sp: 100,
    ep: 120,
    level: 1,
    name: "",
    classId: "bladewarden" as ClassId,
  });
  const [chatText, setChatText] = useState("");
  const [showInv, setShowInv] = useState(true);
  const [channel, setChannel] = useState<"global" | "proximity" | "party">("global");
  const chatEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const minimap = minimapRef.current;
    if (!canvas || !minimap) return;
    const world = new World(canvas, minimap);
    worldRef.current = world;
    void world.connect(token, characterId, "solhaven");
    const id = setInterval(() => setVitals(world.getLocalVitals()), 100);
    const onResize = () => {
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      window.dispatchEvent(new Event("resize"));
    };
    onResize();
    return () => {
      clearInterval(id);
      world.dispose();
    };
  }, [token, characterId]);

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat]);

  const skills = useMemo(() => CLASSES[vitals.classId]?.skills || [], [vitals.classId]);

  function sendChat() {
    const text = chatText.trim();
    if (!text) return;
    worldRef.current?.send({ type: "chat", channel, text });
    setChatText("");
  }

  return (
    <div className="game-root">
      <canvas ref={canvasRef} />
      <div className="hud">
        <div className="hint">
          Click to look · WASD move · Space jump · 1-5 skills · E talk/portal · F/G build · I inventory
        </div>

        <div className="top-left">
          <div className="map-name">{MAP_LABELS[mapId] || mapId}</div>
          <div>
            {vitals.name} · Lv {vitals.level} {CLASSES[vitals.classId]?.name}
          </div>
          <div style={{ color: "var(--sun)" }}>{shards} Shards</div>
          {party.length > 0 && (
            <div style={{ marginTop: 6, color: "var(--mint)", fontSize: "0.85rem" }}>
              Party: {party.join(", ")}
            </div>
          )}
        </div>

        <div className="minimap">
          <canvas ref={minimapRef} width={140} height={140} />
        </div>

        <div className="bars">
          <div className="bar hp">
            <span style={{ width: `${(vitals.hp / vitals.maxHp) * 100}%` }} />
          </div>
          <div className="bar sp">
            <span style={{ width: `${vitals.sp}%` }} />
          </div>
          <div className="bar ep">
            <span style={{ width: `${(vitals.ep / 120) * 100}%` }} />
          </div>
        </div>

        <div className="hotbar">
          {skills.map((s, i) => (
            <button
              key={s.id}
              className="hotkey"
              onClick={() => worldRef.current?.castSkill(i)}
              title={s.description}
            >
              <div>{s.name}</div>
              <small>{i + 1}</small>
            </button>
          ))}
        </div>

        <div className="chat-panel">
          <div className="chat-log">
            {chat.map((m, i) => (
              <div key={i}>
                <span className="from">[{m.channel}] {m.from}: </span>
                {m.text}
              </div>
            ))}
            <div ref={chatEnd} />
          </div>
          <div className="chat-input">
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as typeof channel)}
              style={{ background: "transparent", color: "var(--text)", border: 0, paddingLeft: 8 }}
            >
              <option value="global">Global</option>
              <option value="proximity">Near</option>
              <option value="party">Party</option>
            </select>
            <input
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") sendChat();
                e.stopPropagation();
              }}
              placeholder="Say something..."
            />
            <button onClick={sendChat}>Send</button>
          </div>
        </div>

        {showInv && (
          <div className="side-panel">
            <h3>
              Inventory{" "}
              <button
                style={{ float: "right", border: 0, background: "transparent", color: "var(--muted)", cursor: "pointer" }}
                onClick={() => setShowInv(false)}
              >
                Hide
              </button>
            </h3>
            <div style={{ fontSize: "0.8rem", color: "var(--muted)", marginBottom: 8 }}>
              Equipped: {Object.entries(equipment)
                .filter(([, v]) => v)
                .map(([k, v]) => `${k}:${ITEMS[v!]?.name || v}`)
                .join(" · ") || "none"}
            </div>
            {inventory.map((slot, i) => (
              <div className="inv-slot" key={`${slot.itemId}-${i}`}>
                <span>
                  {ITEMS[slot.itemId]?.name || slot.itemId} ×{slot.qty}
                </span>
                <span>
                  {ITEMS[slot.itemId]?.type === "consumable" && (
                    <button onClick={() => worldRef.current?.send({ type: "use_item", slot: i })}>Use</button>
                  )}
                  {ITEMS[slot.itemId]?.slot && (
                    <button onClick={() => worldRef.current?.send({ type: "equip", slot: i })}>Equip</button>
                  )}
                </span>
              </div>
            ))}
          </div>
        )}

        {!showInv && (
          <button
            className="btn"
            style={{ position: "absolute", top: 170, right: 16, width: "auto" }}
            onClick={() => setShowInv(true)}
          >
            Inventory (I)
          </button>
        )}

        {dialogue && (
          <div className="dialogue">
            <strong>{dialogue.name}</strong>
            {dialogue.lines.map((line, i) => (
              <p key={i} style={{ margin: "8px 0", color: "var(--muted)" }}>
                {line}
              </p>
            ))}
            <button className="btn" onClick={() => useStore.getState().setDialogue(null)}>
              Close
            </button>
          </div>
        )}

        {dead && (
          <div className="death-overlay">
            <div className="panel">
              <h2>Crushed by a prism tombstone</h2>
              <p style={{ color: "var(--muted)" }}>Press R or click to respawn at the shrine.</p>
              <button
                className="btn"
                onClick={() => {
                  worldRef.current?.send({ type: "respawn" });
                  useStore.getState().setDead(false);
                }}
              >
                Respawn
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Toggle inventory with I
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => {
    if (e.code === "KeyI") {
      const el = document.querySelector(".side-panel");
      if (el) (el as HTMLElement).style.display = (el as HTMLElement).style.display === "none" ? "" : "none";
    }
  });
}
