/**
 * Visitor stats: how many people land on the site, press Play now, make a character, level up and
 * come back. Built to need no cookie banner:
 *  - nothing is stored in the browser;
 *  - a visitor is counted by a hash of their address and browser with a salt that changes every
 *    UTC day and lives only in memory, so the same person can't be followed from one day to the
 *    next, and the address itself is never written down;
 *  - account and character steps store a one-way hash of the id, never a name or email;
 *  - rows are deleted after 180 days.
 * Writes never hold up the request or game tick that caused them, and a failed write is dropped.
 */
import { Router } from "express";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "./db.js";
import { safe } from "./safe.js";
import { tooMany } from "./ratelimit.js";
import { worldNow } from "./clock.js";
import { liveSession } from "./auth/routes.js";

const KEEP_DAYS = 180;
const DAY_MS = 86_400_000;

/** UTC day as YYYY-MM-DD. */
export const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

const hash = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 20);
export const accountKey = (userId: string) => hash(`account:${userId}`);
export const characterKey = (characterId: string) => hash(`character:${characterId}`);

let salt = { day: "", value: "" };
function visitorKey(ip: string, agent: string, day: string) {
  if (salt.day !== day) salt = { day, value: randomBytes(16).toString("hex") };
  return hash(`${salt.value}|${ip}|${agent}`);
}

let warned = false;
/** Count `name` once for `key` today. Fire and forget. */
export function track(name: string, key: string, source?: string) {
  const day = dayOf(worldNow());
  prisma.event
    .upsert({ where: { day_name_key: { day, name, key } }, create: { day, name, key, source }, update: {} })
    .catch((e) => {
      if (warned) return;
      warned = true;
      console.warn("Visitor stats: could not save (has the Event table been made? pnpm --filter @lumerus/server db:push)", e instanceof Error ? e.message : e);
    });
}

/** Count `name` for `key` only the first time ever (first entry into the world, a level reached). */
export function trackOnce(name: string, key: string) {
  prisma.event
    .findFirst({ where: { name, key }, select: { id: true } })
    .then((found) => {
      if (!found) track(name, key);
    })
    .catch(() => {});
}

/** Character levels worth a row: the early ones show where new players stop. */
export const LEVEL_STEPS = [2, 3, 5, 10, 15, 20];

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|discord|whatsapp|telegram|headless|lighthouse|curl|wget|python|node-fetch|axios/i;
const PAGE_EVENTS = new Set(["visit", "play_click"]);

/** Where a visit came from: a ?ref= tag if there is one, else the other site's host, else "direct". */
function sourceOf(ref: unknown, tag: unknown, ownHost: string): string {
  const t = typeof tag === "string" ? tag.trim().toLowerCase() : "";
  if (/^[a-z0-9_.-]{1,32}$/.test(t)) return t;
  if (typeof ref === "string" && ref) {
    try {
      const host = new URL(ref).hostname.replace(/^www\./, "");
      if (host && host !== ownHost) return host.slice(0, 64);
    } catch {
      /* not a URL */
    }
  }
  return "direct";
}

export const analyticsRouter = Router();

/** The page reports a visit or a Play now click. Nothing to answer with. */
analyticsRouter.post("/event", (req, res) => {
  res.status(204).end();
  const name = String(req.body?.e || "");
  const agent = String(req.headers["user-agent"] || "");
  if (!PAGE_EVENTS.has(name) || !agent || BOT.test(agent)) return;
  if (tooMany(`stats-ip:${req.ip}`, 120)) return;
  const day = dayOf(worldNow());
  const key = visitorKey(req.ip || "", agent, day);
  track(name, key, name === "visit" ? sourceOf(req.body?.ref, req.body?.tag, req.hostname.replace(/^www\./, "")) : undefined);
});

export interface DayRow {
  day: string;
  visitors: number;
  playClicks: number;
  guests: number;
  signups: number;
  saved: number;
  characters: number;
  entered: number;
  levels: Record<number, number>;
  active: number;
  /** Of the accounts made this day, how many played the next day, and 7 days later. Null until that day has come. */
  backNextDay: number | null;
  backWeekLater: number | null;
}

export interface Report {
  days: DayRow[];
  sources: { source: string; visitors: number }[];
}

export async function report(dayCount: number): Promise<Report> {
  const now = worldNow();
  const first = dayOf(now - (dayCount - 1) * DAY_MS);
  const rows = await prisma.event.findMany({ where: { day: { gte: first } }, select: { day: true, name: true, key: true, source: true } });

  const count = new Map<string, number>();
  const playedBy = new Map<string, Set<string>>();
  const madeOn = new Map<string, string[]>();
  const sources = new Map<string, number>();
  for (const r of rows) {
    const k = `${r.day}|${r.name}`;
    count.set(k, (count.get(k) ?? 0) + 1);
    if (r.name === "played") {
      if (!playedBy.has(r.day)) playedBy.set(r.day, new Set());
      playedBy.get(r.day)!.add(r.key);
    }
    if (r.name === "guest" || r.name === "signup") {
      if (!madeOn.has(r.day)) madeOn.set(r.day, []);
      madeOn.get(r.day)!.push(r.key);
    }
    if (r.name === "visit") sources.set(r.source || "direct", (sources.get(r.source || "direct") ?? 0) + 1);
  }
  const c = (day: string, name: string) => count.get(`${day}|${name}`) ?? 0;
  const today = dayOf(now);
  const later = (day: string, n: number) => dayOf(Date.parse(day) + n * DAY_MS);
  const back = (day: string, n: number) => {
    const then = later(day, n);
    if (then > today) return null;
    const made = madeOn.get(day) ?? [];
    const played = playedBy.get(then);
    return made.filter((k) => played?.has(k)).length;
  };

  const days: DayRow[] = [];
  for (let i = 0; i < dayCount; i++) {
    const day = dayOf(now - i * DAY_MS);
    days.push({
      day,
      visitors: c(day, "visit"),
      playClicks: c(day, "play_click"),
      guests: c(day, "guest"),
      signups: c(day, "signup"),
      saved: c(day, "saved"),
      characters: c(day, "character"),
      entered: c(day, "entered"),
      levels: Object.fromEntries(LEVEL_STEPS.map((l) => [l, c(day, `level_${l}`)])),
      active: c(day, "played"),
      backNextDay: back(day, 1),
      backWeekLater: back(day, 7),
    });
  }
  return {
    days,
    sources: [...sources].map(([source, visitors]) => ({ source, visitors })).sort((a, b) => b.visitors - a.visitors),
  };
}

/** The numbers for the stats page. Only for accounts marked admin. */
analyticsRouter.get("/report", safe(async (req, res) => {
  const token = (req.headers.authorization || "").replace(/^Bearer /, "");
  const session = await liveSession(token);
  const user = session && (await prisma.user.findUnique({ where: { id: session.userId }, select: { admin: true } }));
  if (!user?.admin) return res.status(403).json({ error: "Not allowed." });
  const days = Math.min(90, Math.max(1, Number(req.query.days) || 30));
  res.set("Cache-Control", "no-store").json(await report(days));
}));

function forget() {
  const before = dayOf(worldNow() - KEEP_DAYS * DAY_MS);
  prisma.event.deleteMany({ where: { day: { lt: before } } }).catch(() => {});
}
setTimeout(forget, 60_000).unref();
setInterval(forget, DAY_MS).unref();
