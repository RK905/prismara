# Phase 3 and Phase 4

Design notes for the two phases that are not started. MapleStory 2 is the mechanical reference only. Names, maps, items, and UI stay original.

Prismara today (on `main`): one Colyseus process, rooms matched by `mapId` and `housingOwnerId` (`packages/server/src/index.ts`), cap 64, party of 4, personal housing blueprints, seven quests, one vendor, gear tiers, skills that unlock by level. Combat, loot, and inventory are already decided on the server. The client toon look is custom `ShaderMaterial` on Three.js WebGL (`packages/client/src/game/materials.ts`).

Phase 2 leftovers that Phase 4 assumes, and that this doc does not re-scope: skill rank-ups, two more field maps, a second 4-player dungeon, a party finder, and a mount stub.

## Phase 3 — Creative and social identity

Players should have a reason to stay in town when they are not hunting. The phase is done when a guild can meet in its own house, a player can gather and craft a buff, perform a short tune other people hear, hire one home crafter, and publish a moderated outfit template.

### Life skills

MapleStory 2 split professions into two loops so gathering and crafting fed each other, plus leisure skills that also granted experience.

| Loop | Gather | Craft | What the craft feeds |
|---|---|---|---|
| Ore | Mining | Smithing | Tools that raise ranching yield |
| Hide | Ranching | Handicrafts | Tools that raise mining yield |
| Herb | Foraging | Alchemy | Tools that raise farming yield |
| Crop | Farming | Cooking | Food buffs and tools that raise foraging yield |

Leisure sat beside those loops: fishing, music, interior design (a decoration-score checklist, not freeform building), and pet taming. Gathering had a daily cap. Crafting took about a second per item and cancelled if you took damage or used the action bar. Boosters shared a cooldown.

**Prismara version.** Do not ship all eight professions at once. Ship one loop and one leisure skill.

- **Ore loop first.** Mining nodes on Sunveil (already a field map), smithing at a Solhaven bench. Recipes make gathering tools, housing blocks, and temporary attack or defense food-equivalents. Cooking can wait until the second loop.
- **Fishing as the leisure skill.** A node in Solhaven or the Sunveil pond. Manual cast for shards, materials, and a little XP. No paid auto-fish. That was a meso/meret idle faucet in MapleStory 2 and it fights a browser game's bot problem.
- **Daily node cap** stored on the character, reset at a fixed UTC hour. The server rolls the yield. The client only plays the animation.
- **Interior score later**, as a checklist on the existing housing blueprint (bed, table, light). It levels a profession. It does not add a second building system.

Data: `professionLevels` and `gatherCounts` JSON on `Character`, recipe table in `packages/shared`. Nodes are map objects like mob spawns, not voxels the player mines away, so housing and the field map stay authoritative and small.

### Music

MapleStory 2 did not use standard notation. A blank score was a string. Melody letters were chord names (`CDE` for do-re-mi). Extra tokens set sustain (`S1`), intensity (`V`), playback speed (`P`), and animation (`M`). Scores were items. You could perform them, trade them, and gain experience. Nearby players heard you.

**Prismara version.**

- A score is a string, max length about 256, charset limited to notes, octave digits, and the four control letters above. The server rejects anything else before it is stored or broadcast.
- Performance does not stream audio. The server broadcasts the score id, start time, and position. Each client synthesizes it with the Web Audio API. That keeps the room tick cheap and stays in sync enough for a town square.
- XP is capped per score and per day. Performing in a party or guild house can share the cap, not multiply it.
- One instrument per class flavor is enough (lute, bell, drum). Swapping the sample does not change the grammar.

### Housing assistants

MapleStory 2 assistants were hired for mesos or merets, paid again every 30 days, and crafted from a station you placed. Each assistant had a specialty. Talking to them raised closeness, which opened recipes. Rarity of the result could roll higher than the base recipe. Guild houses had their own hireable services, including a quest giver.

**Prismara version.** One assistant archetype in Phase 3, tied to the ore loop: a smith who works only if the house blueprint contains a station block. Hire cost and a 30-day upkeep are both in shards, so this is an economy sink rather than a premium gate. The craft is a server job with a finish timestamp. Closing the game does not cancel it. Closeness is a counter incremented by a daily talk, not a chat minigame. Output goes to the house chest, which is the owner's inventory, so visitors cannot loot it.

### Guilds

MapleStory 2 let anyone who finished the tutorial create a guild for 2,000 mesos, alone if they wanted. Members donated mesos (daily cap by guild level) and checked in. Both granted contribution and experience. A member had to be in the guild before the daily reset to donate or check in. Guild-wide buffs (quest experience, damage, move speed) lasted seven days, were bought with guild funds, and were locked for 24 hours after joining. Personal buffs lasted an hour and were bought with the player's own money. The guild house scaled from 12×12 to 30×30. Daily guild quests could require a party of at least three guild members and included non-combat tasks (fishing, performing). Leadership was a leader plus a small set of fixed roles.

**Prismara version.**

- Create for a shard cost from the guild window. No minimum size.
- Persist `Guild`, `GuildMember` (role, contribution, joinedAt), and a guild housing blueprint. The guild house is another `GameRoom` with `mapId: "guild_house"` and `housingOwnerId` set to the guild id. The current housing room already works this way for characters. Reuse it. Only the leader and an officer role can place blocks.
- Check-in once per UTC day. Donation in fixed shard steps with a daily cap. Both are rejected until `joinedAt` is before today's reset.
- Two guild buffs at launch: gathering yield and damage. One personal buff: move speed for one hour. Numbers stay small (a few percent). They are purchased, not always-on.
- One daily guild task: fish, perform, or kill, and it counts only with two other guild members in the same room. Weekly can wait.
- Guild chat is a third channel next to global, proximity, and party. The server fans it out by membership, not by who happens to be in the room.

### User-made clothes

MapleStory 2's workshop let players paint a template (outfit, furniture, mount, weapon) in an external image editor, preview it on a model, and list it on a design market for premium currency. Templates could not be edited after publish. Policy required original work, banned real-people photos, trademarks, and sexual or hateful images, and the studio still had a public problem with images that got through review.

**Prismara version.** This is the last Phase 3 feature, because moderation is the product.

- In-game canvas on a fixed UV template (shirt, hat). No arbitrary mesh upload. Resolution cap (512²), file size cap, and a server check of dimensions and type.
- A design is private until a moderator marks it public. There is no auto-approve. Listing costs shards, which are not refunded if the design is rejected.
- Public designs are items with a texture id. The client loads that texture onto the existing outfit slot. They never change stats.
- Players can report a worn design. Reports hide it from new listings until reviewed. Do not store images in SQLite. Use object storage and keep only the key on the design row.
- Staff need a queue. Until a human is available, ship the painter and private save only, and do not open the market.

### Phase 3 build order

1. Guild create, roster, check-in, guild chat.
2. Mining nodes, smithing bench, one recipe chain, daily cap.
3. Fishing and the score language, with nearby playback.
4. Guild house by reusing the housing room.
5. One assistant plus station and upkeep.
6. Outfit painter saved privately. Market only after a review queue exists.

## Phase 4 — Endgame and scale

The phase is done when a 10-player instance can lock for the week, towns can split into channels, more than one game process can run, and the client still renders on machines without WebGPU. Anti-cheat here means tightening the authority that already exists, not a kernel driver.

### Raids and the gear gate

MapleStory 2's ladder was explicit. Four-player hard dungeons had a gear-score door. Chaos raids were 10-player instances past that door (community guides put the early chaos door around 12,500 gear score, after epic dungeon sets and weapon enchants). Gear score was the sum of equipped item scores and went up when you enchanted. Enchanting a piece to +15 multiplied its stats (about ×1.02 at +1, ×1.5 at +10, ×3 at +15). One blacksmith could fail and bank that failure as extra success chance later. Another always succeeded and cost more materials. Epic and above needed extra catalysts, and high enchants consumed duplicate copies of the item. Weekly raid rewards were the real gate after score: lapenshards, which were skill modifiers or extra actives, and set bonuses that mattered more than another point of score. Players were told to stop pouring materials into gear they were about to replace.

**Prismara version.** Keep our own score curve. Do not import those thresholds.

- Gear score is the sum of equipped item scores plus a small bonus per enchant level. Hollow Prism stays the entry dungeon and does not require a score. The Phase 2 second dungeon gets a soft score. The Phase 4 raid, **Glass Cathedral**, requires a published score and exactly 10 players. Solo entry is off.
- One boss, three telegraphs, using the telegraph message the Hollow Prism warden already broadcasts. Add a role check only if the fight needs it: one player marked as anchor (must be a Bladewarden, or anyone with a guard skill equipped). Do not build a full trinity on day one.
- Weekly lockout is a row per character per raid id per ISO week. Clearing it pays a currency that buys **core shards**. A core shard is one equipped modifier: bonus damage on one skill, or a small trigger. Four shards, one set bonus if three match. That is the lapenshard idea without the collection spreadsheet.
- Trash in the raid does not respawn. Wipe resets the instance. The room is disposed when empty.

### Enchanting as the main sink

Shards currently pile up from mobs, quests, and the vendor. Phase 4 gives them somewhere to go.

- Enchant +1 through +10 on a weapon or chest. Success chance falls. Failure does not destroy the item (the Korean client did; the global client stopped). Failure adds charges that the next attempt can spend for +1% each.
- Cost is shards plus dust from dismantling unwanted gear. Dismantle is the second sink: it deletes the item.
- Stop at +10 for the first raid. The +11-and-copies rule is a later season, because it exists to eat duplicate drops, and we will not have duplicate raid weapons on week one.
- The safe, expensive path (always succeeds, costs several times more) can wait until the fail path is tested.

Other sinks that should land in the same patch, because they were designed in Phase 3 and only pay off if the currency is scarce: assistant upkeep, guild donations, and the outfit listing fee.

### Channels

MapleStory 2 maps were separate instances called channels. The minimap listed who was around and let you change channel. Towns were where people actually gathered. Field maps were hunting rooms.

**Prismara version.** `filterBy` already isolates rooms. Add `channel` to that list for `solhaven` and `sunveil` only.

```ts
gameServer.define("game", GameRoom).filterBy(["mapId", "housingOwnerId", "channel"]);
```

Channel is a small integer the client sends, default 1. The server clamps it (1–4 at launch) and ignores it for housing, guild houses, dungeons, and raids, which stay private instances. The minimap panel lists player counts by asking the matchmaker, not by scanning every room from the client. Cap stays 64 until a playtest says otherwise. A channel switch is the same transfer message as a portal.

### More than one process

Colyseus keeps each room on one process. Adding processes adds rooms, not a bigger single room. Players reserve a seat through any process, then connect the WebSocket to the process that owns the room. That requires a shared presence and a shared driver. On current Colyseus docs that is `RedisPresence` and `RedisDriver`, constructed with a Redis URL string (`new RedisDriver("redis://...")`), not `{ url }`. Each process needs its own `publicAddress`. A load balancer is only the matchmaking front door. Room sockets must be reachable on the process that created them. The in-memory driver we use now is correct for one process and must not be used once a second process starts, or matchmaking will create duplicate rooms that cannot see each other.

**Prismara version.** Stay on one process through the raid and channels. Add Redis when a single node is actually full or when deploys need a second box. Do not put gameplay state in Redis. Characters, guilds, lockouts, and housing stay in the database. Redis holds room listings, seat reservations, and pub/sub. Postgres replaces SQLite before the second process, because two processes cannot share a file database.

Order: Postgres, then Redis presence and driver, then a second process on another port, then a proxy that can route the seat-reservation host. Document `publicAddress` in the deploy notes before calling it production.

### Anti-cheat

The useful rule is already in the server: the client sends intent, the server decides the outcome. Phase 4 is a pass over the holes, not a new system.

- Movement: keep the per-tick speed clamp. Reject positions that skip collision. Do not correct by trusting the client's `y` during a jump longer than the jump math allows.
- Skills: cooldown, SP, and EP checks stay server-side. Hit tests use server positions. The client never sends a damage number.
- Inventory, shards, quests, enchants, and raid lockouts change only in response to a server event. Persist them on the same tick as the grant, not on a best-effort timer, for raid rewards and enchant rolls.
- Rate-limit chat, block edits, fishing casts, and performance starts per connection.
- Guild donations and shop purchases use the database row as the balance. Two rooms must not both spend the same shard pool from a stale copy. Reload or update with a conditional write (`WHERE shards >= cost`).
- Reports and logs for repeated rejected moves are enough. Do not build a client-side anti-cheat module.

### WebGPU

Three.js `WebGPURenderer` (import from `three/webgpu`) targets WebGPU and falls back to WebGL 2. Custom `ShaderMaterial`, `RawShaderMaterial`, and `onBeforeCompile` patches do not carry over. They have to be rewritten in TSL, which emits WGSL or GLSL from one graph. Our toon and outline materials are `ShaderMaterial`. That is the whole port.

**Prismara version.** Do this last, and only after the raid is fun on the current renderer.

- Keep `WebGLRenderer` as the default until the toon and outline materials exist in TSL and match the current look in a side-by-side shot.
- Then switch the game canvas to `WebGPURenderer`, call `await renderer.init()` before the first frame, and leave `forceWebGL` as a settings toggle for bad GPUs.
- Do not rewrite gameplay, voxels, or networking in that change. Particles can move to compute shaders later. They are not a Phase 4 requirement.
- The character preview canvas uses the same material helpers, so it has to follow the same renderer or it will drift.

### Phase 4 build order

1. Dust, dismantle, and +1 to +10 enchant. This is the sink, and it can ship before the raid.
2. Gear score on the character panel and as a join check.
3. Glass Cathedral: 10-player room, three telegraphs, weekly lockout, core-shard reward.
4. Channels on Solhaven and Sunveil.
5. Postgres, then Redis, then a second process. Only when one process is the bottleneck.
6. Authority pass on enchant, lockout, and cross-room shard spends.
7. TSL toon port and `WebGPURenderer`, with WebGL 2 fallback.

## What we are leaving out on purpose

- Paid idle fishing or idle crafting.
- Unmoderated public image uploads.
- Enchantment that deletes gear on failure.
- A damage meter as a ranked ladder. A personal recap inside the raid is enough.
- PvP, open-world housing plots, and music trading. Guilds and private scores cover the social need first.
- Sharding a single room across processes. Colyseus does not do that. Big towns split by channel instead.

## Sources

MapleStory 2 mechanics, used as reference and not copied:

- [Guilds](https://maplestory2.fandom.com/wiki/Guilds) — creation cost, donations, contribution, buffs, guild house sizes, hired services, daily quests.
- [Building / housing](https://maplestory2.fandom.com/wiki/Building) — personal pocket house, assistants, rent, guild house.
- [House design guide](https://progametalk.com/maplestory-2/house-design/) — decoration score, assistant salary and closeness.
- [Music score guide](https://web.archive.org/web/20200521123054/maplestory2.nexon.net/en/news/article/32329/guide-music-score-creation) — chord grammar, sustain, intensity, speed, motion.
- [Life skills](https://maplestory2.fandom.com/wiki/Life_Skills) — the two gathering and crafting cycles, leisure skills, booster rules.
- [User-generated content](https://maplestory2.fandom.com/wiki/User-Generated_Content) — templates, market, originality and safety rules.
- [Enchanting](https://maplestory2.fandom.com/wiki/Enchanting) — +1 to +15 multipliers, Ophelia fail charges, Peachy guaranteed path, catalysts.
- [Gearing ladder](https://progametalk.com/maplestory-2/gearing-guide/) and the [r/MapleStory2 new-player writeup](https://www.reddit.com/r/MapleStory2/comments/bwshv4/maplestory_101_things_new_people_need_to_know/) — hard-dungeon score gates, 10-player chaos raids, lapenshards and set bonuses.

Engine and netcode:

- [Colyseus scalability](https://docs.colyseus.io/scalability) — one room per process, Redis presence and driver, public address, load balancer as the matchmaking door only.
- [Colyseus driver](https://docs.colyseus.io/server/driver) — `RedisDriver` URL form. The `{ url }` object is ignored on 0.15.
- [Colyseus matchmaking](https://docs.colyseus.io/matchmaker) — `filterBy` is how channels isolate rooms.
- [Three.js WebGPURenderer manual](https://threejs.org/manual/pages/webgpurenderer) — WebGPU with WebGL 2 fallback, async `init()`, and the `ShaderMaterial` to TSL break.
