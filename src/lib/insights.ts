import type { InsightDay } from "../../shared/pulse";

// Plain maths for the Insights charts and tiles, kept apart from the components so it can be tested.
// Days are UTC calendar days written "YYYY-MM-DD", the same as the API sends them.

export const sumOf = (days: InsightDay[], field: "views" | "visitors"): number =>
  days.reduce((total, day) => total + day[field], 0);

/** Moves a day forwards or backwards: shiftDay("2026-12-01", -1) is "2026-11-30". */
export function shiftDay(date: string, offset: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + offset)).toISOString().slice(0, 10);
}

/**
 * Whether a fair comparison with the period before exists. That needs data going back to the start of
 * the previous period; otherwise the "change" would compare a full week with a part-week.
 */
export function canCompare(days: InsightDay[], since: string | null): boolean {
  if (!since || days.length === 0) return false;
  return since <= shiftDay(days[0].date, -days.length);
}

/**
 * Whether there's too little traffic for a chart to mean anything yet. Visitors are counted per day
 * per device, so a few visits from the site's owner alone add up quickly; a threshold set well above
 * that keeps a handful of early visits from being presented as a trend.
 */
export const isQuiet = (days: InsightDay[], minVisitors: number): boolean => sumOf(days, "visitors") < minVisitors;

/** Percentage change, rounded; null when there's nothing before to compare against. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** The next "round" number at or above `value` (1, 2, 5, 10, 20, 50, ...), for the top of a chart axis. */
export function niceMax(value: number): number {
  if (value <= 1) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 5, 10].map((step) => step * magnitude).find((candidate) => candidate >= value) ?? value;
}

type DayStyle = "weekday" | "short" | "long";

const dayFormats: Record<DayStyle, Intl.DateTimeFormatOptions> = {
  weekday: { weekday: "short" },
  short: { day: "numeric", month: "short" },
  long: { day: "numeric", month: "long", year: "numeric" },
};

export const formatDay = (date: string, style: DayStyle): string =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { ...dayFormats[style], timeZone: "UTC" });
