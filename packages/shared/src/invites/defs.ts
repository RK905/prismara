/**
 * Inviting friends. Every account has a link; an account made through it remembers who sent
 * it. The friend counts once one of their characters reaches INVITE_LEVEL, so an empty
 * throwaway account earns nothing. When a friend counts, both accounts get gems and the
 * Kindred Sparks aura, and the inviter works towards the milestones below.
 */

/** A friend's character must reach this level before the invite pays. */
export const INVITE_LEVEL = 10;
/** Gems each side gets when a friend counts. */
export const INVITE_GEMS = 100;
/** Only this many friends pay the inviter gems; milestones and the list keep counting. */
export const INVITE_GEM_CAP = 10;
/** The aura both sides get. */
export const INVITE_AURA = "kindred_sparks";

export interface InviteMilestone {
  friends: number;
  cosmetic?: string;
  gems?: number;
  label: string;
}

export const INVITE_MILESTONES: InviteMilestone[] = [
  { friends: 1, cosmetic: INVITE_AURA, label: "Kindred Sparks aura" },
  { friends: 3, cosmetic: "kindred_lynx", label: "Kindred Lynx mount" },
  { friends: 5, gems: 500, label: "500 bonus gems" },
];

export interface InviteFriend {
  /** The friend's highest character, or null if they haven't made one yet. */
  name: string | null;
  level: number;
  counted: boolean;
  joinedAt: number;
}

/** What GET /api/invites returns. */
export interface InviteState {
  code: string;
  friends: InviteFriend[];
  counted: number;
  /** Name of whoever invited this account, if anyone. */
  invitedBy: string | null;
  /** True once this account's own invite has paid out. */
  invitedCounted: boolean;
}

/** Invite codes: 8 letters and digits, no look-alikes (0/O, 1/I/L). */
export const INVITE_CODE_RE = /^[A-HJKMNP-Z2-9]{8}$/;

export function normalizeInviteCode(raw: unknown): string | null {
  const code = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  return INVITE_CODE_RE.test(code) ? code : null;
}
