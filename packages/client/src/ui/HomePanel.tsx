import { useEffect, useState } from "react";
import { HOME_DOORS, ITEMS, type ClientMessage } from "@lumerus/shared";
import type { World } from "../game/World";
import { useStore } from "./store";
import { ItemIcon } from "./icons";

/** Names of everyone in the room but you, refreshed while the panel is open. */
function useVisitors(world: World | null, me: string) {
  const [names, setNames] = useState<string[]>([]);
  useEffect(() => {
    const read = () => {
      const list: string[] = [];
      (world?.room?.state as any)?.players?.forEach((p: any, id: string) => {
        if (id !== world?.room?.sessionId && !id.startsWith("npc_") && p.name !== me) list.push(p.name);
      });
      setNames((old) => (old.join() === list.join() ? old : list));
    };
    read();
    const t = window.setInterval(read, 1000);
    return () => window.clearInterval(t);
  }, [world, me]);
  return names;
}

/** In a Homestead: whose it is; for the owner, who may come in, invites, and visitors to send home. */
export function HomeBar({ world, send, me }: { world: World | null; send: (m: ClientMessage) => void; me: string }) {
  const home = useStore((s) => s.home);
  const [open, setOpen] = useState(false);
  const [invite, setInvite] = useState("");
  const visitors = useVisitors(world, me);
  if (!home) return null;

  if (!home.mine) {
    return (
      <div className="home-bar">
        <span className="home-title">
          <small>Visiting</small>
          <b>{home.ownerName}'s Homestead</b>
        </span>
        <button className="shop-buy" onClick={() => send({ type: "home_visit", ownerId: useStore.getState().selectedCharacterId ?? "" })}>
          Go to my home
        </button>
      </div>
    );
  }

  const door = HOME_DOORS.find((d) => d.id === home.door)!;
  return (
    <div className={`home-bar mine ${open ? "open" : ""}`}>
      <button className="home-title" onClick={() => setOpen(!open)} aria-expanded={open}>
        <small>Your home · {door.label}</small>
        <b>
          {visitors.length ? `${visitors.length} visitor${visitors.length > 1 ? "s" : ""}` : "Invite friends"} <i>{open ? "▴" : "▾"}</i>
        </b>
      </button>
      {open && (
        <div className="home-menu">
          <span className="home-label">Who can come in</span>
          <div className="home-doors" role="radiogroup">
            {HOME_DOORS.map((d) => (
              <button key={d.id} role="radio" aria-checked={home.door === d.id} className={home.door === d.id ? "on" : ""} onClick={() => send({ type: "home_door", door: d.id })}>
                {d.label}
              </button>
            ))}
          </div>
          <small className="home-note">{door.note}. Friends you invite can always come in.</small>
          <form
            className="home-invite"
            onSubmit={(e) => {
              e.preventDefault();
              if (!invite.trim()) return;
              send({ type: "home_invite", targetName: invite.trim() });
              setInvite("");
            }}
          >
            <input value={invite} onChange={(e) => setInvite(e.target.value)} placeholder="Invite by name" maxLength={20} />
            <button className="shop-buy main" disabled={!invite.trim()}>
              Invite
            </button>
          </form>
          {visitors.length > 0 && <span className="home-label">Here now</span>}
          {visitors.map((n) => (
            <div key={n} className="home-visitor">
              <b>{n}</b>
              <button className="shop-buy bad" onClick={() => send({ type: "home_kick", name: n })}>
                Send to town
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Build mode: the placeable things in the bag on number keys, and how to use the mouse. */
export function BuildBar({ world, touch }: { world: World | null; touch: boolean }) {
  const inventory = useStore((s) => s.inventory);
  const buildItem = useStore((s) => s.buildItem);
  const erase = useStore((s) => s.buildErase);
  // stacks of the same block add up into one slot
  const placeable: { itemId: string; qty: number }[] = [];
  for (const s of inventory) {
    if (!ITEMS[s.itemId]?.placeBlockId) continue;
    const had = placeable.find((p) => p.itemId === s.itemId);
    if (had) had.qty += s.qty;
    else placeable.push({ itemId: s.itemId, qty: s.qty });
  }
  const chosen = placeable.find((s) => s.itemId === buildItem) ?? placeable[0];
  return (
    <div className="build-bar">
      <div className="build-slots">
        {placeable.length === 0 && <span className="build-empty">No blocks in your bag. Borin in Solhaven sells them.</span>}
        {placeable.slice(0, 10).map((s, i) => (
          <button key={s.itemId} className={`build-slot ${s === chosen && !erase ? "on" : ""}`} onClick={() => (useStore.getState().setBuildItem(s.itemId), useStore.getState().setBuildErase(false))} title={ITEMS[s.itemId]?.name}>
            <ItemIcon item={ITEMS[s.itemId]} size={30} />
            <em>{s.qty}</em>
            {!touch && <span className="build-num">{(i + 1) % 10}</span>}
          </button>
        ))}
      </div>
      <div className="build-help">
        {touch ? (
          <>
            <button className={`shop-buy ${erase ? "" : "main"}`} onClick={() => useStore.getState().setBuildErase(false)}>
              Place
            </button>
            <button className={`shop-buy ${erase ? "main" : ""}`} onClick={() => useStore.getState().setBuildErase(true)}>
              Break
            </button>
            <button className="shop-buy" onClick={() => world?.undoPlace()}>
              Undo
            </button>
            <button className="shop-buy" onClick={() => world?.setBuildMode(false)}>
              Done
            </button>
          </>
        ) : (
          <span>
            <b>{chosen ? ITEMS[chosen.itemId]?.name : "Building"}</b> · Click to place · Right-click to break · <span className="key">Z</span> undo · <span className="key">C</span> done
          </span>
        )}
      </div>
    </div>
  );
}
