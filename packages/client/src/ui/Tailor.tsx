import { useCallback, useEffect, useRef, useState } from "react";
import { DESIGN_NAME_MAX, DESIGN_SLOTS_PER_CHARACTER, DESIGN_TEMPLATES, designNameBlocker, type DesignInfo } from "@prismara/shared";
import { OUTFITS } from "../game/characters";
import type { World } from "../game/World";
import { deleteDesign, listDesigns, loadDesignImage, saveDesign } from "../net/api";
import { useStore } from "./store";

const T = DESIGN_TEMPLATES.shirt;
const SCALE = 2;
const PALETTE = [
  "#ffffff", "#f5f2eb", "#c9ccd8", "#6f6a78", "#2a2730", "#e84c42", "#ff8a3d", "#ffd24c",
  "#5aba6c", "#2f8f45", "#5db2ff", "#33416f", "#9160dc", "#ff82aa", "#8a5a34", "#f4c9a0",
];
const SIZES = [1, 2, 4, 8];
type Tool = "brush" | "fill" | "pick";

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

/** The outfit painter. Designs are saved privately and drawn only on the owner's own screen. */
export function Tailor({ world, outfit, onClose }: { world: World | null; outfit: number; onClose: () => void }) {
  const token = useStore((s) => s.token);
  const characterId = useStore((s) => s.selectedCharacterId);
  const worn = useStore((s) => s.progress.design);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [designs, setDesigns] = useState<DesignInfo[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  /** Id of the saved design being edited, or null for a new one. */
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("My Shirt");
  const [tool, setTool] = useState<Tool>("brush");
  const [size, setSize] = useState(4);
  const [color, setColor] = useState("#e84c42");
  const [mirror, setMirror] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; bad?: boolean } | null>(null);
  const undo = useRef<ImageData[]>([]);
  const [undoCount, setUndoCount] = useState(0);
  const stroke = useRef<{ x: number; y: number } | null>(null);

  const ctx = useCallback(() => canvasRef.current!.getContext("2d", { willReadFrequently: true })!, []);
  const changed = useCallback(
    (recolor: boolean) => {
      world?.refreshDesignPreview(recolor);
      setDirty(true);
    },
    [world]
  );

  /** A fresh canvas in the character's stock colours, so a new design starts as the shirt they know. */
  const blank = useCallback(() => {
    const o = OUTFITS[((outfit % OUTFITS.length) + OUTFITS.length) % OUTFITS.length];
    const c = ctx();
    c.fillStyle = hex(o.top);
    c.fillRect(0, 0, T.width, T.height);
    c.fillStyle = hex(o.trim);
    c.fillRect(0, T.height - 14, T.width, 6);
    undo.current = [];
    setUndoCount(0);
  }, [ctx, outfit]);

  const thumbOf = () => canvasRef.current!.toDataURL("image/png");

  // open: start a new design and show it on the character; close: go back to whatever is worn
  useEffect(() => {
    blank();
    world?.setDesignPreview(canvasRef.current);
    return () => world?.setDesignPreview(null);
  }, [blank, world]);

  useEffect(() => {
    if (!token || !characterId) return;
    let live = true;
    listDesigns(token, characterId)
      .then(async (list) => {
        if (!live) return;
        setDesigns(list);
        const out: Record<string, string> = {};
        for (const d of list) {
          try {
            const bmp = await loadDesignImage(token, characterId, d.id);
            const c = document.createElement("canvas");
            c.width = T.width;
            c.height = T.height;
            c.getContext("2d")!.drawImage(bmp, 0, 0);
            out[d.id] = c.toDataURL("image/png");
          } catch {
            /* a missing image just has no thumbnail */
          }
        }
        if (live) setThumbs(out);
      })
      .catch((e) => live && setStatus({ text: e.message, bad: true }));
    return () => {
      live = false;
    };
  }, [token, characterId]);

  const pushUndo = () => {
    undo.current.push(ctx().getImageData(0, 0, T.width, T.height));
    if (undo.current.length > 24) undo.current.shift();
    setUndoCount(undo.current.length);
  };

  const dab = (x: number, y: number) => {
    const c = ctx();
    c.fillStyle = color;
    const h = Math.floor(size / 2);
    const put = (px: number) => {
      // the image wraps around the body, so a stroke that leaves one edge comes in at the other
      const x0 = (((px - h) % T.width) + T.width) % T.width;
      c.fillRect(x0, y - h, size, size);
      if (x0 + size > T.width) c.fillRect(x0 - T.width, y - h, size, size);
    };
    put(x);
    if (mirror) put(T.width - 1 - x);
  };

  const line = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y), 1);
    for (let i = 0; i <= n; i++) dab(Math.round(a.x + ((b.x - a.x) * i) / n), Math.round(a.y + ((b.y - a.y) * i) / n));
  };

  const flood = (sx: number, sy: number) => {
    const c = ctx();
    const img = c.getImageData(0, 0, T.width, T.height);
    const d = img.data;
    const at = (x: number, y: number) => (y * T.width + x) * 4;
    const s = at(sx, sy);
    const from = [d[s], d[s + 1], d[s + 2]];
    const to = [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)];
    if (from.every((v, i) => v === to[i])) return;
    const stack = [[sx, sy]];
    while (stack.length) {
      const [x, y] = stack.pop()!;
      if (y < 0 || y >= T.height) continue;
      const wx = ((x % T.width) + T.width) % T.width; // fills run around the back seam too
      const i = at(wx, y);
      if (d[i] !== from[0] || d[i + 1] !== from[1] || d[i + 2] !== from[2]) continue;
      d[i] = to[0];
      d[i + 1] = to[1];
      d[i + 2] = to[2];
      d[i + 3] = 255;
      stack.push([wx + 1, y], [wx - 1, y], [wx, y + 1], [wx, y - 1]);
    }
    c.putImageData(img, 0, 0);
  };

  const point = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(T.width - 1, Math.floor(((e.clientX - r.left) / r.width) * T.width))),
      y: Math.max(0, Math.min(T.height - 1, Math.floor(((e.clientY - r.top) / r.height) * T.height))),
    };
  };

  const onDown = (e: React.PointerEvent) => {
    const p = point(e);
    if (tool === "pick") {
      const [r, g, b] = ctx().getImageData(p.x, p.y, 1, 1).data;
      setColor(hex((r << 16) | (g << 8) | b));
      setTool("brush");
      return;
    }
    pushUndo();
    if (tool === "fill") {
      flood(p.x, p.y);
      changed(true);
      return;
    }
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    stroke.current = p;
    dab(p.x, p.y);
    changed(false);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!stroke.current) return;
    const p = point(e);
    line(stroke.current, p);
    stroke.current = p;
    changed(false);
  };
  const onUp = () => {
    if (!stroke.current) return;
    stroke.current = null;
    changed(true);
  };

  const stepBack = () => {
    const last = undo.current.pop();
    if (!last) return;
    ctx().putImageData(last, 0, 0);
    setUndoCount(undo.current.length);
    changed(true);
  };

  const startNew = () => {
    setEditing(null);
    setName("My Shirt");
    blank();
    world?.refreshDesignPreview(true);
    setDirty(false);
    setStatus(null);
  };

  const open = async (d: DesignInfo) => {
    if (!token || !characterId || busy) return;
    setBusy(true);
    try {
      const bmp = await loadDesignImage(token, characterId, d.id);
      ctx().drawImage(bmp, 0, 0);
      undo.current = [];
      setUndoCount(0);
      setEditing(d.id);
      setName(d.name);
      setDirty(false);
      setStatus(null);
      world?.refreshDesignPreview(true);
    } catch (e) {
      setStatus({ text: (e as Error).message, bad: true });
    }
    setBusy(false);
  };

  const nameBlocker = designNameBlocker(name);
  const full = !editing && designs.length >= DESIGN_SLOTS_PER_CHARACTER;

  const save = async () => {
    if (!token || !characterId || busy || nameBlocker || full) return;
    setBusy(true);
    try {
      const png = await new Promise<Blob | null>((res) => canvasRef.current!.toBlob(res, "image/png"));
      if (!png) throw new Error("Couldn't read the canvas");
      const saved = await saveDesign(token, characterId, name.trim(), png, editing ?? undefined);
      setDesigns((list) => (list.some((d) => d.id === saved.id) ? list.map((d) => (d.id === saved.id ? saved : d)) : [...list, saved]));
      setThumbs((t) => ({ ...t, [saved.id]: thumbOf() }));
      setEditing(saved.id);
      setDirty(false);
      setStatus({ text: "Saved. Only you can see this design." });
      // the worn shirt is this one: reload it so closing the painter shows the new version
      if (worn === saved.id) void world?.syncWornDesign(saved.id, true);
    } catch (e) {
      setStatus({ text: (e as Error).message, bad: true });
    }
    setBusy(false);
  };

  const remove = async () => {
    if (!token || !characterId || busy || !editing) return;
    setBusy(true);
    try {
      await deleteDesign(token, characterId, editing);
      if (worn === editing) world?.send({ type: "design_wear", id: null });
      setDesigns((list) => list.filter((d) => d.id !== editing));
      startNew();
      setStatus({ text: "Design deleted" });
    } catch (e) {
      setStatus({ text: (e as Error).message, bad: true });
    }
    setBusy(false);
  };

  return (
    <div className="bag-window tailor-window">
      <div className="win-title">
        Tailor
        <button className="win-close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>

      <div className="tailor-shelf">
        {designs.map((d) => (
          <button key={d.id} className={`tailor-slot ${editing === d.id ? "on" : ""}`} onClick={() => open(d)} title={d.name}>
            {thumbs[d.id] ? <img src={thumbs[d.id]} alt="" /> : <span />}
            <b>{d.name}</b>
            {worn === d.id && <em>Worn</em>}
          </button>
        ))}
        {designs.length < DESIGN_SLOTS_PER_CHARACTER && (
          <button className={`tailor-slot new ${editing ? "" : "on"}`} onClick={startNew}>
            <span>+</span>
            <b>New design</b>
          </button>
        )}
      </div>

      <div className="tailor-canvas" style={{ width: T.width * SCALE, height: T.height * SCALE }}>
        <canvas
          ref={canvasRef}
          width={T.width}
          height={T.height}
          className={`tool-${tool}`}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        />
        <div className="tailor-guides" aria-hidden="true">
          <i style={{ left: "25%" }} />
          <i style={{ left: "50%" }} className="mid" />
          <i style={{ left: "75%" }} />
        </div>
      </div>
      <div className="tailor-ruler" style={{ width: T.width * SCALE }} aria-hidden="true">
        <span>Back</span>
        <span>Side</span>
        <span className="mid">Front</span>
        <span>Side</span>
        <span>Back</span>
      </div>

      <div className="tailor-tools">
        <div className="tailor-group">
          {(["brush", "fill", "pick"] as Tool[]).map((t) => (
            <button key={t} className={`shop-buy ${tool === t ? "main" : ""}`} onClick={() => setTool(t)}>
              {t === "brush" ? "Brush" : t === "fill" ? "Fill" : "Pick colour"}
            </button>
          ))}
        </div>
        <div className="tailor-group">
          {SIZES.map((s) => (
            <button key={s} className={`tailor-size ${size === s ? "on" : ""}`} onClick={() => setSize(s)} title={`Brush ${s}px`} aria-label={`Brush ${s} pixels`}>
              <i style={{ width: 3 + s * 2, height: 3 + s * 2 }} />
            </button>
          ))}
        </div>
        <label className="tailor-check">
          <input type="checkbox" checked={mirror} onChange={(e) => setMirror(e.target.checked)} /> Mirror
        </label>
        <button className="shop-buy" disabled={!undoCount} onClick={stepBack}>
          Undo
        </button>
      </div>

      <div className="tailor-palette">
        {PALETTE.map((c) => (
          <button key={c} className={color.toLowerCase() === c ? "on" : ""} style={{ background: c }} onClick={() => setColor(c)} aria-label={`Colour ${c}`} />
        ))}
        <label className="tailor-custom" title="Any colour">
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
        </label>
      </div>

      <div className="tailor-foot">
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={DESIGN_NAME_MAX} placeholder="Design name" aria-label="Design name" />
        <button className="shop-buy main" disabled={busy || !!nameBlocker || full || (!!editing && !dirty)} title={nameBlocker ?? undefined} onClick={save}>
          {editing ? (dirty ? "Save changes" : "Saved") : "Save"}
        </button>
        {editing && (
          <>
            <button
              className="shop-buy"
              disabled={busy || dirty}
              title={dirty ? "Save your changes first" : undefined}
              onClick={() => world?.send({ type: "design_wear", id: worn === editing ? null : editing })}
            >
              {worn === editing ? "Take off" : "Wear"}
            </button>
            <button className="shop-buy" disabled={busy} onClick={remove}>
              Delete
            </button>
          </>
        )}
      </div>
      <p className={`tailor-status ${status?.bad ? "bad" : ""}`}>
        {status?.text ??
          (full
            ? `You have ${DESIGN_SLOTS_PER_CHARACTER} designs. Open one to change it, or delete one to make room.`
            : "Your character shows the design as you paint. Designs are private: other players see your normal outfit.")}
      </p>
    </div>
  );
}
