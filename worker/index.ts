import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import type { Env } from "./env";
import { pruneVisitorHashes } from "./lib/analytics";
import { adminMode } from "./lib/auth";
import { refreshCodingStats } from "./lib/github-stats";
import { pruneAttempts } from "./lib/login";
import { pruneMessages } from "./lib/messages";
import { pruneSessions } from "./lib/session";
import { secretsMatch } from "../shared/password";
import { admin } from "./routes/admin";
import { contact } from "./routes/contact";
import { insights } from "./routes/insights";
import { pulse } from "./routes/pulse";

// The site's backend. Cloudflare serves the static pages itself and sends only /api/* requests here.
const app = new Hono<{ Bindings: Env }>();

// public/_headers only covers static files. The local dev site reads the API cross-origin, hence the policy.
// "same-origin" rather than the stricter default: with "no-referrer" a browser sends "Origin: null" when
// the admin's sign-in form is posted, and the form's origin check could never pass.
app.use("/api/*", secureHeaders({ crossOriginResourcePolicy: "cross-origin", referrerPolicy: "same-origin" }));

// Browsers on other origins (the local dev site on :3000) need CORS; the production site is same-origin.
app.use("/api/*", (c, next) => {
  const allowed = c.env.ALLOWED_ORIGINS.split(",").map((origin) => origin.trim());
  return cors({
    origin: (origin) => (allowed.includes(origin) ? origin : null),
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type"],
  })(c, next);
});

app.get("/api/health", (c) => c.json({ ok: true }));
app.route("/api/pulse", pulse);
app.route("/api/insights", insights);
app.route("/api/contact", contact);

// The admin lives at /api/<ADMIN_SLUG>/, an address only the owner knows. It is under /api/ because
// those are the requests Cloudflare sends to the Worker. A wrong or missing slug falls through to
// the same 404 as any unknown address, so the admin can't be told apart from nothing.
app.all("/api/:slug/*", async (c, next) => {
  const slug = c.req.param("slug");
  if (!adminMode(c.env, c.req.url) || !(await secretsMatch("admin-slug", slug, c.env.ADMIN_SLUG!))) return next();

  const url = new URL(c.req.url);
  const rest = url.pathname.slice(`/api/${slug}`.length);
  // The page's links are relative, so it needs its trailing slash.
  if (rest === "") return c.redirect(`${url.pathname}/`, 308);
  url.pathname = rest;
  return admin.fetch(new Request(url, c.req.raw), c.env, c.executionCtx);
});

// The admin's built files sit in out/_admin, and wrangler.jsonc sends requests for that folder
// here instead of serving them. Asked for directly they don't exist; the admin reads them itself
// for a signed-in owner. Answering with a missing page gives the site's normal 404.
app.all("/_admin/*", (c) => c.env.ASSETS.fetch(new URL("/_admin-is-not-public", c.req.url)));

app.notFound((c) => c.json({ error: "Not found" }, 404));
app.onError((error, c) => {
  // Errors raised on purpose, such as an oversized body, keep their own status.
  if (error instanceof HTTPException) return error.getResponse();
  console.error(error);
  return c.json({ error: "Something went wrong" }, 500);
});

export default {
  fetch: app.fetch,
  scheduled: (_event, env, ctx) =>
    ctx.waitUntil(
      Promise.all([pruneVisitorHashes(env.DB), pruneSessions(env.DB), pruneAttempts(env.DB), pruneMessages(env.DB), refreshCodingStats(env)]),
    ),
} satisfies ExportedHandler<Env>;
