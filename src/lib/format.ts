const locale = "nl";

const clockFormat = new Intl.DateTimeFormat(locale, { timeStyle: "medium" });
const timeFormat = new Intl.DateTimeFormat(locale, { timeStyle: "short" });

/** 14:03:59 */
export const formatClock = (time: number) => clockFormat.format(time);

/** 14:03 */
export const formatTime = (time: number) => timeFormat.format(time);

/** how long ago, as 45s, 12m or 3h */
export function formatAge(time: number, now: number) {
  const seconds = Math.max(0, Math.round((now - time) / 1000));

  if (seconds < 60) {
    return `${seconds}s`;
  }

  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)}m`;
  }

  return `${Math.floor(seconds / 3600)}h`;
}

/** +2:15, or −0:30 when early */
export function formatDelay(seconds: number) {
  const sign = seconds < 0 ? "−" : "+";
  const absolute = Math.abs(seconds);

  return `${sign}${Math.floor(absolute / 60)}:${String(absolute % 60).padStart(2, "0")}`;
}
