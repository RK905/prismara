import { randomInt } from "node:crypto";
import { Router } from "express";
import {
  INVITE_AURA,
  INVITE_GEMS,
  INVITE_GEM_CAP,
  INVITE_LEVEL,
  INVITE_MILESTONES,
  COSMETICS,
  normalizeInviteCode,
  type InviteState,
} from "@lumerus/shared";
import { prisma } from "./db.js";
import { safe } from "./safe.js";
import { account } from "./auth/routes.js";

/*
 * Invite links. An account gets a code the first time it asks; a new account made with that
 * code remembers who invited it. The invite pays out once, when one of the new account's
 * characters reaches INVITE_LEVEL: both accounts get gems and the aura, and the inviter gets
 * any milestone they just reached. The code is only taken at sign-up, so nobody can attach
 * an old account to a friend later.
 */

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

/** The account behind an invite code, if the code is real. */
export async function inviterFor(raw: unknown): Promise<string | null> {
  const code = normalizeInviteCode(raw);
  if (!code) return null;
  const user = await prisma.user.findUnique({ where: { inviteCode: code }, select: { id: true } });
  return user?.id ?? null;
}

async function codeFor(userId: string): Promise<string> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { inviteCode: true } });
  if (user?.inviteCode) return user.inviteCode;
  for (let tries = 0; tries < 5; tries++) {
    const code = newCode();
    // only set it if nobody (a second tab) set one first; a clash with another account's code throws
    try {
      const done = await prisma.user.updateMany({ where: { id: userId, inviteCode: null }, data: { inviteCode: code } });
      if (done.count === 1) return code;
      const again = await prisma.user.findUnique({ where: { id: userId }, select: { inviteCode: true } });
      if (again?.inviteCode) return again.inviteCode;
    } catch {
      /* taken: try another */
    }
  }
  throw new Error("Could not make an invite code");
}

/** The name players know an account by: its highest-level character. */
async function shownName(userId: string): Promise<{ name: string | null; level: number }> {
  const top = await prisma.character.findFirst({ where: { userId }, orderBy: [{ level: "desc" }, { createdAt: "asc" }], select: { name: true, level: true } });
  return { name: top?.name ?? null, level: top?.level ?? 0 };
}

/** "a", "a and b", "a, b and c". */
const listed = (parts: (string | null)[]) => {
  const xs = parts.filter((x): x is string => !!x);
  return xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
};

const parseOwned = (raw: string): string[] => {
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
};

/* ---------------------------------------------------------------- payout */

export interface InvitePayout {
  inviterId: string;
  /** What each side was given, for the message they see. */
  inviteeText: string;
  inviterText: string;
}

/**
 * Pay out this account's invite if it is due: it was invited, has not been paid, and has a
 * character at INVITE_LEVEL or above. Safe to call as often as you like; it pays once.
 */
export async function payInvite(userId: string): Promise<InvitePayout | null> {
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { invitedById: true, inviteCountedAt: true, guest: true } });
  // a guest costs nothing to make, so it only counts once it's saved with an email
  if (!me?.invitedById || me.inviteCountedAt || me.guest) return null;
  const grown = await prisma.character.count({ where: { userId, level: { gte: INVITE_LEVEL } } });
  if (!grown) return null;

  return prisma.$transaction(async (tx) => {
    // the write that claims the payout: a second call racing this one finds it already set
    const claimed = await tx.user.updateMany({ where: { id: userId, inviteCountedAt: null, invitedById: { not: null }, guest: false }, data: { inviteCountedAt: new Date() } });
    if (claimed.count !== 1) return null;
    const invitee = await tx.user.findUnique({ where: { id: userId }, select: { invitedById: true, cosmetics: true } });
    const inviter = invitee?.invitedById ? await tx.user.findUnique({ where: { id: invitee.invitedById }, select: { id: true, cosmetics: true } }) : null;
    if (!invitee || !inviter) return null;

    // the friend: gems and the aura
    const theirs = parseOwned(invitee.cosmetics);
    const gift = !theirs.includes(INVITE_AURA);
    await tx.user.update({
      where: { id: userId },
      data: { gems: { increment: INVITE_GEMS }, ...(gift ? { cosmetics: JSON.stringify([...theirs, INVITE_AURA]) } : {}) },
    });
    const inviteeText = listed([`${INVITE_GEMS} Prism Gems`, gift ? COSMETICS[INVITE_AURA].name : null]);

    // the inviter: gems for the first few friends, and any milestone this friend reaches
    const counted = await tx.user.count({ where: { invitedById: inviter.id, inviteCountedAt: { not: null } } });
    const owned = parseOwned(inviter.cosmetics);
    let gems = counted <= INVITE_GEM_CAP ? INVITE_GEMS : 0;
    const got: string[] = [];
    for (const m of INVITE_MILESTONES) {
      // cosmetics catch up if one was ever missed; gem milestones pay on the exact friend only
      if (m.cosmetic && counted >= m.friends && !owned.includes(m.cosmetic)) {
        owned.push(m.cosmetic);
        got.push(COSMETICS[m.cosmetic]?.name ?? m.cosmetic);
      }
      if (m.gems && counted === m.friends) gems += m.gems;
    }
    await tx.user.update({
      where: { id: inviter.id },
      data: { ...(gems ? { gems: { increment: gems } } : {}), ...(got.length ? { cosmetics: JSON.stringify(owned) } : {}) },
    });
    const inviterText = listed([gems ? `${gems} Prism Gems` : null, ...got]);
    return { inviterId: inviter.id, inviteeText, inviterText };
  });
}

/* --------------------------------------------------- telling who's online */

/**
 * Rooms register each joined player here, so an inviter in any room hears straight away when
 * their friend's invite pays. Keyed by account; a player can only be in one room at a time.
 */
const listeners = new Map<string, (text: string) => void>();

export function onInviteNews(userId: string, fn: (text: string) => void): () => void {
  listeners.set(userId, fn);
  return () => {
    if (listeners.get(userId) === fn) listeners.delete(userId);
  };
}

export function tellAccount(userId: string, text: string) {
  listeners.get(userId)?.(text);
}

/* ---------------------------------------------------------------- routes */

export const inviteRouter = Router();

/** Your code, who you've brought in, and who brought you. */
inviteRouter.get("/", safe(async (req, res) => {
  const me = await account(req, res);
  if (!me) return;
  const code = await codeFor(me.userId);
  const user = await prisma.user.findUnique({ where: { id: me.userId }, select: { invitedById: true, inviteCountedAt: true } });
  const invitees = await prisma.user.findMany({
    where: { invitedById: me.userId },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, createdAt: true, inviteCountedAt: true },
  });
  const friends = await Promise.all(
    invitees.map(async (u) => ({ ...(await shownName(u.id)), counted: !!u.inviteCountedAt, joinedAt: u.createdAt.getTime() }))
  );
  const counted = await prisma.user.count({ where: { invitedById: me.userId, inviteCountedAt: { not: null } } });
  const state: InviteState = {
    code,
    friends,
    counted,
    invitedBy: user?.invitedById ? (await shownName(user.invitedById)).name : null,
    invitedCounted: !!user?.inviteCountedAt,
  };
  res.json(state);
}));

/** Who a link is from, for the sign-up screen. Gives only a character name, which anyone in game can see. */
inviteRouter.get("/from/:code", safe(async (req, res) => {
  const id = await inviterFor(req.params.code);
  if (!id) return res.status(404).json({ error: "That invite link isn't valid." });
  res.json({ name: (await shownName(id)).name });
}));
