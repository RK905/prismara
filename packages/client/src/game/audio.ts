import { midiToHz, type Instrument, type ParsedScore } from "@prismara/shared";

/**
 * Score playback. Nothing is streamed: every client turns the same score string into sound
 * with the Web Audio API, starting `offsetMs` in when it joined a piece already under way.
 */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function audio(): { ctx: AudioContext; master: GainNode } | null {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.5;
    // a gentle limiter so chords and overlapping performers never clip
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
  }
  // browsers keep audio suspended until the page has seen a key press or click
  if (ctx.state === "suspended") void ctx.resume();
  return { ctx, master: master! };
}

export interface Playback {
  /** 0..1, for fading with distance. */
  setVolume(v: number): void;
  stop(): void;
  /** Time into the piece, in ms. */
  position(): number;
  durationMs: number;
}

function voice(ac: AudioContext, out: AudioNode, instrument: Instrument, hz: number, at: number, dur: number, vel: number) {
  const g = ac.createGain();
  g.connect(out);
  const stopAt = (osc: OscillatorNode, t: number) => {
    osc.start(at);
    osc.stop(t);
  };
  if (instrument === "lute") {
    // plucked string: bright attack that mellows fast
    const o = ac.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = hz;
    const f = ac.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(Math.min(9000, hz * 7), at);
    f.frequency.exponentialRampToValueAtTime(Math.max(300, hz * 1.5), at + 0.25);
    o.connect(f).connect(g);
    const len = Math.max(0.35, dur * 1.3);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vel * 0.5, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, at + len);
    stopAt(o, at + len + 0.05);
  } else if (instrument === "bell") {
    // two partials a little out of tune with each other give the metallic ring
    const len = Math.max(0.9, dur * 2);
    for (const [mul, amp] of [
      [1, 0.5],
      [2.76, 0.22],
      [5.4, 0.08],
    ]) {
      const o = ac.createOscillator();
      o.type = "sine";
      o.frequency.value = hz * mul;
      const pg = ac.createGain();
      pg.gain.value = amp;
      o.connect(pg).connect(g);
      stopAt(o, at + len + 0.05);
    }
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vel * 0.6, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, at + len);
  } else {
    // tuned drum: a pitched thump that drops as it rings
    const o = ac.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(hz * 1.6, at);
    o.frequency.exponentialRampToValueAtTime(hz, at + 0.05);
    o.connect(g);
    const len = Math.max(0.3, dur);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vel * 0.85, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, at + len);
    stopAt(o, at + len + 0.05);
  }
}

export function playScore(score: ParsedScore, instrument: Instrument, offsetMs = 0): Playback | null {
  const a = audio();
  if (!a || score.error) return null;
  const { ctx: ac } = a;
  const bus = ac.createGain();
  bus.connect(a.master);
  const t0 = ac.currentTime + 0.06 - offsetMs / 1000;
  for (const n of score.notes) {
    const at = t0 + n.t / 1000;
    if (at < ac.currentTime) continue; // already played before we arrived
    voice(ac, bus, instrument, midiToHz(n.midi), at, n.dur / 1000, n.vel);
  }
  let stopped = false;
  return {
    durationMs: score.durationMs,
    setVolume(v) {
      if (!stopped) bus.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), ac.currentTime, 0.08);
    },
    stop() {
      if (stopped) return;
      stopped = true;
      // fade rather than cut, then drop the bus so its scheduled notes go silent
      bus.gain.setTargetAtTime(0, ac.currentTime, 0.04);
      setTimeout(() => bus.disconnect(), 400);
    },
    position: () => (ac.currentTime - t0) * 1000,
  };
}
