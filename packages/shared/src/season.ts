/**
 * The winter calendar. Everything runs on US Eastern standard time (UTC-5), so the whole
 * world changes over together and the ball drops once, at midnight Eastern.
 *
 *   Dec 1  to Dec 25: "christmas"  Christmas town
 *   Dec 26 to Dec 30: "countdown"  Christmas town, and the Midnight Herald arrives
 *   Dec 31 to Jan 2:  "newyear"    New Year town, Herald still there
 */
export type SeasonPhase = "" | "christmas" | "countdown" | "newyear";
export type SeasonTheme = "" | "christmas" | "newyear";

const EASTERN_MS = -5 * 3600_000;

function eastern(ms: number) {
  const d = new Date(ms + EASTERN_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth(), day: d.getUTCDate() };
}

export function seasonPhase(ms: number): SeasonPhase {
  const { month, day } = eastern(ms);
  if (month === 11) return day <= 25 ? "christmas" : day <= 30 ? "countdown" : "newyear";
  if (month === 0 && day <= 2) return "newyear";
  return "";
}

export const seasonTheme = (phase: SeasonPhase): SeasonTheme => (phase === "countdown" ? "christmas" : phase);
/** The Midnight Herald only stands in town once Christmas is over. */
export const hasHerald = (phase: SeasonPhase) => phase === "countdown" || phase === "newyear";

/** The year being rung in by the season around `ms`. */
export function newYearOf(ms: number): number {
  const { year, month } = eastern(ms);
  return month >= 6 ? year + 1 : year;
}

/** The instant the ball lands: midnight Eastern on January 1st. */
export const ballDropAt = (ms: number) => Date.UTC(newYearOf(ms), 0, 1) - EASTERN_MS;

/** The ball starts down the pole this long before midnight. */
export const BALL_DROP_MS = 60_000;

/** Last instant the Christmas shop items are sold: the end of December 30th, Eastern. */
export const christmasSaleEnds = (ms: number) => Date.UTC(newYearOf(ms) - 1, 11, 31) - EASTERN_MS;

/**
 * The Yule window: Nan Holly, her quests and the Christmas mobs in Sunveil. It runs all of
 * December, Eastern, one day past the Christmas town theme, and is over at 12:00am Eastern on
 * January 1st. What players earned in it is theirs for good.
 */
export function yuleActive(ms: number): boolean {
  return eastern(ms).month === 11;
}
