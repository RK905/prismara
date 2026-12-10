/** Who may come into a player's Homestead. The owner, and anyone they invite, always can. */
export type HomeDoor = "locked" | "friends" | "open";

export const HOME_DOORS: { id: HomeDoor; label: string; note: string }[] = [
  { id: "locked", label: "Locked", note: "Only you, and friends you invite" },
  { id: "friends", label: "Friends", note: "Your party and guild can drop by" },
  { id: "open", label: "Open", note: "Anyone can visit" },
];

export const isHomeDoor = (v: unknown): v is HomeDoor => v === "locked" || v === "friends" || v === "open";

/** How long an invite to your home lets that friend in. */
export const HOME_PASS_MS = 30 * 60_000;
/** Between two visits, so a full home can't be spammed with arrivals. */
export const HOME_VISIT_COOLDOWN_MS = 10_000;
/** The furthest a block can be placed or broken from, measured as the server does. */
export const BUILD_REACH = 6;

/** What a visitor or the owner is told about the home they are in. */
export interface HomeInfo {
  ownerId: string;
  ownerName: string;
  door: HomeDoor;
  /** You own this home. */
  mine: boolean;
}
