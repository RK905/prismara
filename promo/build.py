#!/usr/bin/env python3
"""Cut the promo videos from promo/raw clips, promo/audio voice lines and the music bed.

    python3 promo/build.py [trailer|reel1|reel2|reel3 ...]     (no names: all of them)

Each video is a list of shots (clip, start, length, caption) and a list of voice lines with the
second they start at. Output goes to promo/out.
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
RAW, AUDIO, OUT, TMP = (os.path.join(HERE, d) for d in ("raw", "audio", "out", "raw/tmp"))
FONT = "/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf"
FPS = 30
URL = "play.lumerus.app"
QR = os.path.join(HERE, "assets", "qr-play-lumerus.png")  # shown on wide end cards only: a reel is watched on the phone you would scan with

# (clip, start in the clip, seconds, caption or None, zoom[, focus]): focus is where across the shot
# (0 left .. 1 right) a tall frame is cut from; the middle unless given.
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
VIDEOS = {"trailer": TRAILER, "reel1": REEL1, "reel2": REEL2, "reel3": REEL3}


def run(args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *args], check=True)


def esc(text):
    return text.replace("\\", "\\\\").replace(":", "\\:").replace("'", "’").replace(",", "\\,").replace("%", "\\%")


def text(lines, size, y, alpha="1", cx=0.5, color="white"):
    """One drawtext per line, centred, with the game's thick dark outline."""
    out = []
    for i, line in enumerate(lines.split("\n")):
        out.append(
            f"drawtext=fontfile='{FONT}':text='{esc(line)}':fontsize={size}:fontcolor={color}:alpha='{alpha}'"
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


def cut(name, i, shot, w, h):
    clip, start, secs, caption, zoom, *rest = shot
    out = os.path.join(TMP, f"{name}_{i:02d}.mp4")
    vf = frame(w, h, zoom, rest[0] if rest else 0.5, start, secs)
    if caption:
        tall = h > w
        size = 84 if tall else 64
        fade = f"if(lt(t,0.25),t/0.25,if(gt(t,{secs - 0.2}),({secs}-t)/0.2,1))"
        vf += text(caption, size, int(h * (0.70 if tall else 0.80)), fade)
    run(["-i", os.path.join(RAW, clip + ".webm"), "-vf", ",".join(vf), "-an",
         "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-r", str(FPS), out])
    return out


def length(clip):
    """Seconds of footage in a raw clip. The recorder leaves no duration in the file, so read the last frame's time."""
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "packet=pts_time", "-of", "csv=p=0",
                          os.path.join(RAW, clip + ".webm")], check=True, capture_output=True, text=True).stdout
    return max(float(t.strip(",")) for t in out.split() if t.strip(","))


def end_card(name, spec, w, h):
    clip, start, secs = spec
    out = os.path.join(TMP, f"{name}_end.mp4")
    tall = h > w
    big = 150 if tall else 170
    top = int(h * (0.34 if tall else 0.29))
    cx = 0.5 if tall else 0.37  # a wide card keeps the right side for the QR code
    # blurred backdrop, slowed if the clip is shorter than the card so it never runs out
    slow = max(1.0, secs / (length(clip) - start - 0.1))
    vf = [f"trim=start={start}", f"setpts=(PTS-STARTPTS)*{slow:.4f}", f"trim=duration={secs}"]
    vf += frame(w, h, 1) + ["gblur=sigma=14", "eq=brightness=-0.18:saturation=1.15"]
    vf += text("LUMERUS", big, top, "min(1,t/0.4)", cx)
    vf += text("Beta opening soon", 70 if tall else 62, top + int(big * 1.3), "min(1,max(0,(t-0.4)/0.4))", cx)
    vf += text(URL, 92 if tall else 78, top + int(big * 1.3) + (130 if tall else 110), "min(1,max(0,(t-0.8)/0.4))", cx, "0xffd76a")
    ins = ["-i", os.path.join(RAW, clip + ".webm")]
    if tall:
        graph = f"[0:v]{','.join(vf)},fade=t=out:st={secs - 0.5}:d=0.5[v]"
    else:
        side = 400
        x, y = int(w * 0.70), (h - side) // 2 - 30
        ins += ["-loop", "1", "-t", str(secs), "-i", QR]
        vf += text("Scan to play", 44, y + side + 24, "min(1,max(0,(t-0.8)/0.4))", (x + side / 2) / w)
        graph = (f"[0:v]{','.join(vf)}[bg];[1:v]scale={side}:{side}:flags=neighbor,format=rgba,fade=t=in:st=0.8:d=0.4:alpha=1[qr];"
                 f"[bg][qr]overlay={x}:{y}:shortest=1,fade=t=out:st={secs - 0.5}:d=0.5[v]")
    run([*ins, "-filter_complex", graph, "-map", "[v]", "-an",
         "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-r", str(FPS), "-t", str(secs), out])
    return out


def build(name):
    v = VIDEOS[name]
    w, h = v["size"]
    os.makedirs(TMP, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    parts = [cut(name, i, s, w, h) for i, s in enumerate(v["shots"])]
    parts.append(end_card(name, v["end"], w, h))
    total = sum(s[2] for s in v["shots"]) + v["end"][2]
    listing = os.path.join(TMP, f"{name}.txt")
    with open(listing, "w") as f:
        f.writelines(f"file '{p}'\n" for p in parts)
    silent = os.path.join(TMP, f"{name}_silent.mp4")
    vf = ["null"]
    if "title_at" in v:
        a, b = v["title_at"]
        vf = text("LUMERUS", 150, int(h * 0.36), f"if(lt(t,{a}),0,if(lt(t,{a}+0.3),(t-{a})/0.3,if(gt(t,{b}),max(0,1-(t-{b})/0.3),1)))")
    run(["-f", "concat", "-safe", "0", "-i", listing, "-vf", ",".join(vf), "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", silent])

    # voice lines at their marks, music underneath and ducked while the voice is speaking
    ins = ["-i", silent, "-ss", str(v["music_from"]), "-i", os.path.join(AUDIO, "bed.mp3")]
    graph = []
    for i, (line, at) in enumerate(v["voice"]):
        ins += ["-i", os.path.join(AUDIO, line + ".mp3")]
        graph.append(f"[{i + 2}:a]adelay={int(at * 1000)}:all=1,volume=1.6[v{i}]")
    mixed = "".join(f"[v{i}]" for i in range(len(v["voice"])))
    graph.append(f"{mixed}amix=inputs={len(v['voice'])}:normalize=0,apad=whole_dur={total},asplit[vo][key]")
    graph.append(f"[1:a]atrim=0:{total},volume=0.55,afade=t=in:d=0.4,afade=t=out:st={total - 1.2}:d=1.2[bed]")
    graph.append("[bed][key]sidechaincompress=threshold=0.03:ratio=6:attack=40:release=450[duck]")
    graph.append(f"[duck][vo]amix=inputs=2:normalize=0,alimiter=limit=0.95,atrim=0:{total}[a]")
    out = os.path.join(OUT, f"lumerus-{name}.mp4")
    run([*ins, "-filter_complex", ";".join(graph), "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", str(total), out])
    print(name, f"{total:.1f}s", out)


for n in sys.argv[1:] or VIDEOS:
    build(n)
