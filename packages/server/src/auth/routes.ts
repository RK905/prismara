import { Router, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import {
  CLASSES,
  ITEMS,
  MAX_CHARS_PER_ACCOUNT,
  starterLoadout,
  type Appearance,
  type ClassId,
  type Equipment,
  type InventorySlot,
} from "@lumerus/shared";
import { prisma } from "../db.js";
import { safe } from "../safe.js";
import { inviterFor } from "../invites.js";
import { tooMany } from "../ratelimit.js";
import { randomBytes } from "node:crypto";
import { accountKey, characterKey, track } from "../analytics.js";

const JWT_SECRET = process.env.JWT_SECRET || "lumerus-dev-secret";

export interface TokenPayload {
  userId: string;
  email: string;
  /** Issued at, in seconds. Set by the signer. */
  iat?: number;
}

/** Shortest new password a reset accepts. */
export const MIN_RESET_PASSWORD = 8;

/**
 * A login token that is still good: signed by us, for an account that still exists, and issued
 * after the account's password last changed (a reset signs out every older session).
 */
export async function liveSession(token: string | undefined): Promise<TokenPayload | null> {
  const payload = token ? verifyToken(token) : null;
  if (!payload) return null;
  const user = await prisma.user.findUnique({ where: { id: payload.userId }, select: { passwordChangedAt: true } });
  if (!user) return null;
  if (user.passwordChangedAt && (payload.iat ?? 0) * 1000 < user.passwordChangedAt.getTime()) return null;
  return payload;
}

/** A guest has no password to log back in with, so their token lasts a year instead of a week. */
export function signToken(payload: TokenPayload, guest = false): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: guest ? "365d" : "7d" });
}

/** Guests get a placeholder address no mail can reach, so the email column stays unique and filled. */
const GUEST_DOMAIN = "guest.lumerus.invalid";
const isGuestEmail = (email: string) => email.endsWith(`@${GUEST_DOMAIN}`);
/** Shortest password for a new account or a saved guest. */
const MIN_PASSWORD = 8;

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch {
    return null;
  }
}

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const authRouter = Router();

/**
 * The caller's account, or null after a 401 has been sent. A token can outlive its account
 * (the account was removed, or the token was issued against another database), so a valid
 * signature is not enough: the account has to exist.
 */
export async function account(req: Request, res: Response): Promise<TokenPayload | null> {
  const auth = req.headers.authorization;
  const payload = await liveSession(auth?.startsWith("Bearer ") ? auth.slice(7) : undefined);
  if (!payload) {
    res.status(401).json({ error: "Your session has expired. Log in again." });
    return null;
  }
  return payload;
}

authRouter.post("/register", safe(async (req, res) => {
  const email = String(req.body.email || "")
    .trim()
    .toLowerCase();
  const password = String(req.body.password || "");
  if (!email.includes("@") || isGuestEmail(email) || password.length < 4) {
    res.status(400).json({ error: "Invalid email or password (min 4 chars)" });
    return;
  }
  if (req.body.agreed !== true) {
    res.status(400).json({ error: "Confirm you're 13 or older and agree to the Terms and Privacy Policy to create an account." });
    return;
  }
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    res.status(409).json({ error: "Email already registered" });
    return;
  }
  const passwordHash = await bcrypt.hash(password, 10);
  // a bad or stale invite code never blocks signing up: the account is made without it
  const invitedById = await inviterFor(req.body.invite);
  const user = await prisma.user.create({ data: { email, passwordHash, termsAcceptedAt: new Date(), invitedById } });
  track("signup", accountKey(user.id));
  const token = signToken({ userId: user.id, email: user.email });
  res.json({ token, user: { id: user.id, email: user.email } });
}));

/**
 * "Play now": an account with no email or password, so a new player is in the game in one
 * click. It is a real account (characters, gems, invites all work) until the player saves it
 * with an email and password. Still needs the age and terms box, like any sign-up.
 */
authRouter.post("/guest", safe(async (req, res) => {
  if (req.body.agreed !== true) {
    res.status(400).json({ error: "Confirm you're 13 or older and agree to the Terms and Privacy Policy to play." });
    return;
  }
  if (tooMany(`guest-ip:${req.ip}`, 6)) {
    res.status(429).json({ error: "Too many new guests from here. Try again in an hour, or create an account." });
    return;
  }
  const secret = randomBytes(24).toString("hex");
  const email = `${randomBytes(9).toString("hex")}@${GUEST_DOMAIN}`;
  // a random password nobody is told: logging in by password is refused for guests anyway
  const passwordHash = await bcrypt.hash(secret, 10);
  const invitedById = await inviterFor(req.body.invite);
  const user = await prisma.user.create({ data: { email, passwordHash, guest: true, termsAcceptedAt: new Date(), invitedById } });
  track("guest", accountKey(user.id));
  const token = signToken({ userId: user.id, email: user.email }, true);
  res.json({ token, user: { id: user.id, email: null, guest: true } });
}));

/** Turn a guest into a full account: give it an email and password. Everything on it stays. */
authRouter.post("/save", safe(async (req, res) => {
  const payload = await account(req, res);
  if (!payload) return;
  const email = String(req.body.email || "")
    .trim()
    .toLowerCase();
  const password = String(req.body.password || "");
  if (!email.includes("@") || email.length > 254 || isGuestEmail(email)) {
    res.status(400).json({ error: "Enter a real email address." });
    return;
  }
  if (password.length < MIN_PASSWORD) {
    res.status(400).json({ error: `Choose a password of at least ${MIN_PASSWORD} characters.` });
    return;
  }
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) {
    res.status(409).json({ error: "That email already has an account. Use another one." });
    return;
  }
  const passwordHash = await bcrypt.hash(password, 10);
  // only a guest can be saved, and only once: a second request finds guest already false
  const done = await prisma.user.updateMany({
    where: { id: payload.userId, guest: true },
    // the year-long guest token stops working; the new one below is issued a moment after
    data: { email, passwordHash, guest: false, passwordChangedAt: new Date(Date.now() - 1000) },
  });
  if (done.count !== 1) {
    res.status(400).json({ error: "This account is already saved." });
    return;
  }
  track("saved", accountKey(payload.userId));
  const token = signToken({ userId: payload.userId, email });
  res.json({ token, user: { id: payload.userId, email, guest: false } });
}));

authRouter.post("/login", safe(async (req, res) => {
  const email = String(req.body.email || "")
    .trim()
    .toLowerCase();
  const password = String(req.body.password || "");
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.guest || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }
  const token = signToken({ userId: user.id, email: user.email });
  res.json({ token, user: { id: user.id, email: user.email } });
}));

authRouter.get("/me", safe(async (req, res) => {
  const payload = await account(req, res);
  if (!payload) return;
  const characters = await prisma.character.findMany({
    where: { userId: payload.userId },
    orderBy: { createdAt: "asc" },
  });
  const me = await prisma.user.findUnique({ where: { id: payload.userId }, select: { email: true, guest: true } });
  res.json({
    user: { id: payload.userId, email: me?.guest ? null : me?.email ?? payload.email, guest: !!me?.guest },
    characters: characters.map((c) => ({
      id: c.id,
      name: c.name,
      classId: c.classId,
      level: c.level,
      appearance: parseJson(c.appearance, {}),
      mapId: c.mapId,
    })),
  });
}));

authRouter.post("/characters", safe(async (req, res) => {
  const payload = await account(req, res);
  if (!payload) return;

  const name = String(req.body.name || "").trim();
  const classId = String(req.body.classId || "") as ClassId;
  const appearance = (req.body.appearance || {}) as Appearance;

  if (!/^[A-Za-z][A-Za-z0-9_]{2,11}$/.test(name)) {
    res.status(400).json({ error: "Name must be 3–12 letters/numbers" });
    return;
  }
  if (!(classId in CLASSES)) {
    res.status(400).json({ error: "Invalid class" });
    return;
  }

  const count = await prisma.character.count({ where: { userId: payload.userId } });
  if (count >= MAX_CHARS_PER_ACCOUNT) {
    res.status(400).json({ error: `Max ${MAX_CHARS_PER_ACCOUNT} characters` });
    return;
  }

  const taken = await prisma.character.findUnique({ where: { name } });
  if (taken) {
    res.status(409).json({ error: "Name taken" });
    return;
  }

  const inventory: InventorySlot[] = starterLoadout(classId);
  const equipment: Equipment = {};
  const weapon = inventory.find((i) =>
    ITEMS[i.itemId]?.slot === "weapon"
  );
  const vest = inventory.find((i) => i.itemId === "cloth_vest");
  if (weapon) equipment.weapon = weapon.itemId;
  if (vest) equipment.chest = vest.itemId;
  // what's worn is no longer in the bag
  for (const worn of [weapon, vest]) {
    const i = worn ? inventory.indexOf(worn) : -1;
    if (i >= 0) inventory.splice(i, 1);
  }

  const character = await prisma.character.create({
    data: {
      userId: payload.userId,
      name,
      classId,
      appearance: JSON.stringify({
        skin: appearance.skin ?? 0,
        hair: appearance.hair ?? 0,
        hairColor: appearance.hairColor ?? 0,
        eyes: appearance.eyes ?? 0,
        outfit: appearance.outfit ?? 0,
      }),
      inventory: JSON.stringify(inventory),
      equipment: JSON.stringify(equipment),
      housing: "[]",
      shards: 50,
    },
  });
  track("character", characterKey(character.id));

  res.json({
    character: {
      id: character.id,
      name: character.name,
      classId: character.classId,
      level: character.level,
      appearance: parseJson(character.appearance, {}),
    },
  });
}));

authRouter.get("/characters/:id", safe(async (req, res) => {
  const payload = await account(req, res);
  if (!payload) return;
  const character = await prisma.character.findFirst({
    where: { id: String(req.params.id), userId: payload.userId },
  });
  if (!character) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json({
    character: {
      id: character.id,
      name: character.name,
      classId: character.classId,
      level: character.level,
      xp: character.xp,
      shards: character.shards,
      mapId: character.mapId,
      appearance: parseJson(character.appearance, {}),
      inventory: parseJson(character.inventory, []),
      equipment: parseJson(character.equipment, {}),
      housing: parseJson(character.housing, []),
      pos: { x: character.posX, y: character.posY, z: character.posZ },
    },
  });
}));
