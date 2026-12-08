import { randomBytes } from "node:crypto";
import express, { Router, type Request, type Response } from "express";
import {
  DESIGN_MAX_BYTES,
  DESIGN_SAVE_COOLDOWN_MS,
  DESIGN_SLOTS_PER_CHARACTER,
  DESIGN_TEMPLATES,
  designNameBlocker,
  type DesignInfo,
  type DesignSlot,
} from "@lumerus/shared";
import { liveSession } from "../auth/routes.js";
import { prisma } from "../db.js";
import { safe } from "../safe.js";
import { deleteObject, getObject, putObject } from "../storage.js";
import { pngBlocker } from "./png.js";

/**
 * Private outfit designs. Every route is scoped to a character the caller owns, and the image
 * route serves a design only to its owner. There is no public listing and no way to mark a
 * design public: that waits for a moderation queue.
 */
export const designRouter = Router();

const lastSave = new Map<string, number>();

/** The caller's character, or null after an error response has been sent. */
async function ownCharacter(req: Request, res: Response, characterId: unknown) {
  const auth = req.headers.authorization;
  const payload = await liveSession(auth?.startsWith("Bearer ") ? auth.slice(7) : undefined);
  if (!payload) {
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }
  const character = typeof characterId === "string" ? await prisma.character.findFirst({ where: { id: characterId, userId: payload.userId } }) : null;
  if (!character) {
    res.status(404).json({ error: "Character not found" });
    return null;
  }
  return { character, userId: payload.userId };
}

const info = (d: { id: string; slot: string; name: string; bytes: number; updatedAt: Date }): DesignInfo => ({
  id: d.id,
  slot: d.slot as DesignSlot,
  name: d.name,
  status: "private",
  bytes: d.bytes,
  updatedAt: d.updatedAt.getTime(),
});

designRouter.get("/", safe(async (req, res) => {
  const own = await ownCharacter(req, res, req.query.characterId);
  if (!own) return;
  const designs = await prisma.design.findMany({ where: { characterId: own.character.id }, orderBy: { createdAt: "asc" } });
  res.json({ designs: designs.map(info) });
}));

/** Create a design, or replace one when `id` is given. The body is the PNG itself. */
designRouter.put("/", express.raw({ type: "image/png", limit: DESIGN_MAX_BYTES }), safe(async (req, res) => {
  const own = await ownCharacter(req, res, req.query.characterId);
  if (!own) return;
  const now = Date.now();
  if (now - (lastSave.get(own.userId) ?? 0) < DESIGN_SAVE_COOLDOWN_MS) {
    res.status(429).json({ error: "Saving too fast. Wait a moment." });
    return;
  }
  const slot = String(req.query.slot ?? "shirt") as DesignSlot;
  const template = Object.hasOwn(DESIGN_TEMPLATES, slot) ? DESIGN_TEMPLATES[slot] : null;
  if (!template) {
    res.status(400).json({ error: "Unknown design type" });
    return;
  }
  const name = String(req.query.name ?? "").trim();
  const blocker = designNameBlocker(name) ?? (Buffer.isBuffer(req.body) ? pngBlocker(req.body, template) : "Send the design as a PNG image");
  if (blocker) {
    res.status(400).json({ error: blocker });
    return;
  }
  const data = req.body as Buffer;
  const id = typeof req.query.id === "string" && req.query.id ? req.query.id : null;
  const existing = id ? await prisma.design.findFirst({ where: { id, characterId: own.character.id } }) : null;
  if (id && !existing) {
    res.status(404).json({ error: "Design not found" });
    return;
  }
  if (!existing && (await prisma.design.count({ where: { characterId: own.character.id } })) >= DESIGN_SLOTS_PER_CHARACTER) {
    res.status(400).json({ error: `You can keep ${DESIGN_SLOTS_PER_CHARACTER} designs. Delete one first.` });
    return;
  }
  lastSave.set(own.userId, now);
  // a fresh key on every save, so a replaced image can never be served from a stale cache
  const key = `designs/${own.character.id.toLowerCase()}/${randomBytes(12).toString("hex")}.png`;
  await putObject(key, data);
  const saved = existing
    ? await prisma.design.update({ where: { id: existing.id }, data: { name, key, bytes: data.length } })
    : await prisma.design.create({ data: { characterId: own.character.id, slot, name, key, bytes: data.length } });
  if (existing) await deleteObject(existing.key).catch(() => undefined);
  res.json({ design: info(saved) });
}));

designRouter.get("/:id/image", safe(async (req, res) => {
  const own = await ownCharacter(req, res, req.query.characterId);
  if (!own) return;
  const design = await prisma.design.findFirst({ where: { id: String(req.params.id), characterId: own.character.id } });
  const data = design ? await getObject(design.key) : null;
  if (!data) {
    res.status(404).json({ error: "Design not found" });
    return;
  }
  res.set({ "Content-Type": "image/png", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" });
  res.send(data);
}));

designRouter.delete("/:id", safe(async (req, res) => {
  const own = await ownCharacter(req, res, req.query.characterId);
  if (!own) return;
  const design = await prisma.design.findFirst({ where: { id: String(req.params.id), characterId: own.character.id } });
  if (!design) {
    res.status(404).json({ error: "Design not found" });
    return;
  }
  await prisma.design.delete({ where: { id: design.id } });
  await deleteObject(design.key).catch(() => undefined);
  res.json({ ok: true });
}));
