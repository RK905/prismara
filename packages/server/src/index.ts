import express from "express";
import cors from "cors";
import { createServer } from "http";
import { Server, matchMaker } from "@colyseus/core";
import { CHANNEL_COUNT, ROOM_CAPACITY, hasChannels, type ChannelInfo } from "@lumerus/shared";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { authRouter } from "./auth/routes.js";
import { resetRouter } from "./auth/reset.js";
import { designRouter } from "./designs/routes.js";
import { inviteRouter } from "./invites.js";
import { analyticsRouter } from "./analytics.js";
import { GameRoom } from "./rooms/GameRoom.js";
import { worldStats } from "./stats.js";
import { safe } from "./safe.js";
import { shopRouter } from "./shop/routes.js";

const PORT = Number(process.env.PORT || 2567);

const app = express();
// Caddy sits in front on this machine: believe the client address it passes on, and no one else's
app.set("trust proxy", "loopback");
app.use(cors());
// before the JSON parser: the payment webhook has to see its body untouched
app.use("/api/shop", shopRouter);
app.use(express.json());
app.get("/health", (_req, res) => res.json({ ok: true, name: "lumerus" }));
app.use("/api/auth", authRouter);
app.use("/api/auth", resetRouter);
app.use("/api/designs", designRouter);
app.use("/api/invites", inviteRouter);
app.use("/api/visits", analyticsRouter);

const httpServer = createServer(app);

const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer }),
});

gameServer.define("game", GameRoom).filterBy(["mapId", "housingOwnerId", "channel", "raceId"]);

/** Player counts per channel, straight from the matchmaker's room list. */
app.get("/api/channels", safe(async (req, res) => {
  const mapId = String(req.query.mapId || "");
  if (!hasChannels(mapId)) return res.json({ channels: [] });
  const rooms = await matchMaker.query({ name: "game", mapId });
  const channels: ChannelInfo[] = Array.from({ length: CHANNEL_COUNT }, (_, i) => ({ channel: i + 1, players: 0, capacity: ROOM_CAPACITY }));
  for (const room of rooms) {
    const row = channels[Number(room.channel) - 1];
    if (!row) continue;
    row.players += room.clients;
    row.capacity = room.maxClients;
  }
  res.json({ channels });
}));

/** Public world totals for the login screen. */
app.get("/api/stats", safe(async (_req, res) => {
  try {
    res.set("Cache-Control", "public, max-age=10").json(await worldStats());
  } catch {
    res.status(503).json({ error: "Stats unavailable" });
  }
}));

// a route that threw: answer that one request and keep serving everyone else
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Request failed:", err);
  if (!res.headersSent) res.status(500).json({ error: "Something went wrong on our side. Try again." });
});
// the same for anything that slips past a room or a timer: log it, do not drop every player
process.on("unhandledRejection", (reason) => console.error("Unhandled rejection:", reason));

httpServer.listen(PORT, () => {
  console.log(`Lumerus server listening on http://localhost:${PORT}`);
});
