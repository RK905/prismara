// Receives recorded clips from the game page and writes them to promo/raw.
// Run: node promo/receiver.mjs   then POST the bytes to http://localhost:8799/save?name=<clip>
import { createServer } from "node:http";
import { createWriteStream } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const RAW = join(dirname(fileURLToPath(import.meta.url)), "raw");

// the dev client on any local port (5173, or 5183 for the promo-client capture build); nothing else may write here
const LOCAL = /^http:\/\/localhost:\d+$/;

createServer((req, res) => {
  const origin = req.headers.origin;
  if (origin && !LOCAL.test(origin)) return res.writeHead(403).end();
  if (origin) res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Headers", "content-type");
  if (req.method === "OPTIONS") return res.end();
  const url = new URL(req.url, "http://localhost");
  const name = (url.searchParams.get("name") || "").replace(/[^a-z0-9_-]/gi, "");
  if (req.method !== "POST" || url.pathname !== "/save" || !name) return res.writeHead(400).end();
  const out = createWriteStream(join(RAW, `${name}.webm`));
  req.pipe(out);
  out.on("finish", () => {
    console.log("saved", name, out.bytesWritten);
    res.end("ok");
  });
}).listen(8799, "127.0.0.1", () => console.log("receiver on 8799"));
