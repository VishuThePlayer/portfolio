import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import type { PulseResponse } from "../../shared/pulse";
import type { Env } from "../env";
import { readInsights, recordVisit } from "../lib/analytics";
import { readCodingStats } from "../lib/github-stats";
import { isPage } from "../lib/pages";
import { isBot } from "../lib/visitor";

// Letters, digits, dashes, underscores and slashes only; no files, query strings or odd characters.
const BodySchema = z.object({ path: z.string().max(100).regex(/^\/(?:[a-zA-Z0-9\-_]+(?:\/[a-zA-Z0-9\-_]+)*\/?)?$/) });

export const pulse = new Hono<{ Bindings: Env }>();

// Called once per page view by the site: records the visit, then returns everything live on the page.
pulse.post("/", bodyLimit({ maxSize: 1024 }), async (c) => {
  const origin = c.req.header("Origin");
  const allowed = c.env.ALLOWED_ORIGINS.split(",").map((item) => item.trim());
  // Browsers always send Origin on a POST, so a request without one isn't the site.
  if (!origin || !allowed.includes(origin)) return c.json({ error: "Origin not allowed" }, 403);

  const ip = c.req.header("CF-Connecting-IP") ?? "unknown";
  const { success } = await c.env.PULSE_LIMIT.limit({ key: ip });
  if (!success) return c.json({ error: "Too many requests" }, 429);

  const body = BodySchema.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return c.json({ error: "Expected { path: '/some/page' }" }, 400);

  const userAgent = c.req.header("User-Agent") ?? "";
  // "Do Not Track" and Global Privacy Control are honoured: no count, but they still get the numbers.
  const optedOut = c.req.header("DNT") === "1" || c.req.header("Sec-GPC") === "1";

  // Only real pages are recorded, so nobody can put their own text on the public "top pages" list.
  if (!optedOut && !isBot(userAgent) && (await isPage(c.env.ASSETS, c.req.url, body.data.path))) {
    // "/uses/" and "/uses" are one page.
    const path = body.data.path.replace(/(?<=.)\/$/, "");
    await recordVisit(c.env.DB, c.env.HASH_SECRET, { path, ip, userAgent });
  }

  const [insights, codingStats] = await Promise.all([readInsights(c.env.DB), readCodingStats(c.env)]);
  const response: PulseResponse = { insights, ...codingStats };
  return c.json(response);
});
