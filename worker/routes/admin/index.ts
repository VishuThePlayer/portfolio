import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { Env } from "../../env";
import type { MeResponse } from "../../../shared/admin";
import { adminMode, authenticate, type Owner } from "../../lib/auth";
import { drafts } from "./drafts";

export type AdminApp = { Bindings: Env; Variables: { owner: Owner } };

// Room for a 1 MB image sent as base64 inside JSON. Text files have a much smaller cap of their own.
const MAX_BODY_BYTES = 2 * 1024 * 1024;

export const admin = new Hono<AdminApp>();

// Nothing an admin route returns may be kept by a browser or a cache.
admin.use("*", async (c, next) => {
  await next();
  c.res.headers.set("Cache-Control", "no-store");
});

admin.use("*", async (c, next) => {
  const owner = await authenticate(c.req.raw, c.env);
  if (!owner) return c.json({ error: "Sign in required" }, 401);
  c.set("owner", owner);
  await next();
});

// Every change must come from the admin page itself: an allowed Origin, JSON, and a header that
// a plain HTML form or a cross-site request can't add.
admin.use("*", async (c, next) => {
  if (c.req.method === "GET" || c.req.method === "HEAD") return next();

  const origin = c.req.header("Origin");
  const allowed = c.env.ALLOWED_ORIGINS.split(",").map((item) => item.trim());
  if (!origin || !allowed.includes(origin)) return c.json({ error: "Origin not allowed" }, 403);
  if (c.req.header("X-Admin") !== "1") return c.json({ error: "Missing X-Admin header" }, 403);
  if (!c.req.header("Content-Type")?.toLowerCase().startsWith("application/json")) {
    return c.json({ error: "Content-Type must be application/json" }, 415);
  }

  const { success } = await c.env.ADMIN_LIMIT.limit({ key: c.get("owner").email });
  if (!success) return c.json({ error: "Too many requests" }, 429);

  return bodyLimit({ maxSize: MAX_BODY_BYTES, onError: (c) => c.json({ error: "Request too large" }, 413) })(c, next);
});

admin.get("/me", (c) => c.json<MeResponse>({ email: c.get("owner").email, mode: adminMode(c.env, c.req.url)! }));
admin.route("/drafts", drafts);
