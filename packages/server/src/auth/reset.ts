import { createHash, randomBytes } from "node:crypto";
import { Router, type Request } from "express";
import bcrypt from "bcryptjs";
import { prisma } from "../db.js";
import { safe } from "../safe.js";
import { sendMail } from "../mail/send.js";
import { MIN_RESET_PASSWORD, signToken } from "./routes.js";

/*
 * Forgotten passwords. A player asks for a link by email; the link carries a random secret
 * that works once, for 30 minutes. Only the secret's hash is stored. The answer to "send me a
 * link" is the same whether or not the address has an account, so it cannot be used to find
 * out who plays. Setting a new password signs out every other session on the account.
 */
const LINK_TTL_MS = 30 * 60_000;
const hash = (secret: string) => createHash("sha256").update(secret).digest("hex");

/** A few requests per address and per network an hour, so the form cannot be used to flood an inbox. */
const asked = new Map<string, number[]>();
function tooMany(key: string, max: number) {
  const now = Date.now();
  const recent = (asked.get(key) ?? []).filter((t) => now - t < 3600_000);
  if (recent.length >= max) return true;
  recent.push(now);
  asked.set(key, recent);
  return false;
}
setInterval(() => {
  const now = Date.now();
  for (const [key, times] of asked) if (times.every((t) => now - t >= 3600_000)) asked.delete(key);
}, 600_000).unref();

const isLocal = (url: string) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(url);

/**
 * Where the link in the email points. Only ever PUBLIC_URL: an address taken from the request
 * could be forged to send a real player's secret to someone else's site. On a developer's own
 * machine, with PUBLIC_URL unset, the page the request came from is used if it is local.
 */
function siteUrl(req: Request): string | null {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/+$/, "");
  const from = req.get("origin") ?? "";
  return isLocal(from) ? from : null;
}

const SENT = "If that email has a Lumerus account, a reset link is on its way. It works for 30 minutes. Check your spam folder if it does not arrive.";

export const resetRouter = Router();

resetRouter.post(
  "/forgot",
  safe(async (req, res) => {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();
    if (!email.includes("@") || email.length > 254) return res.status(400).json({ error: "Enter the email you signed up with." });
    if (tooMany(`ip:${req.ip}`, 10) || tooMany(`email:${email}`, 3)) {
      return res.status(429).json({ error: "Too many reset requests. Try again in an hour." });
    }
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true } });
    if (user) {
      const site = siteUrl(req);
      if (!site) {
        console.warn("[mail] PUBLIC_URL is not set: a password reset email was not sent");
        return res.json({ message: SENT });
      }
      const secret = randomBytes(32).toString("base64url");
      // a new link replaces any older one still waiting
      await prisma.$transaction([
        prisma.passwordReset.deleteMany({ where: { userId: user.id, usedAt: null } }),
        prisma.passwordReset.create({ data: { userId: user.id, tokenHash: hash(secret), expiresAt: new Date(Date.now() + LINK_TTL_MS) } }),
      ]);
      // after the #, so the secret never reaches a server log or another site's Referer header
      const link = `${site}/#reset=${secret}`;
      const sending = sendMail(
        {
          to: user.email,
          subject: "Reset your Lumerus password",
          text: `Someone asked to reset the password for your Lumerus account.\n\nChoose a new password here (the link works once, for 30 minutes):\n${link}\n\nIf it wasn't you, ignore this email. Your password stays as it is.`,
          html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;color:#24183a">
<h2 style="color:#5a2ad0">Reset your Lumerus password</h2>
<p>Someone asked to reset the password for your Lumerus account.</p>
<p><a href="${link}" style="display:inline-block;padding:12px 22px;border-radius:12px;background:#ffd23f;color:#4a2a05;font-weight:800;text-decoration:none">Choose a new password</a></p>
<p style="font-size:13px;color:#666">The link works once, for 30 minutes. If the button does not work, paste this into your browser:<br>${link}</p>
<p style="font-size:13px;color:#666">If it wasn't you, ignore this email. Your password stays as it is.</p>
</div>`,
        },
        isLocal(site)
      );
      // answer at once either way: waiting on the mail server would tell a stranger the address is real
      sending.catch((err) => console.error("[mail] password reset email failed", err));
    }
    res.json({ message: SENT });
  })
);

resetRouter.post(
  "/reset",
  safe(async (req, res) => {
    const secret = String(req.body.token || "");
    const password = String(req.body.password || "");
    if (password.length < MIN_RESET_PASSWORD) return res.status(400).json({ error: `Use at least ${MIN_RESET_PASSWORD} characters.` });
    if (tooMany(`reset-ip:${req.ip}`, 20)) return res.status(429).json({ error: "Too many attempts. Try again in an hour." });
    const entry = secret ? await prisma.passwordReset.findUnique({ where: { tokenHash: hash(secret) }, include: { user: true } }) : null;
    if (!entry || entry.usedAt || entry.expiresAt.getTime() < Date.now()) {
      return res.status(400).json({ error: "This reset link has expired or was already used. Ask for a new one.", expired: true });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    // whole seconds, because login tokens record when they were issued in whole seconds
    const changedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
    const claimed = await prisma.$transaction(async (tx) => {
      const used = await tx.passwordReset.updateMany({ where: { id: entry.id, usedAt: null }, data: { usedAt: new Date() } });
      if (used.count !== 1) return false;
      await tx.user.update({ where: { id: entry.userId }, data: { passwordHash, passwordChangedAt: changedAt } });
      await tx.passwordReset.deleteMany({ where: { userId: entry.userId, usedAt: null } });
      return true;
    });
    if (!claimed) return res.status(400).json({ error: "This reset link was already used. Ask for a new one.", expired: true });
    const token = signToken({ userId: entry.user.id, email: entry.user.email });
    res.json({ token, user: { id: entry.user.id, email: entry.user.email } });
  })
);
