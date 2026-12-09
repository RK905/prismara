import { useEffect, useMemo, useState } from "react";
import type { World } from "../game/World";

/**
 * Photo mode: the HUD goes away, the camera flies free, and a shot comes out with the chosen look
 * and a small "play.lumerus.app" mark in the corner, ready to save or share. Every shared picture
 * is a little advert for the game.
 */

interface Filter {
  id: string;
  label: string;
  /** A CSS filter, used live on the view and again when the photo is drawn. */
  css: string;
}

const FILTERS: Filter[] = [
  { id: "none", label: "Natural", css: "none" },
  { id: "vivid", label: "Vivid", css: "saturate(1.45) contrast(1.08)" },
  { id: "warm", label: "Golden", css: "sepia(0.28) saturate(1.3) hue-rotate(-8deg) brightness(1.04)" },
  { id: "cool", label: "Frost", css: "saturate(0.9) hue-rotate(12deg) brightness(1.06) contrast(1.05)" },
  { id: "dream", label: "Dream", css: "saturate(1.2) brightness(1.12) contrast(0.9)" },
  { id: "film", label: "Film", css: "sepia(0.55) contrast(1.1) brightness(0.98)" },
  { id: "noir", label: "Noir", css: "grayscale(1) contrast(1.25)" },
];

const WATERMARK = "play.lumerus.app";

/** The finished picture: the frame with the filter, the vignette and the mark on it. */
function develop(frame: HTMLCanvasElement, filter: Filter, vignette: boolean): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = frame.width;
  out.height = frame.height;
  const ctx = out.getContext("2d")!;
  // ctx.filter is missing in older Safari: the picture then comes out natural rather than not at all
  if ("filter" in ctx) ctx.filter = filter.css;
  ctx.drawImage(frame, 0, 0);
  if ("filter" in ctx) ctx.filter = "none";
  const w = out.width;
  const h = out.height;
  if (vignette) {
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.55);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(10,6,24,0.55)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  // the mark: the game's name and where to play it, bottom right
  const size = Math.max(14, Math.round(h * 0.026));
  ctx.font = `900 ${size * 1.35}px "Baloo 2", "Nunito", system-ui, sans-serif`;
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  ctx.lineJoin = "round";
  const x = w - size;
  const y = h - size * 1.9;
  ctx.lineWidth = size * 0.35;
  ctx.strokeStyle = "rgba(36,24,58,0.85)";
  ctx.strokeText("LUMERUS", x, y);
  ctx.fillStyle = "#ffe27a";
  ctx.fillText("LUMERUS", x, y);
  ctx.font = `800 ${size}px "Nunito", system-ui, sans-serif`;
  ctx.lineWidth = size * 0.3;
  ctx.strokeText(WATERMARK, x, y + size * 1.15);
  ctx.fillStyle = "#fff";
  ctx.fillText(WATERMARK, x, y + size * 1.15);
  return out;
}

function stamp() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

export function PhotoMode({ world, touch, onExit }: { world: World | null; touch: boolean; onExit: () => void }) {
  const [filter, setFilter] = useState(FILTERS[0]);
  const [vignette, setVignette] = useState(true);
  const [tags, setTags] = useState(false);
  /** Bar tucked away, so the whole view can be framed. */
  const [tucked, setTucked] = useState(false);
  const [shot, setShot] = useState<{ url: string; blob: Blob; name: string } | null>(null);
  const [note, setNote] = useState("");
  const canShare = useMemo(() => typeof navigator !== "undefined" && !!navigator.canShare, []);

  // live look on the view itself
  useEffect(() => {
    const canvas = world?.canvas;
    if (!canvas) return;
    canvas.style.filter = filter.css === "none" ? "" : filter.css;
    return () => {
      canvas.style.filter = "";
    };
  }, [world, filter]);

  useEffect(() => {
    world?.setPhotoMode(true);
    return () => world?.setPhotoMode(false);
  }, [world]);
  useEffect(() => world?.setPhotoTags(tags), [world, tags]);

  const take = () => {
    if (!world) return;
    const pic = develop(world.capturePhoto(), filter, vignette);
    pic.toBlob((blob) => {
      if (!blob) return setNote("The picture couldn't be made. Try again.");
      setShot((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return { url: URL.createObjectURL(blob), blob, name: `lumerus-${stamp()}.png` };
      });
    }, "image/png");
  };

  const share = async () => {
    if (!shot) return;
    const file = new File([shot.blob], shot.name, { type: "image/png" });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: "Lumerus", text: `Playing Lumerus at ${WATERMARK}` });
      else setNote("Sharing isn't available here. Save the picture instead.");
    } catch {
      /* closed the share sheet */
    }
  };

  const copy = async () => {
    if (!shot) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": shot.blob })]);
      setNote("Copied. Paste it anywhere.");
    } catch {
      setNote("Copying pictures isn't allowed here. Save it instead.");
    }
  };

  // Escape leaves (P too, handled by the game view); Enter takes the shot; H tucks the bar
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName ?? "")) return;
      if (e.code === "Escape") {
        if (shot) setShot(null);
        else onExit();
      } else if (e.code === "Enter" && !shot) take();
      else if (e.code === "KeyH") setTucked((v) => !v);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  useEffect(() => () => {
    if (shot) URL.revokeObjectURL(shot.url);
  }, [shot]);

  return (
    <div className="photo-ui">
      {vignette && <div className="photo-vignette" />}
      {!tucked && !shot && (
        <div className="photo-bar" onPointerDown={(e) => e.stopPropagation()}>
          <div className="photo-filters">
            {FILTERS.map((f) => (
              <button key={f.id} className={f.id === filter.id ? "on" : ""} onClick={() => setFilter(f)}>
                <span className="photo-swatch" style={{ filter: f.css }} />
                {f.label}
              </button>
            ))}
          </div>
          <div className="photo-row">
            <label>
              <input type="checkbox" checked={vignette} onChange={(e) => setVignette(e.target.checked)} /> Vignette
            </label>
            <label>
              <input type="checkbox" checked={tags} onChange={(e) => setTags(e.target.checked)} /> Name tags
            </label>
            <small>
              {touch
                ? "Stick flies the camera · drag to look · pinch to zoom"
                : "WASD flies · Space / Shift up and down · drag to look · scroll to zoom · H hides this bar"}
            </small>
          </div>
          <div className="photo-actions">
            <button className="shop-buy" onClick={onExit}>
              Exit
            </button>
            <button className="shop-buy main photo-snap" onClick={take}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round">
                <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                <circle cx="12" cy="13" r="3.6" />
              </svg>
              Take photo
            </button>
          </div>
        </div>
      )}
      {tucked && !shot && (
        <button className="photo-untuck" onClick={() => setTucked(false)}>
          Show controls
        </button>
      )}
      {shot && (
        <div className="photo-result" onPointerDown={(e) => e.stopPropagation()}>
          <img src={shot.url} alt="Your photo" />
          <div className="photo-actions">
            <a className="shop-buy main" href={shot.url} download={shot.name}>
              Save
            </a>
            {canShare && (
              <button className="shop-buy main" onClick={() => void share()}>
                Share
              </button>
            )}
            {typeof ClipboardItem !== "undefined" && (
              <button className="shop-buy" onClick={() => void copy()}>
                Copy
              </button>
            )}
            <button className="shop-buy" onClick={() => (setShot(null), setNote(""))}>
              Take another
            </button>
          </div>
          {note && <small className="photo-note">{note}</small>}
        </div>
      )}
    </div>
  );
}
