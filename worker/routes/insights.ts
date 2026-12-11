import { Hono } from "hono";
import { INSIGHT_DAYS, INSIGHT_RANGES, type InsightsResponse } from "../../shared/pulse";
import type { Env } from "../env";
import { readBreakdowns, readInsights, readTopPages } from "../lib/analytics";

export const insights = new Hono<{ Bindings: Env }>();

// The Insights page: the chart numbers for a longer range, the most viewed pages in it, and who visited.
// Read-only and public, the same figures the home page shows, so no origin check is needed.
insights.get("/", async (c) => {
  const days = Number(c.req.query("days") ?? INSIGHT_DAYS);
  if (!(INSIGHT_RANGES as readonly number[]).includes(days)) {
    return c.json({ error: `days must be one of ${INSIGHT_RANGES.join(", ")}` }, 400);
  }

  const [summary, topPages, breakdowns] = await Promise.all([
    readInsights(c.env.DB, days),
    readTopPages(c.env.DB, days),
    readBreakdowns(c.env.DB, days),
  ]);
  const response: InsightsResponse = { insights: summary, topPages, breakdowns };

  // A minute of caching in the browser is plenty for numbers that move this slowly.
  c.header("Cache-Control", "public, max-age=60");
  return c.json(response);
});
