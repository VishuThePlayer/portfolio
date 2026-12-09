import { Hono } from "hono";
import { z } from "zod";
import type { PulseResponse } from "../../shared/pulse";
import type { Env } from "../env";
import { readInsights, recordVisit } from "../lib/analytics";
import { isBot } from "../lib/visitor";

// Letters, digits, dots, dashes, underscores and slashes only; no query strings or odd characters.
const BodySchema = z.object({ path: z.string().max(100).regex(/^\/[a-zA-Z0-9.\-_/]*$/) });

export const pulse = new Hono<{ Bindings: Env }>();

// Called once per page view by the site: records the visit, then returns everything live on the page.
pulse.post("/", async (c) => {
  const origin = c.req.header("Origin");
  const allowed = c.env.ALLOWED_ORIGINS.split(",").map((item) => item.trim());
  if (origin && !allowed.includes(origin)) return c.json({ error: "Origin not allowed" }, 403);

  const body = BodySchema.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return c.json({ error: "Expected { path: '/some/page' }" }, 400);

  const userAgent = c.req.header("User-Agent") ?? "";
  // "Do Not Track" and Global Privacy Control are honoured: no count, but they still get the numbers.
  const optedOut = c.req.header("DNT") === "1" || c.req.header("Sec-GPC") === "1";

  if (!optedOut && !isBot(userAgent)) {
    const ip = c.req.header("CF-Connecting-IP") ?? "unknown";
    await recordVisit(c.env.DB, c.env.HASH_SECRET, { path: body.data.path, ip, userAgent });
  }

  const response: PulseResponse = { insights: await readInsights(c.env.DB) };
  return c.json(response);
});
