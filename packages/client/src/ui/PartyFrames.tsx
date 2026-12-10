import { useState } from "react";
import { CLASSES, MAP_LABELS, PARTY_XP_BONUS, type ClientMessage, type PartyMemberInfo } from "@lumerus/shared";
import { useStore } from "./store";

const placeName = (m: PartyMemberInfo) => {
  const label = MAP_LABELS[m.mapId as keyof typeof MAP_LABELS] ?? m.mapId;
  return m.channel ? `${label} · Ch ${m.channel}` : label;
};

/** One small frame per other party member, under the player frame: health, level and where they are. */
export function PartyFrames({ send, mapId }: { send: (msg: ClientMessage) => void; mapId: string }) {
  const party = useStore((s) => s.party);
  const me = useStore((s) => s.selectedCharacterId);
  const channel = useStore((s) => s.channel);
  const [menu, setMenu] = useState<string | null>(null);
  if (!party) return null;
  const leader = party.leader === me;
  const others = party.members.filter((m) => m.characterId !== me);
  const nearby = others.filter((m) => m.online && m.mapId === mapId && (m.channel ?? null) === channel).length;

  return (
    <div className="party-frames">
      <div className="party-head">
        Party {party.members.length}/4
        {nearby > 0 && <span title="Kills shared with party members nearby give extra XP">+{Math.round(nearby * PARTY_XP_BONUS * 100)}% XP</span>}
      </div>
      {others.map((m) => {
        const away = m.online && (m.mapId !== mapId || (m.channel ?? null) !== channel);
        const pct = m.online ? Math.max(0, Math.min(100, (m.hp / Math.max(1, m.maxHp)) * 100)) : 0;
        return (
          <div key={m.characterId} className={`party-frame ${m.online ? "" : "offline"} ${m.dead ? "dead" : ""}`}>
            <button className="pfr-main" onClick={() => setMenu(menu === m.characterId ? null : m.characterId)} aria-expanded={menu === m.characterId}>
              <span className={`slot-emblem cls-${m.classId}`}>{CLASSES[m.classId]?.name[0]}</span>
              <span className="pfr-body">
                <span className="pfr-name">
                  {party.leader === m.characterId && <i className="pfr-crown" title="Party leader">♛</i>}
                  {m.name} <small>Lv.{m.level}</small>
                </span>
                <span className="pfr-hp">
                  <i style={{ width: `${pct}%` }} />
                </span>
                {(!m.online || away || m.dead) && <small className="pfr-where">{!m.online ? "Offline" : m.dead ? "Knocked out" : placeName(m)}</small>}
              </span>
            </button>
            {menu === m.characterId && (
              <div className="pfr-menu">
                {away && (
                  <button onClick={() => (send({ type: "party_goto", characterId: m.characterId }), setMenu(null))}>Go to {MAP_LABELS[m.mapId as keyof typeof MAP_LABELS] ?? "them"}</button>
                )}
                {m.online && <button onClick={() => (send({ type: "home_invite", targetName: m.name }), setMenu(null))}>Invite to my home</button>}
                <button onClick={() => (send({ type: "home_visit", ownerId: m.characterId }), setMenu(null))}>Visit their home</button>
                {leader && <button onClick={() => (send({ type: "party_promote", characterId: m.characterId }), setMenu(null))}>Make leader</button>}
                {leader && (
                  <button className="bad" onClick={() => (send({ type: "party_kick", characterId: m.characterId }), setMenu(null))}>
                    Remove from party
                  </button>
                )}
                <button className="bad" onClick={() => (send({ type: "party_leave" }), setMenu(null))}>
                  Leave party
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
