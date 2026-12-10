import express, { Router } from "express";
import Stripe from "stripe";
import { GEM_NAME, GEM_PACKS } from "@lumerus/shared";
import { prisma } from "../db.js";
import { safe } from "../safe.js";
import { account } from "../auth/routes.js";
import { paymentsReady } from "./store.js";

/*
 * Buying gems. The player is sent to a Stripe-hosted Checkout page, so no card details ever
 * touch this server. Gems are credited only by Stripe's signed webhook, never by the browser
 * coming back, and each Checkout Session can be credited once.
 *
 * Needs three settings on the server (use a restricted key, rk_..., with Checkout Sessions write):
 *   STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, PUBLIC_URL (e.g. https://play.lumerus.app)
 * Webhook endpoint to register in Stripe: PUBLIC_URL/api/shop/webhook, with the events
 * checkout.session.completed and checkout.session.async_payment_succeeded.
 */
const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

export const shopRouter = Router();

shopRouter.post(
  "/checkout",
  express.json(),
  safe(async (req, res) => {
    const me = await account(req, res);
    if (!me) return;
    // a guest's gems would be lost with the browser's storage: save the account first
    const buyer = await prisma.user.findUnique({ where: { id: me.userId }, select: { guest: true } });
    if (buyer?.guest) return res.status(403).json({ error: "Save your account with an email first, so your gems can't be lost." });
    if (!stripe || !paymentsReady()) return res.status(503).json({ error: "Buying gems is not switched on yet." });
    const pack = GEM_PACKS.find((p) => p.id === req.body?.packId);
    if (!pack) return res.status(400).json({ error: "No such gem pack" });
    // EU/UK law: digital content delivered at once ends the 14-day right to cancel only if the buyer asked for it
    if (req.body?.instantDelivery !== true) return res.status(400).json({ error: "Tick the box to have your gems delivered right away, then try again." });
    const base = process.env.PUBLIC_URL || `${req.protocol}://${req.get("host")}`;
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          quantity: 1,
          price_data: { currency: "usd", unit_amount: pack.cents, product_data: { name: `${pack.gems.toLocaleString("en-US")} ${GEM_NAME}`, description: "Lumerus cash shop currency" } },
        },
      ],
      client_reference_id: me.userId,
      metadata: { userId: me.userId, packId: pack.id, instantDelivery: "agreed" },
      custom_text: {
        submit: { message: `Gems are delivered to your Lumerus account at once and are non-refundable once delivered. See ${base}/legal/refunds.html` },
      },
      success_url: `${base}/api/shop/thanks`,
      cancel_url: `${base}/api/shop/cancelled`,
    });
    if (!session.url) return res.status(502).json({ error: "The payment page did not open. Try again." });
    // what gets credited is fixed here, at today's pack, not read back from the browser or metadata
    await prisma.purchase.create({ data: { userId: me.userId, sessionId: session.id, packId: pack.id, gems: pack.gems, cents: pack.cents, deliveryConsentAt: new Date() } });
    res.json({ url: session.url });
  })
);

/** Credit a paid session's gems, once. Safe to call again for the same session. */
async function fulfil(sessionId: string) {
  await prisma.$transaction(async (tx) => {
    const purchase = await tx.purchase.findUnique({ where: { sessionId } });
    if (!purchase) return console.warn(`[shop] paid session ${sessionId} has no purchase row`);
    const claimed = await tx.purchase.updateMany({ where: { sessionId, status: "pending" }, data: { status: "paid", paidAt: new Date() } });
    if (claimed.count !== 1) return; // already credited
    await tx.user.update({ where: { id: purchase.userId }, data: { gems: { increment: purchase.gems } } });
    console.log(`[shop] credited ${purchase.gems} gems for session ${sessionId}`);
  });
}

// Stripe signs the exact bytes it sent, so this route reads the body raw
shopRouter.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  safe(async (req, res) => {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    const signature = req.headers["stripe-signature"];
    if (!stripe || !secret || typeof signature !== "string") return res.status(400).send("Webhook not configured");
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(req.body, signature, secret);
    } catch {
      return res.status(400).send("Bad signature");
    }
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      const session = event.data.object as Stripe.Checkout.Session;
      // a delayed method (bank debit) completes unpaid and is credited by the later event
      if (session.payment_status === "paid") await fulfil(session.id);
    }
    res.json({ received: true });
  })
);

const page = (title: string, body: string) =>
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>` +
  `<body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#1b1436;color:#fff;font:18px system-ui;text-align:center">` +
  `<div style="padding:24px"><h1 style="font-size:28px">${title}</h1><p>${body}</p></div>`;

shopRouter.get("/thanks", (_req, res) => res.send(page("Thank you!", "Your gems are on their way. Close this tab and go back to the game: they show up in the shop within a few seconds.")));
shopRouter.get("/cancelled", (_req, res) => res.send(page("Payment cancelled", "Nothing was charged. Close this tab to go back to the game.")));
