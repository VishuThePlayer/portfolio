import { INSIGHT_DAYS, type Insights, type TopPage } from "../../shared/pulse";
import { dayKey, lastDays } from "./dates";
import { visitorHash } from "./visitor";

// Visitor hashes only need to live for the day they count towards, so they're pruned shortly after.
const KEEP_VISITOR_HASHES_DAYS = 2;

type Visit = { path: string; ip: string; userAgent: string };

export async function recordVisit(db: D1Database, secret: string, visit: Visit, now = new Date()): Promise<void> {
  const day = dayKey(now);
  const hash = await visitorHash(secret, day, visit.ip, visit.userAgent);

  // Inserting the hash succeeds only the first time today, which tells us it's a new visitor.
  const insert = await db.prepare("INSERT OR IGNORE INTO visitors_daily (date, hash) VALUES (?, ?)").bind(day, hash).run();
  const newVisitor = insert.meta.changes > 0 ? 1 : 0;

  await db.batch([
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
  ]);
}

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
