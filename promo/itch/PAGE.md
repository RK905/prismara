# Lumerus on itch.io

Everything for the itch.io page. The game itself stays on play.lumerus.app: the upload is one small page (`index.html`) that shows the live game in a frame. Every update reaches itch.io players the moment it's deployed, and they share one world with everyone else. Visits from itch.io show as **itch** on the stats page.

## Files

| File | Where it goes on itch.io |
|------|--------------------------|
| `lumerus-itch.zip` (just `index.html`, zipped) | Uploads, marked "This file will be played in the browser" |
| `cover-630x500.png` | Cover image |
| `screenshot-1-snowy-town.jpg` … `screenshot-5-raid.jpg` | Screenshots, in this order |

To rebuild the zip after changing `index.html`: `zip -j lumerus-itch.zip promo/itch/index.html`.

## Setting up the page

1. Sign in at itch.io and choose **Upload new project**.
2. Fill in the fields below.
3. **Kind of project:** HTML.
4. **Uploads:** add `lumerus-itch.zip` and tick "This file will be played in the browser".
5. **Embed options:**
   - Viewport dimensions: 1280 × 720.
   - Tick **Mobile friendly**, orientation **Landscape**.
   - Tick **Fullscreen button**.
   - Leave "Automatically start on page load" off, so the page loads fast and the player clicks to play.
6. **Pricing:** No payments ($0). Leave donations off for now.
7. Upload the cover and the screenshots.
8. **Visibility:** Draft first. Open the page, click Run game, press Play now and walk around. Then set it to Public.

## Fields

**Title**
```
Lumerus
```

**Short description or tagline**
```
A free cube-world MMO in your browser. Pick a class, fight with friends, fish, build a house and raid.
```

**Classification:** Games. **Release status:** In development. **Genre:** Role Playing.

**Tags** (itch.io allows up to 10)
```
mmorpg, mmo, multiplayer, voxel, cute, rpg, fantasy, co-op, 3d, christmas
```
Swap `christmas` for `cozy` in January.

**AI generation disclosure:** itch.io asks whether the project uses generative AI. Answer it truthfully for how Lumerus was made; it's your account and your call.

**Description**
```
Lumerus is a small MMO that runs in your browser: free, nothing to download, and no sign-up to start. Press Play now and you're in.

★ Four classes: the Bladewarden, Embermage, Pathfinder and Duskblade, each with five skills to rank up.
★ Party up with other players across the whole world, and share every kill.
★ Two dungeons and a 10-player raid against the Glass Seraph.
★ Daily and weekly bounties, gear to enchant up to +10, and mounts to ride.
★ Fishing, mining and a house of your own to build, block by block.
★ A fair shop: it sells looks, never power.

This December: a snowy Solhaven, the free Christmas quest line "The Stolen Yule", and a New Year's ball drop at midnight Eastern on the 31st.

Controls: WASD or the arrow keys to move, drag to turn the camera, 1–5 for skills, Space to jump. Gamepads and touch screens work too.

Your progress is saved to a guest account in this page. To keep it everywhere, and to play outside itch.io at play.lumerus.app, press "Save your progress" (next to your portrait, or on the character screen) and add an email and password.

Lumerus is early and the world is small. Tell us what you liked, what confused you and what you'd add, in the comments below!
```

## Before it goes public

- [ ] The Christmas line in the description is still true (through December 30th; the ball drop is on the 31st). Take it out in January.
- [ ] "No sign-up to start" and "Save your progress" match the game.
- [ ] Run the game on the draft page once: Play now, make a character, walk, open the bag (I).
- [ ] Check the stats page a day later for visitors from **itch**.

## How the embed behaves

- A browser keeps a framed site's saved data separate from the same site opened directly. A guest made on itch.io is a different guest from one made at play.lumerus.app, until the player saves it with an email. The description says so.
- The install-as-app button is hidden inside itch.io, since a framed page can't be installed.
- Buying gems opens Stripe's checkout in a new tab, so payments work from itch.io too.
- Fullscreen needs itch.io's own Fullscreen button switched on (step 5).
