/**
 * The server's idea of "now" for anything on the calendar (seasons, the ball drop).
 * Set LUMERUS_NOW to a date to start the server at that moment, for rehearsing an event:
 *   LUMERUS_NOW=2026-12-31T23:57:00-05:00
 * The clock runs on from there. Unset in production.
 */
const start = process.env.LUMERUS_NOW ? Date.parse(process.env.LUMERUS_NOW) : NaN;
const offset = Number.isFinite(start) ? start - Date.now() : 0;
if (offset) console.log(`[clock] rehearsal clock: starting at ${new Date(start).toISOString()}`);

export const worldNow = () => Date.now() + offset;
