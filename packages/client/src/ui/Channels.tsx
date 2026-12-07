import { useEffect, useState } from "react";
import type { ChannelInfo, ClientMessage } from "@lumerus/shared";
import { fetchChannels } from "../net/api";
import { useStore } from "./store";

/** The channel pill under the minimap. Open, it lists every channel of this map with how full each is. */
export function ChannelPicker({ send }: { send: (msg: ClientMessage) => void }) {
  const mapId = useStore((s) => s.mapId);
  const channel = useStore((s) => s.channel);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<ChannelInfo[] | null>(null);

  // counts come from the server's matchmaker, refreshed while the list is open
  useEffect(() => {
    if (!open || channel === null) return;
    let live = true;
    const pull = () =>
      fetchChannels(mapId)
        .then((r) => live && setRows(r))
        .catch(() => live && setRows([]));
    pull();
    const id = setInterval(pull, 4000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [open, mapId, channel]);

  // a switch or a portal lands you somewhere new: close the list
  useEffect(() => setOpen(false), [mapId, channel]);

  if (channel === null) return null;
  return (
    <div className="channel-picker">
      <button className={`channel-pill ${open ? "on" : ""}`} onClick={() => setOpen((v) => !v)} title="Change channel">
        Ch {channel}
      </button>
      {open && (
        <div className="channel-list">
          <div className="channel-head">Channels</div>
          {rows === null && <div className="channel-note">Counting…</div>}
          {rows?.length === 0 && <div className="channel-note">Could not reach the channel list.</div>}
          {rows?.map((r) => {
            const here = r.channel === channel;
            const full = r.players >= r.capacity;
            return (
              <button key={r.channel} className={`channel-row ${here ? "here" : ""}`} disabled={here || full} onClick={() => send({ type: "channel", channel: r.channel })}>
                <b>Channel {r.channel}</b>
                <span className="channel-bar">
                  <i style={{ width: `${Math.min(100, (r.players / r.capacity) * 100)}%` }} />
                </span>
                <small>{here ? "You are here" : full ? "Full" : `${r.players} / ${r.capacity}`}</small>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
