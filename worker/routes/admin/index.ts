import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { Baseline, MeResponse } from "../../../shared/admin";
import type { Env } from "../../env";
import { adminMode, authenticate, type Owner } from "../../lib/auth";
import { readBaseline } from "../../lib/baseline";
import { knownDevice, rememberDevice } from "../../lib/device";
import { checkCredentials, clientKey, forgetAttempts, reserveAttempt } from "../../lib/login";
import { clearSessionCookie, createSession, endAllSessions, endSession } from "../../lib/session";
import { drafts } from "./drafts";
import { insights } from "./insights";
import { media } from "./media";
import { appPage, loginPage } from "./pages";
import { publish } from "./publish";

export type AdminApp = { Bindings: Env; Variables: { owner: Owner } };

// Room for a 1 MB image sent as base64 inside JSON. Text files have a much smaller cap of their own.
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const MAX_LOGIN_BYTES = 4 * 1024;
const WRONG_LOGIN = "Wrong username or password.";
const TOO_MANY = "Too many attempts. Try again later.";
// The admin's built files, in out/_admin. Requests for that folder never reach it (see worker/index.ts).
const ASSET_NAME = /^[A-Za-z0-9_-][A-Za-z0-9._-]*\.(js|css)$/;

/**
 * Everything the admin has. worker/index.ts hands it a request only when the admin is turned on
 * and the address contains the secret ADMIN_SLUG, with that prefix removed: "/" is the page,
 * "/drafts" the drafts API, and so on.
 */
export const admin = new Hono<AdminApp>();

// Nothing here may be cached or indexed, and its address is never sent to another site as a Referer.
admin.use("*", async (c, next) => {
  await next();
  c.res.headers.set("Cache-Control", "no-store");
  c.res.headers.set("X-Robots-Tag", "noindex, nofollow");
  c.res.headers.set("Referrer-Policy", "same-origin");
});

const isSameOrigin = (request: Request) => request.headers.get("Origin") === new URL(request.url).origin;
const usesPassword = (env: Env, url: string) => adminMode(env, url) === "password";

// The page: the admin app for the owner, the sign-in form for anyone else who knows the address.
admin.get("/", async (c) => {
  if (await authenticate(c.req.raw, c.env)) return appPage();
  if (usesPassword(c.env, c.req.url)) return loginPage({ askForCode: Boolean(c.env.ADMIN_TOTP_SECRET) });
  return c.json({ error: "Sign in required" }, 401);
});

// Sign in. Wrong username, wrong password and wrong code all get the same answer, after the same work.
admin.post("/login", bodyLimit({ maxSize: MAX_LOGIN_BYTES }), async (c) => {
  if (!usesPassword(c.env, c.req.url)) return c.notFound();
  if (!isSameOrigin(c.req.raw)) return c.json({ error: "Origin not allowed" }, 403);

  const askForCode = Boolean(c.env.ADMIN_TOTP_SECRET);
  const refuse = (error: string, status: number) => loginPage({ askForCode, error, status });

  const ip = c.req.header("CF-Connecting-IP") ?? "unknown";
  // A cheap first limit, before the database is touched.
  if (!(await c.env.ADMIN_LIMIT.limit({ key: `login:${ip}` })).success) return refuse(TOO_MANY, 429);

  const client = await clientKey(c.env.SESSION_SECRET!, ip);
  const device = await knownDevice(c.req.raw, c.env.DB, c.env.SESSION_SECRET!);
  // While locked out, nothing is checked at all, so not even the right password gets an answer.
  if (!(await reserveAttempt(c.env.DB, client, device))) return refuse(TOO_MANY, 429);

  const form = await c.req.parseBody().catch(() => ({}) as Record<string, unknown>);
  const field = (name: string) => (typeof form[name] === "string" ? form[name] : "");
  const signedIn = await checkCredentials(
    c.env.DB,
    {
      username: c.env.ADMIN_USERNAME!,
      passwordHash: c.env.ADMIN_PASSWORD_HASH!,
      pepper: c.env.ADMIN_PEPPER!,
      compareKey: c.env.SESSION_SECRET!,
      totpSecret: c.env.ADMIN_TOTP_SECRET || undefined,
    },
    { username: field("username"), password: field("password"), code: field("code") },
  );
  if (!signedIn) return refuse(WRONG_LOGIN, 401);

  await forgetAttempts(c.env.DB, client, device);
  c.header("Set-Cookie", await createSession(c.env.DB, c.env.SESSION_SECRET!));
  if (!device) c.header("Set-Cookie", await rememberDevice(c.env.DB, c.env.SESSION_SECRET!), { append: true });
  // Back to the page, which now shows the admin. Relative, so the address is never written here.
  return c.redirect("./", 303);
});

// From here on, only the owner.
admin.use("*", async (c, next) => {
  const owner = await authenticate(c.req.raw, c.env);
  if (!owner) return c.json({ error: "Sign in required" }, 401);
  c.set("owner", owner);
  await next();
});

// Every change must come from the admin page itself: its own Origin, JSON, and a header that a
// plain HTML form or another site's request can't add.
admin.use("*", async (c, next) => {
  if (c.req.method === "GET" || c.req.method === "HEAD") return next();

  if (!isSameOrigin(c.req.raw)) return c.json({ error: "Origin not allowed" }, 403);
  if (c.req.header("X-Admin") !== "1") return c.json({ error: "Missing X-Admin header" }, 403);
  if (!c.req.header("Content-Type")?.toLowerCase().startsWith("application/json")) {
    return c.json({ error: "Content-Type must be application/json" }, 415);
  }

  const { success } = await c.env.ADMIN_LIMIT.limit({ key: "admin" });
  if (!success) return c.json({ error: "Too many requests" }, 429);

  return bodyLimit({ maxSize: MAX_BODY_BYTES, onError: (c) => c.json({ error: "Request too large" }, 413) })(c, next);
});

admin.get("/me", (c) => c.json<MeResponse>({ name: c.get("owner").name, mode: adminMode(c.env, c.req.url)! }));

// Sign out of this browser, or with ?everywhere=1 of every browser.
admin.post("/logout", async (c) => {
  if (usesPassword(c.env, c.req.url)) {
    if (c.req.query("everywhere")) await endAllSessions(c.env.DB);
    else await endSession(c.req.raw, c.env.DB, c.env.SESSION_SECRET!);
    c.header("Set-Cookie", clearSessionCookie);
  }
  return c.json({ ok: true });
});

// The published content: the build's snapshot, brought up to date with anything published since.
admin.get("/baseline", async (c) => {
  const baseline = await readBaseline(c.env, c.req.url);
  return baseline ? c.json<Baseline>(baseline) : c.notFound();
});

// The admin app's script and styles, read from the private folder.
admin.get("/assets/:file", async (c) => {
  const file = c.req.param("file");
  if (!ASSET_NAME.test(file)) return c.notFound();
  const asset = await c.env.ASSETS.fetch(new URL(`/_admin/${file}`, c.req.url));
  if (!asset.ok) return c.notFound();
  return new Response(asset.body, { headers: { "Content-Type": asset.headers.get("Content-Type") ?? "application/octet-stream" } });
});

admin.route("/drafts", drafts);
admin.route("/insights", insights);
admin.route("/media", media);
admin.route("/publish", publish);

admin.notFound((c) => c.json({ error: "Not found" }, 404));
admin.onError((error, c) => {
  console.error(error);
  return c.json({ error: "Something went wrong" }, 500);
});
