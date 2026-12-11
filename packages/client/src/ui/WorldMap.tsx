import { useState } from "react";
import { GEAR_GATES, MAP_LABELS, type MapId } from "@lumerus/shared";

type Kind = "town" | "field" | "dungeon" | "raid" | "home";

interface Place {
  id: MapId;
  x: number;
  y: number;
  kind: Kind;
  /** The land it sits on, which sets the colour of its patch. */
  land: "meadow" | "ember" | "frost" | "sand";
  /** Which place you walk in from. */
  from?: MapId;
}

/** Laid out by hand: south-west is home, the road climbs north-east into harder country. */
const PLACES: Place[] = [
  { id: "solhaven", x: 150, y: 286, kind: "town", land: "meadow" },
  { id: "housing", x: 56, y: 330, kind: "home", land: "meadow", from: "solhaven" },
  { id: "guild_house", x: 62, y: 226, kind: "home", land: "meadow", from: "solhaven" },
  { id: "hollow_prism", x: 236, y: 344, kind: "dungeon", land: "meadow", from: "solhaven" },
  { id: "sunveil", x: 274, y: 216, kind: "field", land: "meadow", from: "solhaven" },
  { id: "coral_coast", x: 178, y: 160, kind: "field", land: "sand", from: "sunveil" },
  { id: "emberfall", x: 398, y: 158, kind: "field", land: "ember", from: "sunveil" },
  { id: "cinder_vault", x: 520, y: 214, kind: "dungeon", land: "ember", from: "emberfall" },
  { id: "frostmere", x: 420, y: 62, kind: "field", land: "frost", from: "emberfall" },
  { id: "glass_cathedral", x: 548, y: 44, kind: "raid", land: "frost", from: "frostmere" },
];
const BY_ID = Object.fromEntries(PLACES.map((p) => [p.id, p])) as Record<MapId, Place>;

const LAND = { meadow: "#7ed56f", ember: "#f0955a", frost: "#bfe6f7", sand: "#ffe7a3" };
const KIND_LABEL: Record<Kind, string> = { town: "Town", field: "Field", dungeon: "Dungeon", raid: "Raid", home: "Home" };
const RADIUS: Record<Kind, number> = { town: 19, field: 17, dungeon: 13, raid: 15, home: 11 };

/** A marker's picture, drawn around 0,0. */
function Mark({ kind }: { kind: Kind }) {
  const ink = { stroke: "#24183a", strokeWidth: 1.6, strokeLinejoin: "round" as const };
  if (kind === "town")
    return (
      <>
        <path d="M-9 8V-2l5-5 5 5V8z" fill="#fff4d6" {...ink} />
        <path d="M1 8V-5l4-4 4 4V8z" fill="#ffd97a" {...ink} />
        <path d="M-11 -1l7-7 5 5 4-4 6 6" fill="none" stroke="#d2493f" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </>
    );
  if (kind === "field")
    return (
      <>
        <path d="M-10 7 -3-6l4 6 3-4 6 11z" fill="#fff" {...ink} />
        <circle cx="6" cy="-6" r="2.6" fill="#ffd23f" {...ink} />
      </>
    );
  if (kind === "dungeon")
    return <path d="M-7 7V-2a7 7 0 0 1 14 0V7zM-3 7V0a3 3 0 0 1 6 0V7z" fill="#e9e3ff" fillRule="evenodd" {...ink} />;
  if (kind === "raid")
    return (
      <>
        <path d="M0-10 3-3h7l-5.500 4.500L6.500 9 0 4.500-6.500 9l2-7.500L-10-3h7z" fill="#ffe27a" {...ink} />
      </>
    );
  return <path d="M-6 6V-1l6-5 6 5V6z" fill="#fff4d6" {...ink} />;
}

export function WorldMap({ here, subtitles, gearScore, onClose }: { here: string; subtitles: Record<string, string>; gearScore: number; onClose: () => void }) {
  const [picked, setPicked] = useState<MapId>(here in BY_ID ? (here as MapId) : "solhaven");
  const place = BY_ID[picked];
  const gate = GEAR_GATES[picked];
  // the walk from town to the picked place, drawn brighter than the other roads
  const route = new Set<MapId>();
  for (let p: Place | undefined = place; p; p = p.from ? BY_ID[p.from] : undefined) route.add(p.id);

  return (
    <div className="bag-window map-window" onPointerDown={(e) => e.stopPropagation()}>
      <div className="win-title">
        World Map
        <button className="win-close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      <svg className="map-art" viewBox="0 0 620 390" role="img" aria-label="Map of the shard">
        <defs>
          <radialGradient id="map-sea" cx="50%" cy="45%" r="75%">
            <stop offset="0" stopColor="#8fd0ff" />
            <stop offset="1" stopColor="#4d8fe0" />
          </radialGradient>
        </defs>
        <rect width="620" height="390" rx="12" fill="url(#map-sea)" />
        {/* the island, then a patch of each land's colour under its places */}
        <path
          d="M20 300c-14-50 4-104 46-116 30-9 60 6 92-12 40-22 70-60 124-74 30-8 60-52 108-66 60-18 130-22 176 6 40 24 44 78 22 116-18 30 6 60-6 96-14 42-70 50-116 46-40-4-66 26-110 46-50 22-104 30-164 34-70 4-150-10-172-76z"
          fill="#f4e7b6"
          stroke="#24183a"
          strokeWidth="3"
        />
        {PLACES.filter((p) => p.kind !== "home").map((p) => (
          <ellipse key={p.id} cx={p.x} cy={p.y + 4} rx={p.kind === "field" ? 62 : 44} ry={p.kind === "field" ? 44 : 32} fill={LAND[p.land]} opacity="0.75" />
        ))}
        {/* roads */}
        {PLACES.filter((p) => p.from).map((p) => {
          const a = BY_ID[p.from!];
          const on = route.has(p.id) && route.has(a.id);
          return (
            <line key={p.id} x1={a.x} y1={a.y} x2={p.x} y2={p.y} stroke={on ? "#fff" : "#8a6a3c"} strokeWidth={on ? 4 : 3} strokeDasharray={on ? "2 9" : "1 8"} strokeLinecap="round" />
          );
        })}
        {PLACES.map((p) => {
          const r = RADIUS[p.kind];
          const isHere = p.id === here;
          return (
            <g key={p.id} className={`map-place ${picked === p.id ? "on" : ""}`} transform={`translate(${p.x} ${p.y})`} onClick={() => setPicked(p.id)}>
              {isHere && <circle className="map-here" r={r + 7} fill="none" stroke="#fff" strokeWidth="3" />}
              <circle r={r} fill={p.kind === "raid" ? "#6a4fd8" : p.kind === "dungeon" ? "#4a4a8a" : p.kind === "town" ? "#ffb23f" : p.kind === "home" ? "#c98a4b" : "#3fa85a"} stroke="#24183a" strokeWidth="2.5" />
              <g transform={`scale(${r / 17})`}>
                <Mark kind={p.kind} />
              </g>
              <text y={r + 14} textAnchor="middle">
                {MAP_LABELS[p.id]}
              </text>
              {isHere && (
                <text className="map-you" y={-r - 12} textAnchor="middle">
                  You are here
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="map-detail">
        <span className={`map-kind kind-${place.kind}`}>{KIND_LABEL[place.kind]}</span>
        <div>
          <b>{MAP_LABELS[place.id]}</b>
          <small>{subtitles[place.id] ?? ""}</small>
        </div>
        <div className="map-how">
          {place.id === here ? "You are here." : place.from ? `Enter from ${MAP_LABELS[place.from]}.` : "Where every journey starts, and where a knockout returns you."}
          {gate && (
            <em className={gearScore >= gate.score ? "ok" : ""}>
              {gate.hard ? "Needs" : "Recommends"} gear score {gate.score} · yours {gearScore}
            </em>
          )}
        </div>
      </div>
    </div>
  );
}
