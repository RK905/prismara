// Films the game in headless Chrome on the GPU, where it holds a steady 60 fps (a hidden browser tab is throttled to a
// few frames a second, and its footage stutters). Drive it by POSTing JS to http://127.0.0.1:8797/eval; GET /shot
// saves a screenshot next to the state file.
//
//   PLAYWRIGHT=<path to playwright/index.mjs> node promo/capture/drive.mjs <state.json>
//
// state.json holds the game page's localStorage (lumerus_token etc.) for a local test account. Keep it outside the
// repo. Then, in the page: eval the contents of helpers.js, and use __rec(name, secs) to record a clip to the
// receiver (node promo/receiver.mjs), which writes promo/raw/<name>.webm.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const statePath = process.argv[2];
if (!statePath) throw new Error("usage: node promo/capture/drive.mjs <state.json>");
const { chromium } = await import(process.env.PLAYWRIGHT || "playwright");
const state = JSON.parse(readFileSync(statePath, "utf8"));
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-background-timer-throttling", "--disable-renderer-backgrounding"],
});
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
await ctx.addInitScript((s) => {
  if (!localStorage.getItem("lumerus_token")) for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
}, state);
const page = await ctx.newPage();
await page.goto(process.env.GAME_URL || "http://localhost:5183/");
createServer(async (req, res) => {
  try {
    if (req.url === "/shot") {
      await page.screenshot({ path: join(dirname(statePath), "shot.png") });
      return res.end("ok");
    }
    let body = "";
    for await (const c of req) body += c;
    res.end(JSON.stringify((await page.evaluate(`(async()=>{ ${body} })()`)) ?? null));
  } catch (e) {
    res.end("ERR " + String(e).slice(0, 500));
  }
}).listen(8797, "127.0.0.1", () => console.log("driver on 8797"));
