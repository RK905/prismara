# Lumerus Christmas 2026: marketing plan

## Goal

Bring new players to **play.lumerus.app** in December, and turn some of them into first-time gem buyers.

## Core message

> Christmas has come to Lumerus. A free MMO in your browser, no download.

## Three pillars

| # | Pillar | Who it is for |
|---|--------|---------------|
| 1 | **The Christmas town and the free quest line "The Stolen Yule".** Beat Jolly Slimes, Gingerbrutes and The Coalheart to earn the Yulekeeper set. | New and returning players |
| 2 | **Cash shop cosmetics:** Santa Suit, Reindeer mount, Personal Snowfall. The bundle saves 400 gems. In the shop through December 30th, kept for good. | Players already in the game |
| 3 | **The New Year's ball drop** at midnight Eastern on Midnight Plaza. | Everyone: a reason to come back |

## Calendar

| When | What |
|------|------|
| As soon as the quest line is live | Trailer and Short 1 |
| Around December 14th | Short 2 |
| December 20th to 24th | Re-post Short 1 with "last week" framing |
| December 26th, when the Herald appears | Short 3 |
| December 28th to 30th | "Last chance" cosmetics reminder |
| December 31st | Short 3 again, with the drop time |

## Copy rules

- **Only claim what is live.** The quest line must be merged *and deployed*, and payments switched on, before the videos that mention them are posted.
- **Cosmetics are cosmetic only.** No stat claims.
- **No prices in the videos.** The prices are placeholders.

## Measure

- New accounts per day
- Gem purchases in Stripe
- Views and click-through per video on YouTube

---

## Posting checklist

Before each post:

- [ ] Everything the video shows is live on play.lumerus.app today. Open the game and check: Nan Holly by the tree and the Yule mobs in Sunveil (trailer, Short 1); the three cosmetics for sale in the cash shop with payments on (trailer, Short 2); the Midnight Herald in Solhaven (Short 3).
- [ ] Payments are switched on in production before posting anything that shows the cosmetics (trailer, Short 2, the "last chance" reminder).
- [ ] Title, description and tags pasted from this file. The description carries https://play.lumerus.app, and no prices.
- [ ] The trailer gets `lumerus-xmas-trailer-thumb.jpg` as its custom thumbnail. Each Short gets a frame chosen in YouTube's own picker.
- [ ] Shorts are uploaded as vertical videos under 60 seconds, so YouTube files them as Shorts.
- [ ] Watch the published video once on a phone: the captions, the end card and the QR code are all clear of YouTube's own buttons.
- [ ] Re-posts follow the calendar's framing: "last week" on December 20th to 24th, the drop time on December 31st.
- [ ] Note the post date per video, to read against new accounts per day and gem purchases.

---

## The videos

Rendered by `python3 promo/build.py` into `promo/out` (git-ignored). Each one ends on a card with **play.lumerus.app** and the QR code, held for at least 3 seconds.

### 1. Trailer: `lumerus-xmas-trailer.mp4` (1920×1080, 45 s)

Snowy Solhaven and the tree; Nan Holly and the Christmas mobs; the Yulekeeper gear you earn; the Santa Suit, Reindeer and Personal Snowfall ("Cosmetic only. In the shop through December 30th."); a ball-drop teaser. Thumbnail: `lumerus-xmas-trailer-thumb.jpg` (1280×720).

**Title**
Christmas in Lumerus: a free MMO in your browser (Winter Event Trailer)

**Description**
```
Christmas has come to Lumerus, a free MMO you play right in your browser. No download.

Solhaven is covered in snow, there's a tree in the square, and Nan Holly needs a hand: somebody stole the Yule. Beat the Jolly Slimes, the Gingerbrutes and The Coalheart in the free quest line "The Stolen Yule", and earn the Yulekeeper set and a candy-cane weapon for your class.

Want to dress up? The Santa Suit, a Reindeer mount and your own Personal Snowfall are in the shop through December 30th, and they're yours to keep. They're cosmetic only.

Then ring in the new year together: the crystal ball drops at midnight Eastern on Midnight Plaza.

Play free: https://play.lumerus.app
```

**Tags**
lumerus, browser mmo, free mmo, mmorpg, browser game, no download, christmas event, christmas game, winter event, voxel game, cute mmo, online game, free to play, new year

### 2. Short 1: `lumerus-xmas-short1.mp4` (1080×1920, 24 s), "Free Christmas event"

The quest line and the gear you earn: Nan Holly, Jolly Slimes, Gingerbrutes, The Coalheart, the Yulekeeper set.

**Title**
Free Christmas event in a browser MMO 🎄 #Shorts

**Description**
```
Somebody stole the Yule! Beat Jolly Slimes, Gingerbrutes and The Coalheart, and earn the Yulekeeper set in Lumerus's free Christmas quest line. Free, in your browser, no download.

Play: https://play.lumerus.app
```

**Tags**
lumerus, browser mmo, free mmo, christmas event, mmorpg, browser game, free to play, shorts

For the December 20th to 24th re-post, use the title "Last week of the free Christmas event 🎄 #Shorts", and start the description with "Last week to earn the Yulekeeper set!"

### 3. Short 2: `lumerus-xmas-short2.mp4` (1080×1920, 20 s), cosmetics

The Santa Suit, Reindeer mount and Personal Snowfall. "Cosmetic only. Yours to keep." The end card says "Through December 30th".

**Title**
Santa Suit, Reindeer and your own snowfall ❄️ #Shorts

**Description**
```
Get festive in Lumerus: the Santa Suit, a Reindeer to ride, and a Personal Snowfall that follows you everywhere. In the shop through December 30th, and yours to keep. Cosmetic only.

Play free in your browser: https://play.lumerus.app
```

**Tags**
lumerus, browser mmo, christmas outfit, santa suit, reindeer mount, cosmetics, mmorpg, browser game, shorts

For the "last chance" reminder on December 28th to 30th, re-post with the title "Last chance: Christmas cosmetics leave the shop December 30th #Shorts".

### 4. Short 3: `lumerus-xmas-short3.mp4` (1080×1920, 23 s), "Ring in 2027 together"

Midnight Plaza, a 5-4-3-2-1 countdown, the crystal ball landing, fireworks, "Midnight Eastern".

**Title**
Ring in 2027 together: the New Year's ball drop in Lumerus #Shorts

**Description**
```
On New Year's Eve, talk to the Midnight Herald in Solhaven and head to Midnight Plaza. The crystal ball drops at midnight Eastern (12:00am ET, January 1st). See you there!

Play free in your browser: https://play.lumerus.app
```

**Tags**
lumerus, new years eve, ball drop, new year 2027, browser mmo, free mmo, fireworks, browser game, shorts

For the December 31st re-post, put the time in the title: "Ball drop tonight at midnight Eastern 🎆 #Shorts".

---

## How the footage was made

All footage was recorded from a local build off the game canvas, with no HUD, no login screen and no shop or payment pages. The local test characters were dressed in the Yulekeeper set on a copy of the dev database. The ball drop was filmed on a rehearsal clock.

To film again:

1. Copy the dev database to `packages/server/prisma/dev.db` in the checkout.
2. Start `promo-server` (or `promo-server-newyear` for the drop) and `promo-client` from `.claude/launch.json`. These run on ports 2577 and 5183, beside the normal dev servers.
3. Run `node promo/receiver.mjs`.
4. Record the canvas with `MediaRecorder` and POST each clip to the receiver.

`python3 promo/build.py` stops with an error if a shot asks for more footage than its clip holds.
