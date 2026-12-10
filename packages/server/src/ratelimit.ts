/** True when `key` was already used `max` times in the past hour; otherwise counts this use. Kept in memory, per process. */
const asked = new Map<string, number[]>();
export function tooMany(key: string, max: number) {
  const now = Date.now();
  const recent = (asked.get(key) ?? []).filter((t) => now - t < 3600_000);
  if (recent.length >= max) return true;
  recent.push(now);
  asked.set(key, recent);
  return false;
}
setInterval(() => {
  const now = Date.now();
  for (const [key, times] of asked) if (times.every((t) => now - t >= 3600_000)) asked.delete(key);
}, 600_000).unref();
