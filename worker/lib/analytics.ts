import { INSIGHT_DAYS, type Breakdowns, type Count, type Insights, type TopPage } from "../../shared/pulse";
import { describeClient, sourceOf } from "./client";
import { dayKey, lastDays } from "./dates";
import { visitorHash } from "./visitor";

// Visitor hashes only need to live for the day they count towards, so they're pruned shortly after.
const KEEP_VISITOR_HASHES_DAYS = 2;

/** A city is only shown, and only to the owner, once this many visitors came from it in the chosen range. */
export const MIN_CITY_VISITORS = 3;

// Host names and cities are open-ended, so each day keeps at most this many different ones and
// counts the rest together. That bounds what a flood of made-up referrers can write.
const MAX_REFERRERS_PER_DAY = 100;
const MAX_CITIES_PER_DAY = 300;
const OVERFLOW = "(others)";

export type Visit = {
  path: string;
  ip: string;
  userAgent: string;
  /** Two-letter country code. */
  country: string;
  /** "IN|Maharashtra|Pune", or null when unknown. */
  city: string | null;
  /** Host name of the site that linked here, or null for none. */
  referrer: string | null;
};

export async function recordVisit(db: D1Database, secret: string, visit: Visit, now = new Date()): Promise<void> {
  const day = dayKey(now);
  const hash = await visitorHash(secret, day, visit.ip, visit.userAgent);

  // Inserting the hash succeeds only the first time today, which tells us it's a new visitor.
  const insert = await db.prepare("INSERT OR IGNORE INTO visitors_daily (date, hash) VALUES (?, ?)").bind(day, hash).run();
  const newVisitor = insert.meta.changes > 0 ? 1 : 0;

  const statements = [
    db
      .prepare(
        `INSERT INTO stats_daily (date, views, visitors) VALUES (?, 1, ?)
         ON CONFLICT(date) DO UPDATE SET views = views + 1, visitors = visitors + excluded.visitors`,
      )
      .bind(day, newVisitor),
    db
      .prepare(
        `INSERT INTO page_views_daily (date, path, views) VALUES (?, ?, 1)
         ON CONFLICT(date, path) DO UPDATE SET views = views + 1`,
      )
      .bind(day, visit.path),
  ];

  // Breakdowns count visitors, not views, so they're written once per visitor per day.
  if (newVisitor) {
    const client = describeClient(visit.userAgent);
    statements.push(
      db
        .prepare(
          `INSERT INTO visit_breakdowns_daily (dim, date, value, visitors)
           VALUES ('country', ?1, ?2, 1), ('source', ?1, ?3, 1), ('device', ?1, ?4, 1), ('browser', ?1, ?5, 1), ('os', ?1, ?6, 1)
           ON CONFLICT(dim, date, value) DO UPDATE SET visitors = visitors + 1`,
        )
        .bind(day, visit.country, sourceOf(visit.referrer), client.device, client.browser, client.os),
    );
    if (visit.referrer) statements.push(countOpenEnded(db, "referrer", day, visit.referrer, MAX_REFERRERS_PER_DAY));
    if (visit.city) statements.push(countOpenEnded(db, "city", day, visit.city, MAX_CITIES_PER_DAY));
  }

  await db.batch(statements);
}

// Adds one to a value's count for the day; once the day has `limit` different values, a new one is counted as "(others)".
const countOpenEnded = (db: D1Database, dim: string, day: string, value: string, limit: number): D1PreparedStatement =>
  db
    .prepare(
      `INSERT INTO visit_breakdowns_daily (dim, date, value, visitors)
       SELECT ?1, ?2,
         CASE WHEN EXISTS (SELECT 1 FROM visit_breakdowns_daily WHERE dim = ?1 AND date = ?2 AND value = ?3)
                OR (SELECT COUNT(*) FROM visit_breakdowns_daily WHERE dim = ?1 AND date = ?2) < ?4
              THEN ?3 ELSE '${OVERFLOW}' END,
         1
       WHERE true
       ON CONFLICT(dim, date, value) DO UPDATE SET visitors = visitors + 1`,
    )
    .bind(dim, day, value, limit);

// Run once a day by the cron trigger, so old hashes go even when nobody visits.
export async function pruneVisitorHashes(db: D1Database, now = new Date()): Promise<void> {
  const cutoff = lastDays(KEEP_VISITOR_HASHES_DAYS, now)[0];
  await db.prepare("DELETE FROM visitors_daily WHERE date < ?").bind(cutoff).run();
}

type StatsRow = { date: string; views: number; visitors: number };

// `count` days up to today, plus the same number before them to compare against.
export async function readInsights(db: D1Database, count = INSIGHT_DAYS, now = new Date()): Promise<Insights> {
  const window = lastDays(count * 2, now);

  const [rows, first] = await db.batch<StatsRow | { since: string | null }>([
    db.prepare("SELECT date, views, visitors FROM stats_daily WHERE date >= ?").bind(window[0]),
    db.prepare("SELECT MIN(date) AS since FROM stats_daily"),
  ]);

  const byDate = new Map((rows.results as StatsRow[]).map((row) => [row.date, row]));
  const days = window.map((date) => ({ date, views: byDate.get(date)?.views ?? 0, visitors: byDate.get(date)?.visitors ?? 0 }));
  const sum = (list: typeof days, field: "views" | "visitors") => list.reduce((total, day) => total + day[field], 0);

  const previous = days.slice(0, count);
  const recent = days.slice(count);

  return {
    days: recent,
    previous: { views: sum(previous, "views"), visitors: sum(previous, "visitors") },
    since: (first.results[0] as { since: string | null } | undefined)?.since ?? null,
  };
}

// The most viewed pages over the last `count` days.
export async function readTopPages(db: D1Database, count: number, now = new Date(), limit = 10): Promise<TopPage[]> {
  const first = lastDays(count, now)[0];
  const { results } = await db
    .prepare("SELECT path, SUM(views) AS views FROM page_views_daily WHERE date >= ? GROUP BY path ORDER BY views DESC, path LIMIT ?")
    .bind(first, limit)
    .all<TopPage>();
  return results;
}

type BreakdownRow = Count & { dim: string };

/** Visitors over the last `count` days by country, source, device, browser and operating system. */
export async function readBreakdowns(db: D1Database, count: number, now = new Date()): Promise<Breakdowns> {
  const first = lastDays(count, now)[0];
  const { results } = await db
    .prepare(
      `SELECT dim, value AS name, SUM(visitors) AS visitors FROM visit_breakdowns_daily
       WHERE dim IN ('country', 'source', 'device', 'browser', 'os') AND date >= ?
       GROUP BY dim, value ORDER BY visitors DESC, value`,
    )
    .bind(first)
    .all<BreakdownRow>();

  const of = (dim: string): Count[] => results.filter((row) => row.dim === dim).map(({ name, visitors }) => ({ name, visitors }));
  return { countries: of("country"), sources: of("source"), devices: of("device"), browsers: of("browser"), systems: of("os") };
}

/** For the owner only: the linking sites by host name, and the cities with at least MIN_CITY_VISITORS visitors. */
export async function readOwnerBreakdowns(db: D1Database, count: number, now = new Date(), limit = 50): Promise<{ referrers: Count[]; cities: Count[] }> {
  const first = lastDays(count, now)[0];
  const top = (dim: string, atLeast: number) =>
    db
      .prepare(
        `SELECT value AS name, SUM(visitors) AS visitors FROM visit_breakdowns_daily
         WHERE dim = ? AND date >= ? GROUP BY value HAVING SUM(visitors) >= ? ORDER BY visitors DESC, value LIMIT ?`,
      )
      .bind(dim, first, atLeast, limit);

  const [referrers, cities] = await db.batch<Count>([top("referrer", 1), top("city", MIN_CITY_VISITORS)]);
  return { referrers: referrers.results, cities: cities.results };
}
