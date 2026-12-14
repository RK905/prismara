import { useRef, useState } from "react";
import type { World } from "../game/World";

const REACH = 54; // how far the thumb travels for a full push, in px

/**
 * On-screen controls for phones and tablets: a stick that appears under the left thumb, and the
 * buttons the keyboard has keys for. Skills stay on the hotbar, which the stylesheet moves next to these.
 */
export function TouchControls({ world, canMount, mounted, building, racing = false }: { world: World | null; canMount: boolean; mounted: boolean; building: boolean; racing?: boolean }) {
  const [stick, setStick] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const finger = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });

  const place = (e: React.PointerEvent) => {
    let dx = e.clientX - origin.current.x;
    let dy = e.clientY - origin.current.y;
    const len = Math.hypot(dx, dy);
    if (len > REACH) {
      dx = (dx / len) * REACH;
      dy = (dy / len) * REACH;
    }
    // down the screen is toward the camera, the same way S walks
    world?.input.setStick(dx / REACH, dy / REACH);
    const box = e.currentTarget.getBoundingClientRect();
    setStick({ x: origin.current.x - box.left, y: origin.current.y - box.top, dx, dy });
  };
  const drop = (e: React.PointerEvent) => {
    if (e.pointerId !== finger.current) return;
    finger.current = null;
    world?.input.setStick(0, 0);
    setStick(null);
  };
  const hold = (down: boolean) => (e: React.PointerEvent) => {
    e.preventDefault();
    if (!world) return;
    world.input.jumpHeld = down;
    if (down) world.input.used("touch");
  };

  return (
    <>
      <div
        className="stick-zone"
        onPointerDown={(e) => {
          if (finger.current !== null) return;
          finger.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          origin.current = { x: e.clientX, y: e.clientY };
          world?.input.used("touch");
          place(e);
        }}
        onPointerMove={(e) => {
          if (e.pointerId === finger.current) place(e);
        }}
        onPointerUp={drop}
        onPointerCancel={drop}
      >
        {stick ? (
          <div className="stick on" style={{ left: stick.x, top: stick.y }}>
            <i style={{ transform: `translate(${stick.dx}px, ${stick.dy}px)` }} />
          </div>
        ) : (
          <div className="stick rest">
            <i />
          </div>
        )}
      </div>
      <div className="touch-buttons">
        {racing && (
          <>
            <button className="touch-btn small" onClick={() => world?.raceAction("item")}>
              Item
            </button>
            <button className="touch-btn jump drift" onPointerDown={hold(true)} onPointerUp={hold(false)} onPointerCancel={hold(false)} onPointerLeave={hold(false)} aria-label="Drift">
              Drift
            </button>
          </>
        )}
        {!racing && building && (
          <>
            <button className="touch-btn small" onClick={() => world?.tryPlaceOrBreak(true)}>
              Place
            </button>
            <button className="touch-btn small" onClick={() => world?.tryPlaceOrBreak(false)}>
              Break
            </button>
          </>
        )}
        {!racing && canMount && (
          <button className={`touch-btn small ${mounted ? "on" : ""}`} onClick={() => world?.toggleMount()}>
            {mounted ? "Dismount" : "Mount"}
          </button>
        )}
        {!racing && <button className="touch-btn jump" onPointerDown={hold(true)} onPointerUp={hold(false)} onPointerCancel={hold(false)} onPointerLeave={hold(false)} aria-label="Jump">
          <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </button>}
      </div>
    </>
  );
}
