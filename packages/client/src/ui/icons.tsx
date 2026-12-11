import type { ReactElement } from "react";
import type { ItemDef, ItemType } from "@lumerus/shared";

/** Small hand-drawn glyph set for skills and items (24×24 viewBox). */
const GLYPHS: Record<string, ReactElement> = {
  sword: (
    <>
      <path d="M17.5 3.5 21 3l-.5 3.5-9.8 9.8-3-3z" fill="#f4f8ff" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="m6.2 12.8 5 5M4 20l3.5-3.5" stroke="#24183a" strokeWidth="2.4" strokeLinecap="round" />
      <path d="m6.2 12.8 5 5" stroke="#ffd23f" strokeWidth="1.2" strokeLinecap="round" />
    </>
  ),
  crescent: (
    <path d="M20 5c-6 0-12 4-14 13 3-5 8-8 14-8-2-1-3-3 0-5z" fill="#cfe6ff" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
  ),
  shield: (
    <path d="M12 2.8 19.5 5.5V11c0 5-3.3 8.5-7.5 10.2C7.8 19.5 4.5 16 4.5 11V5.5z" fill="#9fd0ff" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
  ),
  burst: (
    <path d="m12 2 2.2 5.6L20 6l-3 5 4 3.6-5.5.6L15 21l-3-4.5L9 21l-.5-5.8L3 14.6 7 11 4 6l5.8 1.6z" fill="#ffd23f" stroke="#24183a" strokeWidth="1.3" strokeLinejoin="round" />
  ),
  dash: (
    <>
      <path d="M4 8h9M2 12h12M4 16h9" stroke="#f4f8ff" strokeWidth="2" strokeLinecap="round" />
      <path d="m14 6 6 6-6 6z" fill="#f4f8ff" stroke="#24183a" strokeWidth="1.3" strokeLinejoin="round" />
    </>
  ),
  flame: (
    <path d="M12 2.5c1 3.5 6 6 6 11a6 6 0 0 1-12 0c0-2.6 1.6-4.2 2.6-5.2.2 2 1 3 2 3.4-.6-3.4.4-6.6 1.4-9.2z" fill="#ff9a3d" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4.6" fill="#ffd23f" stroke="#24183a" strokeWidth="1.4" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" stroke="#ffd23f" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  prism: (
    <path d="m12 2.5 7 9.5-7 9.5-7-9.5z" fill="#c9a8ff" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
  ),
  sparkle: (
    <path d="M12 2c.8 4.6 3.4 7.2 8 8-4.6.8-7.2 3.4-8 8-.8-4.6-3.4-7.2-8-8 4.6-.8 7.2-3.4 8-8z" fill="#e9dcff" stroke="#24183a" strokeWidth="1.3" strokeLinejoin="round" />
  ),
  arrow: (
    <>
      <path d="M4 20 18 6" stroke="#f4f8ff" strokeWidth="2" strokeLinecap="round" />
      <path d="m20 4-6.5 1.5 5 5z" fill="#f4f8ff" stroke="#24183a" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M4 20l1-4M4 20l4-1" stroke="#7dffb0" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  volley: (
    <>
      <path d="M5 4v12M12 3v13M19 4v12" stroke="#f4f8ff" strokeWidth="1.8" strokeLinecap="round" />
      <path d="m2.5 15 2.5 5 2.5-5zM9.5 15l2.5 5 2.5-5zM16.5 15l2.5 5 2.5-5z" fill="#7dffb0" stroke="#24183a" strokeWidth="1.1" strokeLinejoin="round" />
    </>
  ),
  trap: (
    <>
      <circle cx="12" cy="13" r="7.5" fill="none" stroke="#f4f8ff" strokeWidth="2" strokeDasharray="3 2" />
      <circle cx="12" cy="13" r="3" fill="#7dffb0" stroke="#24183a" strokeWidth="1.3" />
    </>
  ),
  swirl: (
    <path d="M12 12c0-2 2.5-2.5 3.5-1 1.6 2.4-1 6-4.5 5.5-4-.6-5.6-5.4-3-8.6 3.2-3.8 9.6-2.6 11 2" fill="none" stroke="#f4f8ff" strokeWidth="2.2" strokeLinecap="round" />
  ),
  potion: (
    <>
      <path d="M9.5 3h5v4.5l4 5.5a5 5 0 0 1-4 8h-5a5 5 0 0 1-4-8l4-5.5z" fill="#ff6b8a" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M8.5 13h7" stroke="#ffd0dc" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  fish: (
    <>
      <path d="M3 12c3-4.500 9-5.500 13-2.500l4.500-3v11l-4.500-3c-4 3-10 2-13-2.500z" fill="#ffb86b" stroke="#24183a" strokeWidth="1.400" strokeLinejoin="round" />
      <circle cx="7.500" cy="11.200" r="1.100" fill="#24183a" />
    </>
  ),
  rod: (
    <>
      <path d="M4 21 19 4" stroke="#8a5a2b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M4 21 19 4" stroke="#c9995a" strokeWidth="1" strokeLinecap="round" />
      <circle cx="8" cy="16.5" r="2.2" fill="#d8e2ee" stroke="#24183a" strokeWidth="1.2" />
      <path d="M19 4c1.500 4 1.500 9 0 13" fill="none" stroke="#f4f8ff" strokeWidth="0.9" />
      <path d="M19 17c-1.200 0-1.600 1.600-.400 2.200" fill="none" stroke="#24183a" strokeWidth="1.2" strokeLinecap="round" />
    </>
  ),
  medal: (
    <>
      <path d="M8 2h3l2 6h-3zM16 2h-3l-2 6h3z" fill="#5cb6ff" stroke="#24183a" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="12" cy="15" r="6.500" fill="#ffd23f" stroke="#24183a" strokeWidth="1.400" />
      <path d="M8.500 15c1.500-2 4.500-2.500 6.500-.800l1.500-1v3.600l-1.500-1c-2 1.700-5 1.200-6.500-.800z" fill="#ff9a5a" stroke="#24183a" strokeWidth="0.9" strokeLinejoin="round" />
    </>
  ),
  boot: (
    <>
      <path d="M7 3h6v9l6 3c1.500.800 1.500 3 1.500 5H4.500l.500-5z" fill="#7a5a3a" stroke="#24183a" strokeWidth="1.400" strokeLinejoin="round" />
      <path d="M5 17h15.500" stroke="#24183a" strokeWidth="1.200" />
      <path d="M13 9l2 1M13 11.500l2.500 1.200" stroke="#c9a46a" strokeWidth="1.100" strokeLinecap="round" />
    </>
  ),
  dust: (
    <>
      <path d="M4 19c2-5 5-8 8-8s6 3 8 8z" fill="#b9a8ff" stroke="#3a2a6e" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M12 3l1.200 2.800L16 7l-2.800 1.200L12 11l-1.200-2.800L8 7l2.800-1.200z" fill="#fff" stroke="#3a2a6e" strokeWidth="1" strokeLinejoin="round" />
      <circle cx="18.500" cy="11" r="1.200" fill="#fff" />
      <circle cx="5.500" cy="12.500" r="1" fill="#fff" />
    </>
  ),
  ore: (
    <>
      <path d="M4 16.5 6.5 9l5-3.500 6.500 2 2.500 6-2.500 5.500H7z" fill="#8f8a9c" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="m9 11.500 2-1.800 1.800 1.800-1.800 2zM14 15l1.600-1.400 1.400 1.400-1.400 1.600zM8.500 16.500l1.200-1 1 1-1 1.200z" fill="#ffb469" stroke="#24183a" strokeWidth="0.9" strokeLinejoin="round" />
    </>
  ),
  ingot: (
    <>
      <path d="M7 8.500h10l3.500 8.500h-17z" fill="#e0a56a" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M8.200 10.500h7.600" stroke="#fff0d6" strokeWidth="1.500" strokeLinecap="round" />
    </>
  ),
  pick: (
    <>
      <path d="M7 19 16 8" stroke="#24183a" strokeWidth="3.800" strokeLinecap="round" />
      <path d="M7 19 16 8" stroke="#b07a48" strokeWidth="1.900" strokeLinecap="round" />
      <path d="M9.500 4.500c4-1 8.500 1.500 10.500 6.500-2.500-2.500-6-3.800-8.500-3.500z" fill="#cdd6e8" stroke="#24183a" strokeWidth="1.400" strokeLinejoin="round" />
    </>
  ),
  gift: (
    <>
      <path d="M4 9h16v12H4z" fill="#e0404a" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M3 6.5h18V10H3z" fill="#e0404a" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M12 6.5V21" stroke="#ffd23f" strokeWidth="2.4" />
      <path d="M12 6.5C10 3 6.5 3.5 7.5 6.2M12 6.5c2-3.500 5.500-3 4.500-.3" fill="none" stroke="#24183a" strokeWidth="1.4" strokeLinecap="round" />
    </>
  ),
  cookie: (
    <>
      <path d="M12 3a3 3 0 0 1 2.400 4.800L19 10.500l-1 2.500-3.500-1 1.500 8.500h-3L12 16l-1 4.500H8l1.500-8.500-3.500 1-1-2.500 4.600-2.700A3 3 0 0 1 12 3z" fill="#c8844a" stroke="#24183a" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M9 11.500h6M9.500 14h5" stroke="#fff6ea" strokeWidth="1.2" strokeLinecap="round" />
    </>
  ),
  tinsel: (
    <>
      <path d="M3 8c3 4 6 4 9 0s6-4 9 0M3 15c3 4 6 4 9 0s6-4 9 0" fill="none" stroke="#24183a" strokeWidth="3.200" strokeLinecap="round" />
      <path d="M3 8c3 4 6 4 9 0s6-4 9 0M3 15c3 4 6 4 9 0s6-4 9 0" fill="none" stroke="#ffd23f" strokeWidth="1.600" strokeLinecap="round" />
      <circle cx="7.500" cy="11" r="1.300" fill="#ff5a66" />
      <circle cx="16.500" cy="18" r="1.300" fill="#6fd0ff" />
    </>
  ),
  coal: (
    <>
      <path d="m6 7 6-3.500L19 7l2 6-4 6.500H8L3 13z" fill="#3a3340" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M9 10.500 12 13l3.500-2" fill="none" stroke="#ff8a3c" strokeWidth="1.400" strokeLinecap="round" />
    </>
  ),
  gem: (
    <path d="M6 4h12l3.5 5L12 21 2.5 9z" fill="#8fe3ff" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
  ),
  cube: (
    <>
      <path d="m12 2.5 8.5 4.8v9.4L12 21.5l-8.5-4.8V7.3z" fill="#c9955a" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M3.5 7.3 12 12l8.5-4.7M12 12v9.5" stroke="#24183a" strokeWidth="1.2" />
    </>
  ),
  chair: (
    <path d="M7 3h10v9H7zM5 12h14v3H5zM6 15v6M18 15v6" fill="#c9955a" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
  ),
  armor: (
    <path d="M8 3h8l4 3-2 4-1-1v12H7V9l-1 1-2-4z" fill="#9fd0ff" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
  ),
  staff: (
    <>
      <path d="M6 20 15.5 8.5" stroke="#24183a" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M6 20 15.5 8.5" stroke="#b07a48" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="17" cy="6.5" r="3.6" fill="#ffa23a" stroke="#24183a" strokeWidth="1.4" />
      <circle cx="16" cy="5.6" r="1" fill="#fff3c4" />
    </>
  ),
  bow: (
    <>
      <path d="M6 3c9 2 13 8 12 18" fill="none" stroke="#24183a" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M6 3c9 2 13 8 12 18" fill="none" stroke="#b07a48" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M6 3 18 21" stroke="#f4f8ff" strokeWidth="1" />
      <path d="m4 20 11-11m0 0-.4 3.2M15 9l-3.2.4" stroke="#24183a" strokeWidth="1.5" strokeLinecap="round" />
    </>
  ),
  helm: (
    <>
      <path d="M4.5 14a7.5 7.5 0 0 1 15 0v3.5h-4.2V14h-6.6v3.5H4.5z" fill="#cdd6e8" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M12 6.5V3.5" stroke="#e0485e" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  pants: (
    <path d="M6 3.5h12l1 17h-5.5L12 10l-1.5 10.5H5z" fill="#7d8fd6" stroke="#24183a" strokeWidth="1.4" strokeLinejoin="round" />
  ),
  ring: (
    <>
      <circle cx="12" cy="14.5" r="5.6" fill="none" stroke="#24183a" strokeWidth="4.2" />
      <circle cx="12" cy="14.5" r="5.6" fill="none" stroke="#ffd23f" strokeWidth="2.2" />
      <path d="m12 2.8 3 3.2-3 3.4-3-3.4z" fill="#7ad8ff" stroke="#24183a" strokeWidth="1.3" strokeLinejoin="round" />
    </>
  ),
};

const SKILL_GLYPH: Record<string, string> = {
  bw_slash: "sword",
  bw_cleave: "crescent",
  bw_guard: "shield",
  bw_smash: "burst",
  bw_dash: "dash",
  em_bolt: "flame",
  em_nova: "sun",
  em_beam: "prism",
  em_ward: "shield",
  em_blink: "sparkle",
  pf_shot: "arrow",
  pf_volley: "volley",
  pf_pierce: "arrow",
  pf_trap: "trap",
  pf_roll: "swirl",
  db_fang: "sword",
  db_flurry: "swirl",
  db_veil: "dust",
  db_throw: "arrow",
  db_step: "dash",
};

const ITEM_GLYPH: Record<ItemType, string> = {
  weapon: "sword",
  armor: "armor",
  consumable: "potion",
  material: "gem",
  furniture: "chair",
  block: "cube",
  mount: "swirl",
  tool: "pick",
};

export function Glyph({ name, size = 24 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {GLYPHS[name] ?? GLYPHS.sparkle}
    </svg>
  );
}

export function SkillIcon({ id, size }: { id: string; size?: number }) {
  return <Glyph name={SKILL_GLYPH[id] ?? "sparkle"} size={size} />;
}

const SLOT_GLYPH: Record<string, string> = { head: "helm", chest: "armor", legs: "pants", accessory: "ring" };
const WEAPON_GLYPH: Record<string, string> = { bladewarden: "sword", embermage: "staff", pathfinder: "bow", duskblade: "sword" };

/** Icon for an item: weapons by class, armour by slot, everything else by type. */
export function ItemIcon({ item, type, size }: { item?: ItemDef; type?: ItemType; size?: number }) {
  let name = "gem";
  if (item?.slot === "weapon") name = WEAPON_GLYPH[item.classId ?? ""] ?? "sword";
  else if (item?.slot) name = SLOT_GLYPH[item.slot] ?? "armor";
  else if (item?.glyph) name = item.glyph;
  else if (item || type) name = ITEM_GLYPH[(item?.type ?? type)!];
  return <Glyph name={name} size={size} />;
}

export function SlotIcon({ slot, classId, size }: { slot: string; classId?: string; size?: number }) {
  return <Glyph name={slot === "weapon" ? (WEAPON_GLYPH[classId ?? ""] ?? "sword") : (SLOT_GLYPH[slot] ?? "armor")} size={size} />;
}
