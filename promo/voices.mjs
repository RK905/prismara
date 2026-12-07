// List the account's voices. Run: node --env-file=.env promo/voices.mjs [filter]
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";

const client = new ElevenLabsClient(); // reads ELEVENLABS_API_KEY from the environment
const filter = (process.argv[2] || "").toLowerCase();
const { voices } = await client.voices.search({ pageSize: 100 });
for (const v of voices) {
  if (filter && !v.name.toLowerCase().includes(filter)) continue;
  console.log(`${v.voiceId}  ${v.category}  ${v.name}`);
}
