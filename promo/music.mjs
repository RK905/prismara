// The trailer's music bed. Run: node --env-file=.env promo/music.mjs <name> <seconds> "<prompt>"
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { createWriteStream, mkdirSync } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const here = new URL(".", import.meta.url).pathname;
const [name, seconds, prompt] = process.argv.slice(2);
mkdirSync(here + "audio", { recursive: true });
const client = new ElevenLabsClient();
const audio = await client.music.compose({ prompt, musicLengthMs: Number(seconds) * 1000, modelId: "music_v2_5" });
const body = typeof audio.pipe === "function" ? audio : Readable.fromWeb(audio);
await pipeline(body, createWriteStream(`${here}audio/${name}.mp3`));
console.log("made", name);
