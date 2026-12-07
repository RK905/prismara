/**
 * The score language. A score is a short string a player types; the server checks it and
 * tells nearby clients to play it, and each client synthesizes the sound itself.
 *
 *   C D E F G A B   notes, with an optional # for a sharp and an optional octave digit (2–6)
 *   R               a rest
 *   S1–S4           sustain for the notes that follow: quarter, half, one or two beats
 *   V1–V9           intensity (loudness) for the notes that follow
 *   P1–P9           playing speed for the whole piece that follows
 *   M0–M3           how the performer moves
 *   space and |     ignored, for readability
 *
 * Example: "P5 S2 E5 D5 C5 D5 | E5 E5 S3 E5"
 */

export const SCORE_MAX_LENGTH = 256;
export const SCORE_NAME_MAX = 24;
export const SCORE_SLOTS = 5;
export const SCORE_MAX_MS = 60_000;
/** How far a performance carries. */
export const PERFORM_RANGE = 26;
export const PERFORM_COOLDOWN_MS = 3000;
/** Music XP a character can earn per UTC day, and the most one piece can pay. */
export const MUSIC_DAILY_XP = 120;
export const MUSIC_XP_PER_SCORE = 20;

export type Instrument = "lute" | "bell" | "drum";

/** One instrument per class flavour. The grammar is the same for all three. */
export const CLASS_INSTRUMENT: Record<string, Instrument> = {
  pathfinder: "lute",
  duskblade: "lute",
  embermage: "bell",
  bladewarden: "drum",
};

export const INSTRUMENT_NAMES: Record<Instrument, string> = { lute: "Lute", bell: "Hand Bells", drum: "Tuned Drums" };

export interface ScoreNote {
  /** Start time in ms from the beginning of the piece. */
  t: number;
  /** Length in ms. */
  dur: number;
  /** MIDI note number. */
  midi: number;
  /** Loudness 0..1. */
  vel: number;
}

export interface ParsedScore {
  notes: ScoreNote[];
  durationMs: number;
  /** Performer motion, 0–3. */
  motion: number;
  error: string | null;
}

const SEMITONE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SUSTAIN_BEATS = [0.25, 0.5, 1, 2];

export function parseScore(raw: string): ParsedScore {
  const text = String(raw ?? "");
  const fail = (error: string): ParsedScore => ({ notes: [], durationMs: 0, motion: 0, error });
  if (text.length > SCORE_MAX_LENGTH) return fail(`A score can be at most ${SCORE_MAX_LENGTH} characters`);
  // the whole string is checked before anything is stored or sent to other players
  if (!/^[A-GRSVPM#0-9 |]*$/.test(text)) {
    const bad = text.match(/[^A-GRSVPM#0-9 |]/)?.[0] ?? "?";
    return fail(`"${bad}" isn't part of the score language. Use capital letters.`);
  }

  const notes: ScoreNote[] = [];
  let t = 0;
  let octave = 4;
  let beats = 0.5;
  let vel = 0.7;
  let beatMs = 60_000 / 140;
  let motion = 0;
  let i = 0;
  while (i < text.length) {
    const ch = text[i++];
    if (ch === " " || ch === "|") continue;
    const digit = () => (i < text.length && /[0-9]/.test(text[i]) ? Number(text[i++]) : null);
    if (ch === "S" || ch === "V" || ch === "P" || ch === "M") {
      const n = digit();
      if (n == null) return fail(`${ch} needs a number after it`);
      if (ch === "S") {
        if (n < 1 || n > 4) return fail("Sustain is S1 to S4");
        beats = SUSTAIN_BEATS[n - 1];
      } else if (ch === "V") {
        if (n < 1) return fail("Intensity is V1 to V9");
        vel = 0.2 + (n / 9) * 0.8;
      } else if (ch === "P") {
        if (n < 1) return fail("Speed is P1 to P9");
        beatMs = 60_000 / (60 + n * 20);
      } else {
        if (n > 3) return fail("Motion is M0 to M3");
        motion = n;
      }
      continue;
    }
    if (ch === "#" || /[0-9]/.test(ch)) return fail(`"${ch}" has to follow a note`);
    const dur = beats * beatMs;
    if (ch === "R") {
      t += dur;
    } else {
      let semi = SEMITONE[ch];
      if (text[i] === "#") {
        semi += 1;
        i++;
      }
      const o = digit();
      if (o != null) {
        if (o < 2 || o > 6) return fail("Octaves run from 2 to 6");
        octave = o;
      }
      notes.push({ t, dur, midi: 12 * (octave + 1) + semi, vel });
      t += dur;
    }
    if (t > SCORE_MAX_MS) return fail("That piece runs longer than a minute");
  }
  if (!notes.length) return fail("Add at least one note");
  return { notes, durationMs: Math.ceil(t), motion, error: null };
}

/** Music XP a finished piece is worth before the daily cap: longer pieces pay more, up to a limit. */
export function scoreXp(parsed: ParsedScore): number {
  return Math.min(MUSIC_XP_PER_SCORE, 4 + Math.floor(parsed.notes.length / 3));
}

export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export interface SavedScore {
  name: string;
  text: string;
}

/** A few pieces to start from. Original melodies. */
export const EXAMPLE_SCORES: SavedScore[] = [
  { name: "Meadow Morning", text: "P5 M1 S2 G4 B4 D5 B4 | G4 B4 S3 D5 | S2 A4 C5 E5 C5 | S3 D5 S4 G4" },
  { name: "Forge Song", text: "P7 M2 V8 S2 D4 D4 A4 A4 | F4 F4 S3 A4 | S2 G4 G4 E4 E4 | S3 D4 R S4 D4" },
  { name: "Frost Lullaby", text: "P2 M3 V5 S3 E5 S2 D5 C5 S3 B4 | S2 A4 B4 S3 C5 | S2 B4 A4 S4 E4" },
];
