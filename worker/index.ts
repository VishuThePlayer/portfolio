import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import type { Env } from "./env";
import { pruneVisitorHashes } from "./lib/analytics";
import { adminMode } from "./lib/auth";
import { admin } from "./routes/admin";
import { insights } from "./routes/insights";
import { pulse } from "./routes/pulse";

// The site's backend. Cloudflare serves the static pages itself and sends only /api/* requests here.
const app = new Hono<{ Bindings: Env }>();

// public/_headers only covers static files. The local dev site reads the API cross-origin, hence the policy.
app.use("/api/*", secureHeaders({ crossOriginResourcePolicy: "cross-origin" }));

// Until the owner turns the admin on, its address doesn't exist: not for any method, not even a CORS preflight.
app.use("/api/admin/*", async (c, next) => (adminMode(c.env, c.req.url) ? next() : c.notFound()));

// Browsers on other origins (the local dev site on :3000) need CORS; the production site is same-origin.
app.use("/api/*", (c, next) => {
  const allowed = c.env.ALLOWED_ORIGINS.split(",").map((origin) => origin.trim());
  return cors({
    origin: (origin) => (allowed.includes(origin) ? origin : null),
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "X-Admin"],
  })(c, next);
});

app.get("/api/health", (c) => c.json({ ok: true }));
app.route("/api/pulse", pulse);
app.route("/api/insights", insights);
app.route("/api/admin", admin);

app.notFound((c) => c.json({ error: "Not found" }, 404));
app.onError((error, c) => {
  // Errors raised on purpose, such as an oversized body, keep their own status.
  if (error instanceof HTTPException) return error.getResponse();
  console.error(error);
  return c.json({ error: "Something went wrong" }, 500);
});

export default {
  fetch: app.fetch,
  scheduled: (_event, env, ctx) => ctx.waitUntil(pruneVisitorHashes(env.DB)),
} satisfies ExportedHandler<Env>;
