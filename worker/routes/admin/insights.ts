import { Hono } from "hono";
import type { AdminInsightsResponse } from "../../../shared/admin";
import { INSIGHT_DAYS, INSIGHT_RANGES } from "../../../shared/pulse";
import { MIN_CITY_VISITORS, readBreakdowns, readInsights, readOwnerBreakdowns, readTopPages } from "../../lib/analytics";
import type { AdminApp } from "./index";

export const insights = new Hono<AdminApp>();

// What the public Insights page shows, plus the two lists kept for the owner: linking sites by
// host name (a stranger can make those up, so the public page only names well-known sources),
// and cities, which are left out until enough visitors share one.
insights.get("/", async (c) => {
  const days = Number(c.req.query("days") ?? INSIGHT_DAYS);
  if (!(INSIGHT_RANGES as readonly number[]).includes(days)) {
    return c.json({ error: `days must be one of ${INSIGHT_RANGES.join(", ")}` }, 400);
  }

  const [summary, topPages, breakdowns, owner] = await Promise.all([
    readInsights(c.env.DB, days),
    readTopPages(c.env.DB, days),
    readBreakdowns(c.env.DB, days),
    readOwnerBreakdowns(c.env.DB, days),
  ]);
  return c.json<AdminInsightsResponse>({ insights: summary, topPages, breakdowns, ...owner, minCityVisitors: MIN_CITY_VISITORS });
});
