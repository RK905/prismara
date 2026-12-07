import express from "express";
import cors from "cors";
import { createServer } from "http";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { authRouter } from "./auth/routes.js";
import { designRouter } from "./designs/routes.js";
import { GameRoom } from "./rooms/GameRoom.js";

const PORT = Number(process.env.PORT || 2567);

const app = express();
app.use(cors());
app.use(express.json());
app.get("/health", (_req, res) => res.json({ ok: true, name: "prismara" }));
app.use("/api/auth", authRouter);
app.use("/api/designs", designRouter);

const httpServer = createServer(app);

const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer }),
});

gameServer.define("game", GameRoom).filterBy(["mapId", "housingOwnerId"]);

httpServer.listen(PORT, () => {
  console.log(`Prismara server listening on http://localhost:${PORT}`);
});
