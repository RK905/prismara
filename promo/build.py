#!/usr/bin/env python3
"""Cut the promo videos from promo/raw clips, promo/audio voice lines and the music bed.

    python3 promo/build.py [trailer|reel1|reel2|reel3|xmas-trailer|xmas-short1|xmas-short2|xmas-short3|community|xmas-trailer-thumb
                            |class-<bladewarden|embermage|pathfinder|duskblade>[-short]
                            |devlog|devlog-what|devlog-how|devlog-why|parties-bounties|parties-short|bounties-short|invites|invites-short ...]
                                                                (no names: every video and thumbnail)

Name the videos you want: with no names every video is cut again, and the ones already posted change.

Each video is a list of shots (clip, start, length, caption) and a list of voice lines with the
second they start at. Output goes to promo/out. Every end card carries the URL and the QR code.
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
RAW, AUDIO, OUT, TMP = (os.path.join(HERE, d) for d in ("raw", "audio", "out", "raw/tmp"))
FONT = "/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf"
FPS = 30
URL = "play.lumerus.app"
CTA = "Like  •  Comment  •  Subscribe"
QR = os.path.join(HERE, "assets", "qr-play-lumerus.png")  # on every end card, so a Short seen on a TV or laptop can be scanned too
# a Short's own buttons and title sit over the right edge and the bottom of the frame, and the characters fill the middle:
# tall captions go near the top, under the small search and menu icons
TALL_CAPTION_Y = 0.09

# (clip, start in the clip, seconds, caption or None, zoom[, focus[, caption height]]): focus is where across the
# shot (0 left .. 1 right) a tall frame is cut from; the middle unless given. See cut() for zoom and caption height.
TRAILER = {
    "size": (1920, 1080),
    "shots": [
        ("town_orbit", 1.0, 2.75, None, 1),
        ("meadow_run", 0.8, 3.65, "Runs in your browser", 1),
        ("boss_b", 1.0, 3.65, "No download. No install.", 1),
        ("town_orbit", 3.6, 4.4, "Solhaven", 1),
        ("meadow_fight", 0.4, 1.7, "Sunveil Meadows", 1),
        ("ember_run", 1.5, 1.7, "Emberfall Ridge", 1),
        ("frost_run", 1.5, 1.75, "Frostmere Reach", 1),
        ("frost_fight", 0.8, 2.5, "Gear up", 1),
        ("ember_fight", 4.2, 2.45, "Enchant to +10", 1),
        ("raid_enter", 1.2, 2.5, "Dungeons", 1),
        ("boss_a", 8.2, 3.3, "10-player raid", 1),
        ("fish", 1.5, 2.2, "Explore", 1),
        ("mine", 0.1, 2.1, "Mine", 1),
        ("mount", 0.4, 2.4, "Ride", 1),
        ("town_orbit", 1.2, 3.35, "Guilds", 1.35),
    ],
    "end": ("meadow_run", 0.3, 7.2),
    "voice": [("t1", 0.8), ("t2", 2.75), ("t3", 10.05), ("t4", 14.45), ("t5", 19.6), ("t6", 24.55), ("t7", 30.35), ("t8", 37.05), ("t9", 40.6)],
    "title_at": (0.5, 2.6),
    "music_from": 0,
}
REEL1 = {
    "size": (1080, 1920),
    "shots": [
        ("town_orbit", 1.0, 3.2, "A full MMO\nin a browser tab", 1),
        ("meadow_run", 1.0, 2.3, "No download", 1),
        ("frost_fight", 0.8, 3.2, "Real-time combat", 1),
        ("boss_a", 0.5, 1.8, "Dungeons", 1),
        ("boss_b", 6.5, 2.4, "10-player raid", 1, 0.45),
    ],
    "end": ("meadow_run", 2.0, 4.2),
    "voice": [("r1", 0.4)],
    "music_from": 19,
}
REEL2 = {
    "size": (1080, 1920),
    "shots": [
        ("raid_enter", 1.2, 2.6, "Ten players", 1),
        ("boss_a", 0.3, 1.8, "One boss", 1),
        ("boss_a", 9.0, 1.6, "Sidestep the lance", 1),
        ("boss_b", 10.0, 1.2, "Get off the circles", 1, 0.45),
        ("boss_a", 2.2, 1.4, "Run for the light", 1),
    ],
    "end": ("raid_enter", 3.0, 5.6),
    "voice": [("r2", 0.3)],
    "music_from": 33,
}
REEL3 = {
    "size": (1080, 1920),
    "shots": [
        ("fish", 1.5, 3.0, "Some days you\ndon't want to fight", 1),
        ("mine", 0.1, 2.1, "Mine", 1),
        ("mount", 0.4, 2.6, "Ride", 1),
        ("town_orbit", 3.6, 3.8, "Hang out in town", 1),
        ("meadow_run", 0.5, 1.8, None, 1),
    ],
    "end": ("town_orbit", 5.0, 4.6),
    "voice": [("r3", 0.3)],
    "music_from": 44,
}
# Christmas 2026. Clips: xmas_* (Solhaven dressed for Christmas), yule_* (The Stolen Yule quest line in
# Sunveil, the Bladewarden in the Yulekeeper set), ny_* (Midnight Plaza on a rehearsal clock: in ny_drop the ball
# lands at 35.0s). No prices anywhere: they are placeholders.
XMAS_TAG = "Free Christmas event"
XMAS_TRAILER = {
    "size": (1920, 1080),
    "shots": [
        ("xmas_aerial", 0.3, 3.2, None, 1),
        ("xmas_tree", 0.5, 3.6, "Free. In your browser. No download.", 1),
        ("xmas_walk", 0.5, 3.4, "Christmas in Solhaven", 1),
        ("yule_nan", 1.2, 3.0, "The Stolen Yule", 1),
        ("yule_slime", 0.1, 1.3, "Jolly Slimes", 1),
        ("yule_tinsel", 1.2, 1.1, None, 1),
        ("yule_ginger", 0.2, 1.6, "Gingerbrutes", 1),
        ("yule_coal", 0.1, 3.0, "The Coalheart", 1),
        ("yule_gear", 2.6, 3.2, "Earn the Yulekeeper set", 1),
        ("xmas_santa", 0.5, 3.4, "Santa Suit", 1),
        ("xmas_reindeer", 0.3, 3.2, "Reindeer mount", 1),
        ("xmas_santa", 3.6, 3.0, "Personal Snowfall", 1),
        ("ny_drop", 28.0, 3.0, "New Year's Eve", 1),
        ("ny_drop", 34.6, 2.4, "Midnight Eastern", 1),
    ],
    "end": ("xmas_aerial", 0.5, 9.6),
    "tagline": XMAS_TAG,
    "voice": [("x1", 0.6), ("x2", 3.4), ("x3", 7.4), ("x4", 13.4), ("x5", 20.2), ("x6", 23.6), ("x7", 33.1), ("x8", 38.8), ("cta", 44.4)],
    "cta": True,
    # cosmetic only, and the date the shop stops selling them, under the cosmetics shots
    "overlays": [("Cosmetic only. In the shop through December 30th.", 23.6, 9.6, 40, 0.90)],
    "title_at": (0.5, 2.9),
    "music": "bed_xmas.mp3",
    "music_gain": 0.3,
    "music_from": 0,
}
XMAS_SHORT1 = {
    "size": (1080, 1920),
    "shots": [
        # cut to the phrases of s1: each mob comes up as it is named
        ("yule_nan", 1.2, 4.6, "Free Christmas\nevent", 1, 0.5),
        ("yule_slime", 0.1, 1.2, "Jolly Slimes", 1, 0.45),
        ("yule_tinsel", 1.2, 1.0, None, 1, 0.45),
        ("yule_ginger", 0.2, 1.6, "Gingerbrutes", 1, 0.55),
        ("yule_coal", 0.9, 1.6, "The Coalheart", 1, 0.45),
        # the whole width, so the caption sits above rayen and the name tag, not on them
        ("yule_gear", 2.6, 3.2, "Earn the\nYulekeeper set", "fit:1.6"),
        ("xmas_aerial", 0.4, 2.4, "Free, in your\nbrowser", 1, 0.6),
    ],
    "end": ("xmas_tree", 0.5, 8.0),
    "tagline": XMAS_TAG,
    "voice": [("s1", 1.6), ("cta", 16.8)],
    "cta": True,
    "music": "bed_xmas.mp3",
    "music_gain": 0.3,
    "music_from": 8,
}
XMAS_SHORT2 = {
    "size": (1080, 1920),
    "shots": [
        # cut to the phrases of s2
        ("xmas_santa", 0.5, 3.4, "Santa Suit", 1),
        # the camera closes in and the name tag rises to where captions go, so this caption sits low, over the snow
        ("xmas_reindeer", 0.3, 2.2, "Reindeer mount", 1, 0.5, 0.70),
        ("xmas_santa", 3.1, 3.8, "Personal Snowfall", 1),
        ("xmas_walk", 0.5, 4.2, "Cosmetic only.\nYours to keep.", 1),
    ],
    "end": ("xmas_reindeer", 1.0, 6.6),
    "tagline": "Through December 30th",
    "voice": [("s2", 0.5), ("cta", 14.9)],
    "cta": True,
    "music": "bed_xmas.mp3",
    "music_gain": 0.3,
    "music_from": 20,
}
# ny_drop from 26.8s: the ball lands at the cut to the second ny_drop shot, 11.6s into the video
XMAS_SHORT3 = {
    "size": (1080, 1920),
    "shots": [
        ("ny_crane", 0.3, 3.4, "Ring in 2027\ntogether", 1),
        # the countdown zoomed in on the ball; from midnight the year lights up over the stage, wider than a tall
        # frame, so the shots after it show the whole width
        ("ny_drop", 26.8, 8.2, None, 1.3),
        ("ny_drop", 35.0, 2.0, None, "fit:1.25"),
        ("ny_fireworks", 2.6, 4.0, "Midnight Eastern", "fit:1.25"),
    ],
    "end": ("ny_crane", 0.5, 8.0),
    "tagline": "New Year's Eve, Midnight Plaza",
    "voice": [("s3a", 0.2), ("s3b", 14.8), ("cta", 20.5)],
    "cta": True,
    "overlays": [
        *[(str(5 - i), 6.6 + i, 0.9, 260, 0.20) for i in range(5)],
        ("HAPPY NEW YEAR!", 11.7, 1.9, 96, 0.16),
    ],
    "music": "bed_xmas.mp3",
    "music_gain": 0.3,
    "music_from": 36,
}
# Community feedback Short: asks players what to add next. Captions land on the phrases of c2 and c3.
COMMUNITY = {
    "size": (1080, 1920),
    "shots": [
        ("xmas_aerial", 0.3, 2.8, "We're building\nLumerus with you", 1, 0.5),
        ("town_orbit", 1.0, 2.8, "We want to\nhear from you", 1),
        ("frost_run", 1.5, 1.8, "What should we\nadd next?", 1),
        ("ember_run", 1.5, 1.0, "A new zone?", 1),
        ("yule_gear", 4.4, 1.1, "A new class?", "fit:1.6"),
        ("yule_coal", 0.6, 1.4, "A tougher boss?", 1, 0.45),
        ("yule_tinsel", 1.0, 1.6, "Something we\nhaven't thought of?", 1, 0.5),
        ("xmas_tree", 0.5, 2.0, "Tell us in\nthe comments", 1),
    ],
    "end": ("xmas_aerial", 2.0, 6.5),
    "tagline": "What should we add next?",
    "voice": [("c1", 0.4), ("c2", 5.8), ("c3", 12.6)],
    "cta": True,
    "music_gain": 0.4,
    "music_from": 10,
}
# Class spotlights: one trailer and one Short per class. Clips: <key>_intro (the character runs up to the camera
# in Emberfall) and <key>_show (one take against the Cinder Drake, every skill used). casts are the seconds in
# <key>_show where skills 1-5 land, from the in-game cast log; each skill's line and name come in on its cast,
# or just after the line before it ends.
CLASSES = {
    "bladewarden": ("bw", "Bladewarden", "Melee Tank / DPS",
                    [("Core Slash", 0.51), ("Prism Cleave", 2.31), ("Shatter Smash", 4.61), ("Aegis Guard", 6.41), ("Ward Dash", 10.81)]),
    "embermage": ("em", "Embermage", "Ranged Magic",
                  [("Ember Bolt", 0.40), ("Solar Nova", 1.99), ("Prism Beam", 4.50), ("Flame Ward", 6.60), ("Ash Blink", 9.21)]),
    "pathfinder": ("pf", "Pathfinder", "Ranged Physical",
                   [("Quick Shot", 0.41), ("Rain Volley", 1.95), ("Piercing Mark", 4.58), ("Snare Trap", 6.62), ("Trail Roll", 9.23)]),
    "duskblade": ("db", "Duskblade", "Melee Rogue",
                  [("Twin Fang", 0.51), ("Dusk Flurry", 2.01), ("Shadow Fang", 5.00), ("Smoke Veil", 7.23), ("Shade Step", 10.62)]),
}
INTRO = (0.1, 5.25)  # the run in, and the skill at the end of it
SHOW = (0.1, 13.8)   # the whole fight, uncut
# how much of the fight's width a Short shows (see fit()): the ranged classes kite, so they show more
TALL_FIT = {"embermage": 1.7, "pathfinder": 1.7}


def class_video(cls, tall):
    """A class spotlight, built when it is asked for: it needs the voice lines' lengths."""
    key, name, role, skills = CLASSES[cls]
    w, h = (1080, 1920) if tall else (1920, 1080)
    shots = [(f"{key}_intro", INTRO[0], INTRO[1], None, 1),
             (f"{key}_show", SHOW[0], SHOW[1], None, f"fit:{TALL_FIT.get(cls, 2.0)}" if tall else 1)]
    first = f"{key}_h" if tall else f"{key}_t"
    voice = [(first, 0.2)]
    size, y = (84, TALL_CAPTION_Y) if tall else (64, 0.80)
    # the class name and role over the run in: at the top of a Short, low on a trailer
    overlays = [(name.upper(), 0.4, INTRO[1] - 0.6, 120 if tall else 110, 0.09 if tall else 0.66),
                (role, 0.8, INTRO[1] - 1.0, 60 if tall else 56, 0.155 if tall else 0.79)]
    free = 0.2 + speech(first) + 0.12
    for i, (skill, cast) in enumerate(skills):
        at = max(INTRO[1] + cast - SHOW[0] - 0.15, free)
        said = speech(f"{key}_k{i + 1}")
        voice.append((f"{key}_k{i + 1}", round(at, 2)))
        overlays.append((skill, round(at, 2), round(said + 0.35, 2), size, y))
        free = at + said + 0.12
    t = INTRO[1] + SHOW[1]
    assert free < t + 0.3, f"{cls}: the skill lines run {free - t:.2f}s past the fight"
    if not tall:
        # what comes after the first fights, for everyone
        shots += [("raid_enter", 1.2, 2.5, "Dungeons", 1), ("boss_a", 8.2, 2.6, "Raids", 1)]
        voice.append(("g1", t + 0.3))
        t += 5.1
    voice += [(f"{key}_e", t + 0.3), ("cta", t + 0.3 + speech(f"{key}_e") + 0.4)]
    return {
        "size": (w, h),
        "shots": shots,
        "end": (f"{key}_show", 0.5, 9.0),
        "tagline": f"{name}  •  {role}",
        "voice": voice,
        "cta": True,
        "overlays": overlays,
        "music_gain": 0.45,
        "music_from": 4 if tall else 0,
    }


def speech(line):
    """Seconds of speech in a voice line: the file less the quiet at its end."""
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                          os.path.join(AUDIO, line + ".mp3")], check=True, capture_output=True, text=True).stdout
    return float(out) - 0.2


# Dev log: Rayen on what Lumerus is, how it is built and why, as one long video and three Shorts. A beat is one
# voice line, the words on screen while it plays (one caption, or a list shown in turn) and the footage under it:
# (clip, start[, zoom]) pieces that share the line's length equally. A beat with no line is a pause for that many
# seconds; "big" words sit in the middle of the frame, as a section title. Nothing in it names other games or tools
# beyond the game's own stack. The older raid and meadow fight clips (boss_a, raid_boss*, raid_trash, meadow_fight)
# and yule_nan repeat frames, so they stay out of it; ny_drop only before 34s, ahead of the "2027" sign.
def B(line, words, *clips, big=False):
    return (line, words, clips, None, big)


def PAUSE(secs, words, *clips):
    return (None, words, clips, secs, True)


ME = "Rayen  •  developer of Lumerus"
DEVLOG = [
    B("dl01", ME, ("town_orbit", 0.5), ("meadow_run", 0.5)),
    B("dl02", "What  •  How  •  Why", ("frost_run", 0.3), ("ember_run", 0.3)),
    PAUSE(2.0, "What I'm building", ("bw_s2", 0.3)),
    B("dl03", "A cozy voxel MMO", ("bw_s1", 0.3), ("frost_fight", 0.3), ("ember_fight", 0.3)),
    B("dl04", ["Bladewarden", "Embermage", "Pathfinder", "Duskblade"],
      ("bw_intro", 0.6), ("em_intro", 0.6), ("pf_intro", 0.6), ("db_intro", 0.6)),
    B("dl05", "Solhaven", ("xmas_aerial", 3.5)),
    B("dl06", ["Sunveil Meadows", "Emberfall Ridge", "Frostmere Reach"], ("meadow_run", 3.6), ("ember_run", 2.9), ("frost_run", 2.9)),
    B("dl22", ["Party finder", "Guilds and guild halls"], ("xmas_walk", 0.5), ("ny_orbit", 0.5)),
    B("dl07", "Dungeons and a 10-player raid", ("raid_enter", 1.0), ("boss_b", 4.0)),
    B("dl23", ["Gear up", "Enchant to +10"], ("yule_gear", 2.6), ("frost_fight", 3.5)),
    B("dl08", ["Fishing", "Mining", "Mounts"], ("fish", 1.5), ("mine", 0.3), ("mount", 0.5)),
    B("dl09", ["Christmas in Solhaven", "A free quest line", "A New Year's countdown"],
      ("xmas_aerial", 0.3), ("yule_ginger", 0.2), ("ny_fireworks", 2.6)),
    PAUSE(2.5, None, ("yule_coal", 0.5)),
    B("dl10", "How it's built", ("boss_b", 1.0), big=True),
    B("dl11", ["TypeScript", "Three.js", "Custom toon shaders"], ("xmas_tree", 0.5), ("yule_tinsel", 1.0), ("pf_show", 5.0)),
    B("dl12", ["A Colyseus server", "The server has the final say", "No cheating your way\nto a better sword"],
      ("ny_drop", 5.0), ("pf_show", 9.0), ("ny_drop", 15.0)),
    B("dl24", "Every map is its own room:\nup to 64 players", ("xmas_walk", 3.6), ("xmas_reindeer", 0.3)),
    B("dl13", "Same rules, same code", ("bw_show", 1.0), ("em_show", 1.0)),
    B("dl14", ["A song is a line of notes", "Your browser plays it"], ("ny_drop", 10.0), ("ny_crane", 0.5), ("ny_orbit", 3.6)),
    B("dl15", ["Keyboard  •  Gamepad  •  Touch", "Laptop or phone"], ("pf_show", 1.0), ("db_show", 1.0)),
    PAUSE(2.5, None, ("ny_crane", 4.0)),
    B("dl16", "Why", ("ny_drop", 25.0), big=True),
    B("dl17", ["One click away", "No launcher. No giant download."], ("bw_show", 6.0), ("em_show", 6.0)),
    B("dl18", ["The shop sells looks, never power", "No paid auto-farming"], ("xmas_santa", 0.5), ("yule_coal", 3.5)),
    B("dl19", ["Built with you", "Updates every few days"], ("db_show", 6.0), ("yule_slime", 0.3)),
    B("dl20", "What should I add next?\nTell me in the comments", ("ny_drop", 28.0)),
]
# Rayen plays the Bladewarden "rayen": the name card is always on that character
ME_TALL = "Rayen\ndeveloper of Lumerus"
FIT = "fit:1.7"  # a fight in a Short: most of the width, so nothing is cut off at the sides
DEVLOG_WHAT = [
    B("sa1", "An MMO in a\nbrowser tab", ("town_orbit", 1.0)),
    B("sa2", "4 classes\nReal-time combat", ("bw_show", 4.4, FIT), ("db_show", 2.0, FIT)),
    B("sa3", "Dungeons and a\n10-player raid", ("raid_enter", 1.2), ("boss_b", 6.0)),
    B("sa4", ["Fishing", "Mining", "Mounts"], ("fish", 1.5), ("mine", 0.3), ("mount", 0.5)),
    B("sa5", "No download.\nJust a link.", ("meadow_run", 0.5)),
    B("sa6", ME_TALL, ("bw_intro", 0.1, FIT), ("bw_s1", 0.3, FIT)),
]
DEVLOG_HOW = [
    B("sb1", "How do you fit an MMO\nin a browser tab?", ("town_orbit", 1.0)),
    B("sb2", "Three.js +\ncustom toon shaders", ("xmas_tree", 0.5), ("meadow_run", 0.5)),
    B("sb3", "The server has\nthe final say", ("ember_fight", 0.5, FIT)),
    B("sb4", "Songs aren't streamed:\nyour browser plays them", ("ny_crane", 0.5), ("xmas_walk", 0.5)),
    B("sa6", ME_TALL, ("bw_intro", 0.1, FIT), ("bw_s2", 0.3, FIT)),
]
DEVLOG_WHY = [
    B("sc1", "Why build an MMO\nwith no download?", ("xmas_aerial", 0.3)),
    B("sc2", "One click away", ("meadow_run", 0.5), ("frost_run", 0.3)),
    B("sc3", "The shop sells looks,\nnever power", ("xmas_santa", 0.5, FIT), ("xmas_reindeer", 0.3, FIT)),
    B("sc4", ["Built with you", "What should I\nadd next?"], ("ny_drop", 20.0), ("yule_tinsel", 1.0)),
    B("sa6", ME_TALL, ("bw_intro", 0.1, FIT), ("bw_s1", 0.3, FIT)),
]


# Parties and bounties (PR #27): one video and a Short for each. Clips p_* and b_* were recorded from the whole page,
# HUD included (a CDP screencast at 60 fps, resampled to 30): rayen and Duskie in a party, Warden Pell's board.
# The box: crops pick out a HUD panel so its words can be read.
BOARD = "box:500:190:1420:800"    # Pell, rayen and the bounty board panel (b_board)
PANEL = "box:1440:295:490:650"    # the bounty board panel alone
INV = "box:500:60:960:540"        # the party panel as rayen invites Duskie (p_invite)
INV_T = "box:690:95:540:400"
FRAMES = "box:0:0:640:360"        # the player frame and the party frames under it
FRAMES_T = "box:0:0:420:236"
GOMENU = "box:0:0:520:292"        # a party frame's menu with "Go to" (p_goto)
GOMENU_T = "box:0:0:480:420"
TRACK = "box:1500:330:420:236"    # the quest tracker's bounty lines (p_hunt)
PB = [
    B("pb01", "New: Parties and Bounties", ("p_boss", 0.6), ("b_board", 5.6, BOARD), ("p_hunt2", 1.2)),
    PAUSE(1.8, "Parties", ("p_portal", 7.0)),
    B("pb03", "Invite anyone by name", ("p_invite", 1.4, INV)),
    B("pb04", "Together through every portal", ("p_portal", 1.2)),
    B("pb05", "Party frames: health, level, map", ("p_goto", 6.0, FRAMES), ("p_fight", 4.0, FRAMES)),
    B("pb06", "Go to: jump to a friend", ("p_goto", 0.5, GOMENU), ("p_goto", 3.1)),
    B("pb07", ["Shared kills", "+10% XP for each extra member"], ("p_fight", 0.6), ("p_hunt", 1.0), ("p_boss2", 8.0)),
    PAUSE(1.8, "Bounties", ("b_board", 0.0)),
    B("pb08", "Warden Pell's Bounty Board", ("b_board", 1.8), ("b_board", 3.4, BOARD)),
    B("pb09", ["Hunt  •  Clear a zone  •  Collect", "Fish  •  Mine", "A weekly bounty and a bonus chest"],
      ("b_board", 2.0, PANEL), ("fish", 1.5), ("mine", 0.3)),
    B("pb10", ["Claim", "First reroll each day is free"], ("b_board", 3.6, PANEL), ("b_board", 5.6, PANEL)),
    B("pb11", ["Bounty Marks", "The Mark Exchange"], ("b_board", 8.6, PANEL), ("b_board", 12.0, BOARD)),
    B("pb12", "Party kills count for everyone", ("p_boss2", 5.0), ("p_hunt", 6.0, TRACK)),
]
PB_PARTY = [
    B("sp1", "New: Parties", ("p_fight", 0.8, FIT)),
    B("pb03", "Invite anyone\nby name", ("p_invite", 1.4, INV_T)),
    B("pb04", "Together through\nevery portal", ("p_portal", 1.2, FIT)),
    B("pb05", "Party frames", ("p_goto", 6.0, FRAMES_T), ("p_fight", 4.0, FRAMES_T)),
    B("pb06", "Go to:\njump to a friend", ("p_goto", 0.5, GOMENU_T), ("p_goto", 3.1, FIT)),
    B("pb07", ["Shared kills", "+10% XP for each\nextra member"], ("p_hunt", 1.0, FIT), ("p_hunt2", 1.2, FIT), ("p_boss2", 8.0, FIT)),
    B("sp9", "Parties are live", ("p_hunt", 6.0, FIT), ("p_goto", 5.5, FIT)),
]
PB_BOUNTY = [
    B("sq1", "New: the\nBounty Board", ("b_board", 0.0, FIT)),
    B("pb08", "3 new bounties\nevery day", ("b_board", 3.3, PANEL)),
    B("pb11", ["Bounty Marks", "The Mark Exchange"], ("b_board", 10.0, PANEL), ("b_board", 4.0, FIT)),
    B("pb12", "Party kills count\nfor everyone", ("p_hunt", 1.0, FIT), ("p_hunt2", 1.2, FIT)),
    B("sq9", "Bounties are live", ("p_portal", 7.0, FIT), ("p_goto", 6.0, FIT)),
]

# Invites (PR #33): one video and a Short. rayen's account has invited Bramble and Kestrel (both counted), Pip and Wren.
# i_lvl is Wren reaching level 10 in Sunveil Meadows; i_pay is rayen in Solhaven hearing about it the same moment.
# The invite link field was set to read play.lumerus.app while filming; the sign-up shot is cropped to the logo and
# the "rayen invited you!" banner, so the dev form under it never shows.
INVBOX = "box:630:70:660:540"     # the Invite tab (i_tab2)
MILES = "box:650:170:620:240"     # the link row and the three milestone cards
SIGNUP = "box:720:80:480:345"     # the logo and the invite banner (i_signup), for the tall frame
LOGO = "box:700:70:520:190"       # the logo alone, then the banner alone, for the wide frame (the caption sits below)
BANNER = "box:752:333:416:90"
RTOAST = "box:440:300:1040:220"   # rayen's toast (i_pay)
WTOAST = "box:520:300:880:220"    # Wren's toast (i_lvl)
INV = [
    B("iv01", "Invite friends to Lumerus", ("i_aura", 3.0), ("i_ride", 0.3)),
    PAUSE(1.6, "Invites", ("i_lynx", 4.0)),
    B("iv02", "The new Invite button", ("i_tab2", 0.4), ("i_tab2", 2.0, INVBOX)),
    B("iv03", "They see who invited them", ("i_signup", 2.2, LOGO), ("i_signup", 3.9, BANNER)),
    B("iv04", ["Your friend reaches level 10", "+100 Prism Gems each", "Kindred Sparks aura"],
      ("i_lvl", 0.2), ("i_aura", 0.6)),
    B("iv05", "Rewards arrive live, on any map", ("i_lvl", 1.9, WTOAST), ("i_pay", 2.1, RTOAST)),
    B("iv06", "Your friends list", ("i_tab2", 4.5, INVBOX)),
    B("iv07", ["3 friends: Kindred Lynx mount", "5 friends: 500 bonus gems"], ("i_ride", 0.3), ("i_lynx", 1.0), ("i_tab2", 7.0, MILES)),
]
INV_SHORT = [
    B("si1", "Invite a friend:\nyou both get rewarded", ("i_aura", 3.0, FIT)),
    B("iv02", "The new\nInvite button", ("i_tab2", 1.6, INVBOX)),
    B("iv03", "They see who\ninvited them", ("i_signup", 2.2, SIGNUP)),
    B("iv04", ["Friend reaches\nlevel 10", "+100 Prism Gems\neach", "Kindred Sparks\naura"],
      ("i_lvl", 0.2, FIT), ("i_aura", 0.6, FIT)),
    B("iv05", "Rewards arrive live,\non any map", ("i_lvl", 1.9, WTOAST), ("i_pay", 2.1, RTOAST)),
    B("iv07", ["3 friends:\nKindred Lynx", "5 friends:\n500 bonus gems"], ("i_ride", 0.3, FIT), ("i_tab2", 7.0, MILES)),
    B("si9", "Invites are live", ("i_lynx", 4.0, FIT), ("i_aura", 5.0, FIT)),
]

# Coral Coast (PR #41): one video and a Short. rayen and Duskie fish off the pier; the derby was filmed on a rehearsal
# clock (promo-server-derby) so one was running. c_derby10 is rayen hooking a 106 kg Moonscale Marlin.
FISHBOX = "box:355:300:1209:680"
FISHBOX_T = "box:560:340:800:480"  # tighter for the Short (its captions sit at the top)   # rayen, the reeling bar and the catch card (c_fish1, c_derby10)
LOGBOX = "box:690:70:540:430"     # the Fish Log (c_log)
RECBOX = "box:690:60:540:600"     # its Records tab, scrolled to the server records (c_records)
DERBYTAB = "box:690:70:540:370"   # the Coral Derby tab: leaderboard and prizes (c_board)
RODS = "box:690:330:540:330"      # the same tab's medal exchange: the rods
DBANNER = "box:560:40:800:450"    # the live derby banner over the pier (c_board)
CHAT = "box:0:860:460:210"        # chat: "rayen landed a 106 kg Moonscale Marlin!" (c_board)
FISH = [
    B("fc01", "New: Coral Coast", ("c_vista", 0.3)),
    B("fc02", "Through the gate from Sunveil", ("c_arrive", 2.3), ("c_vista", 4.6)),
    B("fc03", ["Cast  •  Hook", "Hold to keep the fish in the green"],
      ("c_fish1", 2.6), ("c_fish1", 5.2, FISHBOX), ("c_fish1", 10.2, FISHBOX)),
    B("fc04", ["19 kinds of fish", "Every catch is weighed"], ("c_log", 1.6, LOGBOX), ("c_dusk10", 6.2)),
    B("fc05", ["Server records", "Your Fish Log"], ("c_board", 0.3, CHAT), ("c_records", 4.0, RECBOX)),
    B("fc06", "Better rods, deeper water", ("c_derby10", 6.6, FISHBOX), ("c_board", 7.4, RODS)),
    B("fc07", ["The Coral Derby", "Every 2 hours  •  20 minutes", "Prizes for everyone who weighs in"],
      ("c_board", 0.3, DBANNER), ("c_derby10", 10.0, FISHBOX), ("c_board", 5.8, DERBYTAB)),
]
FISH_SHORT = [
    B("sf1", "New:\nCoral Coast", ("c_vista", 0.3, FIT)),
    B("fc03", ["Cast  •  Hook", "Hold to keep the fish\nin the green"],
      ("c_fish1", 2.6, FISHBOX_T), ("c_fish1", 5.2, FISHBOX_T), ("c_fish1", 10.2, FISHBOX_T)),
    B("fc05", ["Server records", "Your Fish Log"], ("c_board", 0.3, CHAT), ("c_log", 1.6, LOGBOX)),
    B("fc07", ["The Coral Derby", "Every 2 hours", "Prizes for everyone"],
      ("c_board", 0.3, DBANNER), ("c_derby10", 7.0, FISHBOX_T), ("c_board", 5.8, DERBYTAB)),
    B("sf9", "Coral Coast\nis open now", ("c_vista", 3.0, FIT), ("c_arrive", 2.6, FIT)),
]

# Kart racing (PR #43): one video and a Short. rayen and Duskie race the four circuits; an autopilot drove the karts.
# k_race2 is rayen's 100th win on Sunring Circuit, k_claim the Prism Roadster being claimed.
RALLY = "box:690:70:540:680"      # the Lumerus Rally window: sign-up, garage, leaderboard
CLAIM = "box:690:330:540:400"     # its Prism Roadster row: 100 / 100 wins and the Claim button (k_claim)
RESULT = "box:680:350:560:560"    # the results card (k_race2)
KART = [
    B("kr01", "New: Kart Racing", ("k_race1", 36.8)),
    B("kr02", ["Sign up with the Rally Marshal", "Up to 8 karts  •  NPC racers fill the grid"],
      ("k_race2", 6.4, RALLY), ("k_race1", 39.0), ("k_race2", 44.2)),
    B("kr03", ["Drift to charge a boost", "Boost pads", "Item boxes"],
      ("k_race2", 56.0), ("k_ember", 18.4), ("k_coral", 12.4)),
    B("kr04", ["Sunring Circuit", "Tidewind Loop", "Cinder Run", "Glacier Dash"],
      ("k_race2", 92.6), ("k_coral", 40.4), ("k_ember", 30.4), ("k_frost", 30.4)),
    B("kr05", ["Points and shards every race", "Upgrade your kart with shards"],
      ("k_race2", 110.6, RESULT), ("k_garage", 4.0, RALLY), ("k_garage", 7.2, RALLY)),
    B("kr06", "Global leaderboard  •  Track records", ("k_garage", 11.8, RALLY)),
    B("kr07", ["Win 100 races", "The Prism Roadster"], ("k_claim", 3.3, CLAIM), ("k_roadster", 3.3)),
]
KART_SHORT = [
    B("sk1", "New:\nKart Racing", ("k_race1", 36.8, FIT)),
    B("kr03", ["Drift to charge\na boost", "Boost pads", "Item boxes"],
      ("k_race2", 56.0, FIT), ("k_ember", 18.4, FIT), ("k_coral", 12.4, FIT)),
    B("kr04", ["Sunring Circuit", "Tidewind Loop", "Cinder Run", "Glacier Dash"],
      ("k_race2", 92.6, FIT), ("k_coral", 40.4, FIT), ("k_ember", 30.4, FIT), ("k_frost", 30.4, FIT)),
    B("kr07", ["Win 100 races", "The Prism Roadster"], ("k_claim", 3.3, CLAIM), ("k_roadster", 3.3, FIT)),
    B("sk9", "The Lumerus Rally\nis open now", ("k_race1", 39.0, FIT), ("k_frost", 12.0, FIT)),
]


def sequence(beats, tall, end, last, tagline, music_from=0, loop=False):
    """A video cut to its voice lines: see DEVLOG. Over the end card: `last`, if given, then the
    like / comment / subscribe line unless `last` asks for it itself."""
    w, h = (1080, 1920) if tall else (1920, 1080)
    size, y = (84, TALL_CAPTION_Y) if tall else (64, 0.80)
    shots, voice, overlays, t = [], [], [], 0.0
    for line, words, clips, secs, big in beats:
        # whole frames, so the cut never drifts off the voice over a long video
        piece = round((secs or speech(line) + 0.35) / len(clips) * FPS) / FPS
        if line:
            voice.append((line, round(t + 0.15, 2)))
        for clip, start, *zoom in clips:
            shots.append((clip, start, piece, None, zoom[0] if zoom else 1))
        dur = piece * len(clips)
        if words:
            words = words if isinstance(words, list) else [words]
            each = dur / len(words)
            for i, wd in enumerate(words):
                overlays.append((wd, round(t + i * each, 2), round(each, 2), (150 if tall else 130) if big else size,
                                 0.40 if big else y))
        t += dur
    at = t + 0.3
    if last:
        voice.append((last, round(at, 2)))
        at += speech(last) + 0.4
    if last not in ("dl21", "pb13", "iv08", "fc08", "kr08"):
        voice.append(("cta", round(at, 2)))
    return {"size": (w, h), "shots": shots, "end": end, "tagline": tagline, "voice": voice, "cta": True,
            "overlays": overlays, "music_gain": 0.4, "music_from": music_from, "music_loop": loop}


VIDEOS = {
    "trailer": TRAILER,
    "reel1": REEL1,
    "reel2": REEL2,
    "reel3": REEL3,
    "xmas-trailer": XMAS_TRAILER,
    "xmas-short1": XMAS_SHORT1,
    "xmas-short2": XMAS_SHORT2,
    "xmas-short3": XMAS_SHORT3,
    "community": COMMUNITY,
    **{f"class-{c}": (lambda c=c: class_video(c, False)) for c in CLASSES},
    **{f"class-{c}-short": (lambda c=c: class_video(c, True)) for c in CLASSES},
    "devlog": lambda: sequence(DEVLOG, False, ("meadow_run", 0.3, 10.0), "dl21", "Dev log  •  Built with players", loop=True),
    "devlog-what": lambda: sequence(DEVLOG_WHAT, True, ("town_orbit", 2.0, 6.0), None, "Dev log: what I'm building", 4),
    "devlog-how": lambda: sequence(DEVLOG_HOW, True, ("town_orbit", 2.0, 6.0), None, "Dev log: how it's built", 20),
    "devlog-why": lambda: sequence(DEVLOG_WHY, True, ("town_orbit", 2.0, 6.0), None, "Dev log: why", 36),
    "parties-bounties": lambda: sequence(PB, False, ("b_board", 2.0, 9.0), "pb13", "New: Parties and Bounties", 0),
    "parties-short": lambda: sequence(PB_PARTY, True, ("p_hunt2", 0.5, 6.0), None, "New: Parties", 12),
    "bounties-short": lambda: sequence(PB_BOUNTY, True, ("b_board", 2.0, 6.0), None, "New: the Bounty Board", 28),
    "invites": lambda: sequence(INV, False, ("i_aura", 0.2, 9.0), "iv08", "Invite a friend: you both get rewarded", 0),
    "invites-short": lambda: sequence(INV_SHORT, True, ("i_aura", 0.2, 6.0), None, "Invite a friend: you both get rewarded", 20),
    "fishing": lambda: sequence(FISH, False, ("c_vista", 0.2, 8.0), "fc08", "New: Coral Coast", 0),
    "fishing-short": lambda: sequence(FISH_SHORT, True, ("c_vista", 0.2, 6.0), None, "New: Coral Coast", 30),
    "kart": lambda: sequence(KART, False, ("k_coral", 28.0, 8.0), "kr08", "New: Kart Racing", 15),
    "kart-short": lambda: sequence(KART_SHORT, True, ("k_coral", 28.0, 6.0), None, "New: Kart Racing", 45),
}
# the trailer's YouTube thumbnail: (clip, second, headline, badge)
THUMBS = {"xmas-trailer-thumb": ("xmas_aerial", 4.5, "Christmas\nin Lumerus", "FREE EVENT")}


def run(args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *args], check=True)


def esc(text):
    return text.replace("\\", "\\\\").replace(":", "\\:").replace("'", "’").replace(",", "\\,").replace("%", "\\%")


def text(lines, size, y, alpha="1", cx=0.5, color="white"):
    """One drawtext per line, centred, with the game's thick dark outline."""
    out = []
    for i, line in enumerate(lines.split("\n")):
        out.append(
            # A "%" would start one of drawtext's %{...} codes: such lines are drawn with expansion off, as typed.
            f"drawtext=fontfile='{FONT}':"
            + (f"expansion=none:text='{esc(line).replace(chr(92) + '%', '%')}'" if "%" in line else f"text='{esc(line)}'")
            + f":fontsize={size}:fontcolor={color}:alpha='{alpha}'"
            f":borderw={max(4, size // 11)}:bordercolor=0x1d1438:x=w*{cx}-text_w/2:y={y}+{i}*{int(size * 1.18)}"
        )
    return out


def frame(w, h, zoom, focus=0.5, start=0.0, secs=None):
    """Fit a 16:9 clip to the frame: scale to cover, crop the middle. Tall frames keep the centre of the shot."""
    cover_h = int(h * zoom)
    cover_w = int(cover_h * 16 / 9)
    if cover_w < w * zoom:
        cover_w = int(w * zoom)
        cover_h = int(cover_w * 9 / 16)
    cover_w += cover_w % 2
    cover_h += cover_h % 2
    # trimmed in the filter, with the clock reset, so the caption fades run from the shot's own zero
    trim = [f"trim=start={start}:duration={secs}", "setpts=PTS-STARTPTS"] if secs else []
    return [*trim, f"fps={FPS}", f"scale={cover_w}:{cover_h}:flags=lanczos", f"crop={w}:{h}:(in_w-{w})*{focus}:(in_h-{h})/2"]


def fit(w, h, scale, start, secs):
    """A tall frame that shows (nearly) the whole 16:9 shot: the shot across the middle, `scale` times the
    frame's width and cropped back to it, over a blurred, darkened cover of itself."""
    fw = int(w * scale) // 2 * 2
    fh = int(fw * 9 / 16) // 2 * 2
    bg = ",".join(frame(w, h, 1)[1:] + ["gblur=sigma=24", "eq=brightness=-0.22"])
    return [f"trim=start={start}:duration={secs}", "setpts=PTS-STARTPTS", f"fps={FPS}",
            f"split[a][b];[a]{bg}[bg];[b]scale={fw}:{fh}:flags=lanczos,crop={min(w, fw)}:{fh}[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2"]


def box(w, h, x, y, bw, bh, start, secs):
    """One part of the shot (x, y, bw, bh in the 1920x1080 clip, e.g. a HUD panel), as large as fits in the
    frame, over a blurred, darkened cover of the whole shot."""
    bg = ",".join(frame(w, h, 1)[1:] + ["gblur=sigma=24", "eq=brightness=-0.22"])
    return [f"trim=start={start}:duration={secs}", "setpts=PTS-STARTPTS", f"fps={FPS}",
            f"split[a][b];[a]{bg}[bg];[b]crop={bw}:{bh}:{x}:{y},scale={w}:{h}:force_original_aspect_ratio=decrease:flags=lanczos"
            f"[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2"]


def cut(name, i, shot, w, h):
    """One shot. zoom is a number (cover the frame, zoomed in by that much) or "fit:<scale>" (see fit()).
    After focus, an optional height for the caption as a share of the frame, for a shot whose own words
    would sit under the usual place."""
    clip, start, secs, caption, zoom, *rest = shot
    out = os.path.join(TMP, f"{name}_{i:02d}.mp4")
    # a shot that runs off the end of its clip comes out short and pulls every later shot off its voice line
    if start + secs > length(clip) + 0.05:
        sys.exit(f"{name}: shot {i} wants {clip} to {start + secs:.2f}s, but it ends at {length(clip):.2f}s")
    if isinstance(zoom, str) and zoom.startswith("box:"):
        vf = box(w, h, *(int(n) for n in zoom.split(":")[1:]), start, secs)
    elif isinstance(zoom, str):
        vf = fit(w, h, float(zoom.split(":")[1]), start, secs)
    else:
        vf = frame(w, h, zoom, rest[0] if rest else 0.5, start, secs)
    if caption:
        tall = h > w
        size = 84 if tall else 64
        fade = f"if(lt(t,0.25),t/0.25,if(gt(t,{secs - 0.2}),({secs}-t)/0.2,1))"
        y = rest[1] if len(rest) > 1 else TALL_CAPTION_Y if tall else 0.80
        vf += text(caption, size, int(h * y), fade)
    # exactly its length in frames: a trim can land a frame either side, and over many shots that drifts off the voice
    vf.append("tpad=stop_mode=clone:stop_duration=0.1")
    run(["-i", os.path.join(RAW, clip + ".webm"), "-vf", ",".join(vf), "-an", "-frames:v", str(round(secs * FPS)),
         "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-r", str(FPS), out])
    return out


def length(clip):
    """Seconds of footage in a raw clip. The recorder leaves no duration in the file, so read the last frame's time."""
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "packet=pts_time", "-of", "csv=p=0",
                          os.path.join(RAW, clip + ".webm")], check=True, capture_output=True, text=True).stdout
    return max(float(t.strip(",")) for t in out.split() if t.strip(","))


def end_card(name, spec, w, h, tagline="Beta opening soon", cta=False):
    """The title, a tagline, the URL and the QR code over a blurred shot: beside the words on a wide card,
    under them on a tall one, where it stays clear of a Short's buttons and title. With cta, a
    like / comment / subscribe line too: under the URL on a wide card, under the QR code on a tall one."""
    clip, start, secs = spec
    out = os.path.join(TMP, f"{name}_end.mp4")
    tall = h > w
    big = 150 if tall else 170
    top = int(h * (0.15 if tall else 0.29))
    cx = 0.5 if tall else 0.37  # a wide card keeps the right side for the QR code
    # blurred backdrop, slowed if the clip is shorter than the card so it never runs out
    slow = max(1.0, secs / (length(clip) - start - 0.1))
    vf = [f"trim=start={start}", f"setpts=(PTS-STARTPTS)*{slow:.4f}", f"trim=duration={secs}"]
    vf += frame(w, h, 1) + ["gblur=sigma=14", "eq=brightness=-0.18:saturation=1.15"]
    vf += text("LUMERUS", big, top, "min(1,t/0.4)", cx)
    vf += text(tagline, 64 if tall else 62, top + int(big * 1.3), "min(1,max(0,(t-0.4)/0.4))", cx)
    url_y = top + int(big * 1.3) + (120 if tall else 110)
    vf += text(URL, 92 if tall else 78, url_y, "min(1,max(0,(t-0.8)/0.4))", cx, "0xffd76a")
    ins = ["-i", os.path.join(RAW, clip + ".webm"), "-loop", "1", "-t", str(secs), "-i", QR]
    if tall:
        side = 460
        x, y = (w - side) // 2, url_y + 160
    else:
        side = 400
        x, y = int(w * 0.70), (h - side) // 2 - 30
    vf += text("Scan to play", 44, y + side + 24, "min(1,max(0,(t-0.8)/0.4))", (x + side / 2) / w)
    if cta:
        cy = y + side + 104 if tall else url_y + 140
        vf += text(CTA, 58 if tall else 56, cy, "min(1,max(0,(t-1.2)/0.4))", cx)
    graph = (f"[0:v]{','.join(vf)}[bg];[1:v]scale={side}:{side}:flags=neighbor,format=rgba,fade=t=in:st=0.8:d=0.4:alpha=1[qr];"
             f"[bg][qr]overlay={x}:{y}:shortest=1,fade=t=out:st={secs - 0.5}:d=0.5[v]")
    run([*ins, "-filter_complex", graph, "-map", "[v]", "-an",
         "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-r", str(FPS), "-t", str(secs), out])
    return out


def build(name):
    v = VIDEOS[name]
    v = v() if callable(v) else v
    w, h = v["size"]
    os.makedirs(TMP, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    parts = [cut(name, i, s, w, h) for i, s in enumerate(v["shots"])]
    parts.append(end_card(name, v["end"], w, h, v.get("tagline", "Beta opening soon"), v.get("cta", False)))
    total = sum(s[2] for s in v["shots"]) + v["end"][2]
    listing = os.path.join(TMP, f"{name}.txt")
    with open(listing, "w") as f:
        f.writelines(f"file '{p}'\n" for p in parts)
    silent = os.path.join(TMP, f"{name}_silent.mp4")
    vf = []
    if "title_at" in v:
        a, b = v["title_at"]
        vf += text("LUMERUS", 150, int(h * 0.36), window(a, b - a + 0.3))
    # timed words over the whole cut: (text, from, seconds, size, height as a share of the frame)
    for words, at, secs, size, y in v.get("overlays", []):
        vf += text(words, size, int(h * y), window(at, secs))
    run(["-f", "concat", "-safe", "0", "-i", listing, "-vf", ",".join(vf or ["null"]), "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", silent])

    # voice lines at their marks, music underneath and ducked while the voice is speaking
    music = os.path.join(AUDIO, v.get("music", "bed.mp3"))
    if v.get("music_loop"):
        # a video longer than the bed: three copies of it, each crossfaded into the next
        looped = os.path.join(TMP, f"{name}_bed.mp3")
        run(["-i", music, "-i", music, "-i", music, "-filter_complex",
             "[0:a][1:a]acrossfade=d=3[ab];[ab][2:a]acrossfade=d=3[a]", "-map", "[a]", "-b:a", "192k", looped])
        music = looped
    ins = ["-i", silent, "-ss", str(v["music_from"]), "-i", music]
    graph = []
    for i, (line, at) in enumerate(v["voice"]):
        ins += ["-i", os.path.join(AUDIO, line + ".mp3")]
        graph.append(f"[{i + 2}:a]adelay={int(at * 1000)}:all=1,volume=1.6[v{i}]")
    mixed = "".join(f"[v{i}]" for i in range(len(v["voice"])))
    graph.append(f"{mixed}amix=inputs={len(v['voice'])}:normalize=0,apad=whole_dur={total},asplit[vo][key]")
    graph.append(f"[1:a]atrim=0:{total},volume={v.get('music_gain', 0.55)},afade=t=in:d=0.4,afade=t=out:st={total - 1.2}:d=1.2[bed]")
    graph.append("[bed][key]sidechaincompress=threshold=0.03:ratio=6:attack=40:release=450[duck]")
    graph.append(f"[duck][vo]amix=inputs=2:normalize=0,alimiter=limit=0.95,atrim=0:{total}[a]")
    out = os.path.join(OUT, f"lumerus-{name}.mp4")
    run([*ins, "-filter_complex", ";".join(graph), "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", str(total), out])
    print(name, f"{total:.1f}s", out)


def window(at, secs, fade=0.25):
    """Alpha for words shown from `at` for `secs`, fading in and out."""
    b = at + secs
    return f"if(lt(t,{at}),0,if(lt(t,{at}+{fade}),(t-{at})/{fade},if(gt(t,{b}-{fade}),max(0,({b}-t)/{fade}),1)))"


def thumb(name):
    """A 1280x720 still for YouTube: a frame of footage, a two-line headline and a badge."""
    clip, at, headline, badge = THUMBS[name]
    os.makedirs(OUT, exist_ok=True)
    vf = [f"scale=1280:720:flags=lanczos", "eq=saturation=1.2:contrast=1.05"]
    vf += [f"drawtext=fontfile='{FONT}':text='{esc(line)}':fontsize=118:fontcolor=white:borderw=11:bordercolor=0x1d1438"
           f":x=60:y={70 + i * 132}" for i, line in enumerate(headline.split("\n"))]
    vf += [f"drawbox=x=60:y=372:w=420:h=96:color=0xd6283b@1:t=fill",
           f"drawtext=fontfile='{FONT}':text='{esc(badge)}':fontsize=64:fontcolor=white:x=60+(420-text_w)/2:y=372+(96-text_h)/2"]
    out = os.path.join(OUT, f"lumerus-{name}.jpg")
    run(["-ss", str(at), "-i", os.path.join(RAW, clip + ".webm"), "-frames:v", "1", "-vf", ",".join(vf), "-q:v", "2", out])
    print(name, out)


for n in sys.argv[1:] or [*VIDEOS, *THUMBS]:
    thumb(n) if n in THUMBS else build(n)
