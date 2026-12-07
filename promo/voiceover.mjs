// Voiceover lines from promo/script.json, in the voice named there, one mp3 per line in promo/audio.
// Run: node --env-file=.env promo/voiceover.mjs [lineId ...]   (no ids: every line not made yet)
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { createWriteStream, existsSync, mkdirSync, readFileSync } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const here = new URL(".", import.meta.url).pathname;
const { voiceId, lines } = JSON.parse(readFileSync(here + "script.json", "utf8"));
mkdirSync(here + "audio", { recursive: true });
const client = new ElevenLabsClient(); // reads ELEVENLABS_API_KEY from the environment

const want = process.argv.slice(2);
for (const [id, text] of Object.entries(lines)) {
  const out = `${here}audio/${id}.mp3`;
  if (want.length ? !want.includes(id) : existsSync(out)) continue;
  const audio = await client.textToSpeech.convert(voiceId, {
    text,
    modelId: "eleven_v4",
    outputFormat: "mp3_44100_192",
    voiceSettings: { stability: 0.45, similarityBoost: 0.85 },
  });
  await pipeline(Readable.fromWeb(audio), createWriteStream(out));
  console.log("made", id);
}
