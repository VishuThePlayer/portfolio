import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../../../shared/password";
import { totpCode, totpStep } from "../../../shared/totp";
import type { Env } from "../../env";
import { DEVICE_COOKIE, DEVICE_MS } from "../../lib/device";
import { LOGIN_LIMITS } from "../../lib/login";
import { SESSION_COOKIE, SESSION_MS } from "../../lib/session";
import { createTestDb } from "../../test/node.mjs";
import { ADMIN, call, testEnv, writeHeaders } from "../../test/env";

// Made-up values for these tests only.
const USERNAME = "example-user";
const PASSWORD = "example-password";
const PEPPER = "test-pepper-".padEnd(40, "x");
const SESSION_SECRET = "test-session-secret-".padEnd(40, "x");
const TOTP_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
const SITE = "https://vishuu.com";

let passwordHash: string;
let env: Env;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD, PEPPER, 1000);
});

const passwordEnv = (overrides: Partial<Env> = {}) =>
  testEnv({
    ADMIN_AUTH: "password",
    ADMIN_USERNAME: USERNAME,
    ADMIN_PASSWORD_HASH: passwordHash,
    ADMIN_PEPPER: PEPPER,
    SESSION_SECRET,
    DB: createTestDb(),
    ...overrides,
  });

beforeEach(() => {
  env = passwordEnv();
});

type LoginOptions = { username?: string; password?: string; code?: string; ip?: string; origin?: string | null; cookie?: string; on?: Env };

function login({ username = USERNAME, password = PASSWORD, code, ip = "203.0.113.1", origin = SITE, cookie, on = env }: LoginOptions = {}) {
  const form = new URLSearchParams({ username, password, ...(code === undefined ? {} : { code }) });
  const headers: Record<string, string> = { "Content-Type": "application/x-www-form-urlencoded", "CF-Connecting-IP": ip };
  if (origin) headers.Origin = origin;
  if (cookie) headers.Cookie = cookie;
  return call(on, `${ADMIN}/login`, { method: "POST", headers, body: form.toString() }, SITE);
}

/** The "name=value" part of the session cookie a successful login set. */
const sessionOf = (response: Response) => (response.headers.get("Set-Cookie") ?? "").split(";")[0];
/** The "name=value" part of the cookie that remembers the browser. */
const deviceOf = (response: Response) => (response.headers.getSetCookie().find((cookie) => cookie.startsWith(`${DEVICE_COOKIE}=`)) ?? "").split(";")[0];
const get = (path: string, cookie?: string, on = env) => call(on, `${ADMIN}${path}`, { headers: cookie ? { Cookie: cookie } : {} }, SITE);

describe("signing in with a password", () => {
  it("shows a sign-in form to anyone who knows the address, and nothing else", async () => {
    const page = await get("/");
    expect(page.status).toBe(200);
    const html = await page.text();
    expect(html).toContain('name="password"');
    expect(html).not.toContain('name="code"');
    expect(html).not.toContain("<script");
    expect(page.headers.get("Cache-Control")).toBe("no-store");
    expect(page.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    // Not "no-referrer": that makes browsers post the form with "Origin: null", which the origin check refuses.
    expect(page.headers.get("Referrer-Policy")).toBe("same-origin");

    for (const route of ["/me", "/drafts", "/assets/app.js", "/assets/content.json"]) {
      expect((await get(route)).status).toBe(401);
    }
  });

  it.each(["ADMIN_USERNAME", "ADMIN_PASSWORD_HASH", "ADMIN_PEPPER", "SESSION_SECRET", "ADMIN_SLUG"] as const)("does not exist while %s is unset", async (secret) => {
    const incomplete = passwordEnv({ [secret]: undefined });
    expect((await get("/", undefined, incomplete)).status).toBe(404);
    expect((await login({ on: incomplete })).status).toBe(404);
  });

  it("does not exist with a malformed hash, a short secret or a broken one-time code secret", async () => {
    for (const broken of [{ ADMIN_PASSWORD_HASH: PASSWORD }, { SESSION_SECRET: "short" }, { ADMIN_PEPPER: "short" }, { ADMIN_TOTP_SECRET: "not base32!" }]) {
      expect((await get("/", undefined, passwordEnv(broken))).status).toBe(404);
    }
  });

  it("gives a session cookie that scripts and other sites can't use", async () => {
    const response = await login();
    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("./");

    const cookie = response.headers.get("Set-Cookie")!;
    expect(cookie).toMatch(new RegExp(`^${SESSION_COOKIE}=[A-Za-z0-9_-]{43}\\.[A-Za-z0-9_-]{43}; `));
    for (const attribute of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/", `Max-Age=${SESSION_MS / 1000}`]) {
      expect(cookie).toContain(attribute);
    }

    expect((await get("/me", sessionOf(response))).status).toBe(200);
    expect(await (await get("/", sessionOf(response))).text()).toContain("assets/app.js");
  });

  it("answers a wrong username and a wrong password identically", async () => {
    const wrongUser = await login({ username: "someone-else", ip: "203.0.113.2" });
    const wrongPassword = await login({ password: "wrong", ip: "203.0.113.3" });
    const bothWrong = await login({ username: "", password: "", ip: "203.0.113.4" });

    expect(wrongUser.status).toBe(401);
    expect(wrongPassword.status).toBe(401);
    const body = await wrongUser.text();
    expect(body).toContain("Wrong username or password.");
    expect(await wrongPassword.text()).toBe(body);
    expect(await bothWrong.text()).toBe(body);
    expect(wrongUser.headers.get("Set-Cookie")).toBeNull();
    expect([...wrongUser.headers.keys()].sort()).toEqual([...wrongPassword.headers.keys()].sort());
  });

  it("refuses a sign-in posted from another site", async () => {
    expect((await login({ origin: "https://evil.example" })).status).toBe(403);
    expect((await login({ origin: null })).status).toBe(403);
  });

  it("refuses cookies that are forged, altered or signed with another secret", async () => {
    const good = sessionOf(await login());
    const [name, value] = good.split("=");
    const [id, signature] = value.split(".");
    const flipped = signature.slice(0, -1) + (signature.endsWith("A") ? "B" : "A");

    for (const cookie of [`${name}=${id}.${flipped}`, `${name}=${id}`, `${name}=${id}.`, `${name}=.${signature}`, `${name}=${"A".repeat(43)}.${signature}`, `${name}=`, "other=1"]) {
      expect((await get("/me", cookie)).status).toBe(401);
    }
    // The same database, but a different signing secret: every old cookie stops working.
    expect((await get("/me", good, { ...env, SESSION_SECRET: "another-secret-".padEnd(40, "x") })).status).toBe(401);
    expect((await get("/me", good)).status).toBe(200);
  });

  it("ends a session on sign-out, on the server", async () => {
    const first = sessionOf(await login());
    const second = sessionOf(await login());
    const post = (path: string, cookie: string) => call(env, `${ADMIN}${path}`, { method: "POST", headers: { ...writeHeaders, Origin: SITE, Cookie: cookie }, body: "{}" }, SITE);

    const signedOut = await post("/logout", first);
    expect(signedOut.status).toBe(200);
    expect(signedOut.headers.get("Set-Cookie")).toContain("Max-Age=0");
    // The old cookie is dead even if someone kept a copy; the other browser is still in.
    expect((await get("/me", first)).status).toBe(401);
    expect((await get("/me", second)).status).toBe(200);

    const third = sessionOf(await login());
    await post("/logout?everywhere=1", third);
    expect((await get("/me", second)).status).toBe(401);
    expect((await get("/me", third)).status).toBe(401);
  });

  it("ends a session when it expires", async () => {
    const cookie = sessionOf(await login());
    await env.DB.prepare("UPDATE admin_sessions SET expires_at = ?").bind(Date.now() - 1).run();
    expect((await get("/me", cookie)).status).toBe(401);
  });

  it("needs a session for changes, and still checks where they come from", async () => {
    const cookie = sessionOf(await login());
    const put = (headers: Record<string, string>) => call(env, `${ADMIN}/drafts`, { method: "PUT", headers, body: "{}" }, SITE);
    expect((await put({ ...writeHeaders, Origin: SITE })).status).toBe(401);
    expect((await put({ ...writeHeaders, Origin: "https://evil.example", Cookie: cookie })).status).toBe(403);
    expect((await put({ ...writeHeaders, Origin: SITE, Cookie: cookie })).status).toBe(400);
  });
});

describe("guessing the password", () => {
  const { perClient, perHour, perDay } = LOGIN_LIMITS;

  it("locks an address out after a few failures, even for the right password", async () => {
    for (let attempt = 0; attempt < perClient.max; attempt++) {
      expect((await login({ password: `guess-${attempt}` })).status).toBe(401);
    }
    const locked = await login();
    expect(locked.status).toBe(429);
    expect(locked.headers.get("Set-Cookie")).toBeNull();
    expect(await locked.text()).toContain("Too many attempts");
    // Someone else is not affected.
    expect((await login({ ip: "203.0.113.9" })).status).toBe(303);
  });

  it("lets the address back in once the window has passed", async () => {
    for (let attempt = 0; attempt < perClient.max; attempt++) await login({ password: "guess" });
    await env.DB.prepare("UPDATE login_attempts SET at = at - ?").bind(perClient.windowMs + 1000).run();
    expect((await login()).status).toBe(303);
  });

  it("forgets an address's slips after it signs in", async () => {
    for (let attempt = 0; attempt < perClient.max - 1; attempt++) await login({ password: "typo" });
    expect((await login()).status).toBe(303);
    for (let attempt = 0; attempt < perClient.max - 1; attempt++) {
      expect((await login({ password: "typo" })).status).toBe(401);
    }
  });

  it("locks sign-in for everyone when guesses come from many addresses", async () => {
    for (let attempt = 0; attempt < perHour.max; attempt++) {
      expect((await login({ password: "guess", ip: `198.51.100.${attempt}` })).status).toBe(401);
    }
    expect((await login({ ip: "203.0.113.50" })).status).toBe(429);
  });

  it("caps guesses per day however slowly they come", async () => {
    const insert = env.DB.prepare("INSERT INTO login_attempts (at, client) VALUES (?, ?)");
    // Spread over the day so the hourly limit is never reached.
    for (let attempt = 0; attempt < perDay.max; attempt++) {
      await insert.bind(Date.now() - perHour.windowMs - attempt * 60_000, `client-${attempt}`).run();
    }
    expect((await login()).status).toBe(429);
  });

  it("counts attempts sent at the same moment", async () => {
    const burst = await Promise.all(Array.from({ length: 12 }, (_, index) => login({ password: `guess-${index}` })));
    expect(burst.filter((response) => response.status === 401)).toHaveLength(perClient.max);
    expect(burst.filter((response) => response.status === 429)).toHaveLength(12 - perClient.max);
  });

  it("stores a hash of the address, not the address", async () => {
    await login({ password: "guess", ip: "203.0.113.77" });
    const { results } = await env.DB.prepare("SELECT client FROM login_attempts").all<{ client: string }>();
    expect(results).toHaveLength(1);
    expect(results[0].client).not.toContain("203.0.113.77");
  });

  it("stops at the rate limiter before doing any work", async () => {
    const limited = passwordEnv({ ADMIN_LIMIT: { limit: async () => ({ success: false }) } as unknown as RateLimit });
    expect((await login({ on: limited })).status).toBe(429);
    expect(await limited.DB.prepare("SELECT COUNT(*) AS count FROM login_attempts").first()).toEqual({ count: 0 });
  });
});

describe("a browser that has signed in before", () => {
  const { perClient, perHour, perDay } = LOGIN_LIMITS;
  const strangersFail = async (count: number) => {
    for (let attempt = 0; attempt < count; attempt++) await login({ password: "guess", ip: `198.51.100.${attempt}` });
  };

  it("is remembered with a cookie that scripts and other sites can't use", async () => {
    const cookie = (await login()).headers.getSetCookie().find((each) => each.startsWith(DEVICE_COOKIE))!;
    expect(cookie).toMatch(new RegExp(`^${DEVICE_COOKIE}=[A-Za-z0-9_-]{43}\\.[A-Za-z0-9_-]{43}; `));
    for (const attribute of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/", `Max-Age=${DEVICE_MS / 1000}`]) {
      expect(cookie).toContain(attribute);
    }
    // A failed sign-in is not remembered.
    expect((await login({ password: "wrong", ip: "203.0.113.2" })).headers.getSetCookie()).toEqual([]);
  });

  it("is not signed in by that cookie", async () => {
    const device = deviceOf(await login());
    expect((await get("/me", device)).status).toBe(401);
    expect((await get("/me", device.replace(DEVICE_COOKIE, SESSION_COOKIE))).status).toBe(401);
  });

  it("can still sign in while strangers have locked sign-in for everyone else", async () => {
    const device = deviceOf(await login());
    await strangersFail(perHour.max);
    expect((await login({ ip: "203.0.113.50" })).status).toBe(429);

    const response = await login({ cookie: device });
    expect(response.status).toBe(303);
    // Already remembered, so no second cookie.
    expect(deviceOf(response)).toBe("");
    // Its sign-in clears nothing of the strangers' count.
    expect((await login({ ip: "203.0.113.50" })).status).toBe(429);
  });

  it("is not locked out by failures from its own address", async () => {
    const device = deviceOf(await login());
    for (let attempt = 0; attempt < perClient.max; attempt++) await login({ password: "guess" });
    expect((await login()).status).toBe(429);
    expect((await login({ cookie: device })).status).toBe(303);
  });

  it("gets no more guesses than anyone else, whatever address they come from", async () => {
    const device = deviceOf(await login());
    for (let attempt = 0; attempt < perClient.max; attempt++) {
      expect((await login({ password: `guess-${attempt}`, cookie: device, ip: `198.51.100.${attempt}` })).status).toBe(401);
    }
    expect((await login({ cookie: device })).status).toBe(429);
    // Its failures are its own: strangers still have their full count.
    expect((await login({ ip: "203.0.113.9" })).status).toBe(303);
  });

  it("is capped per day however slowly its guesses come", async () => {
    const device = deviceOf(await login());
    const { device: stored } = (await env.DB.prepare("SELECT id_hash AS device FROM admin_devices").first<{ device: string }>())!;
    const insert = env.DB.prepare("INSERT INTO login_attempts (at, client, device) VALUES (?, ?, ?)");
    for (let attempt = 0; attempt < perDay.max; attempt++) {
      await insert.bind(Date.now() - perHour.windowMs - attempt * 60_000, `client-${attempt}`, stored).run();
    }
    expect((await login({ cookie: device })).status).toBe(429);
  });

  it("counts as a stranger with a forged, foreign or expired cookie", async () => {
    const device = deviceOf(await login());
    const [name, value] = device.split("=");
    const [id, signature] = value.split(".");
    const session = sessionOf(await login({ cookie: device }));
    await strangersFail(perHour.max);

    const flipped = signature.slice(0, -1) + (signature.endsWith("A") ? "B" : "A");
    // The last one is a real session cookie under the device cookie's name.
    for (const cookie of [`${name}=${id}.${flipped}`, `${name}=${id}`, `${name}=${session.split("=")[1]}`]) {
      expect((await login({ cookie })).status).toBe(429);
    }
    await env.DB.prepare("UPDATE admin_devices SET expires_at = ?").bind(Date.now() - 1).run();
    expect((await login({ cookie: device })).status).toBe(429);
  });
});

describe("one-time codes", () => {
  const currentCode = (offset = 0) => totpCode(TOTP_SECRET, totpStep(Date.now()) + offset);

  beforeEach(() => {
    env = passwordEnv({ ADMIN_TOTP_SECRET: TOTP_SECRET });
  });

  it("asks for the code on the form", async () => {
    expect(await (await get("/")).text()).toContain('name="code"');
  });

  it("needs the right code as well as the right password", async () => {
    const noCode = await login({ ip: "203.0.113.2" });
    const wrongCode = await login({ code: "000000", ip: "203.0.113.3" });
    const wrongPassword = await login({ password: "wrong", code: await currentCode(), ip: "203.0.113.4" });
    expect([noCode.status, wrongCode.status, wrongPassword.status]).toEqual([401, 401, 401]);
    expect(await wrongCode.text()).toBe(await wrongPassword.text());

    expect((await login({ code: await currentCode() })).status).toBe(303);
  });

  it("accepts each code once", async () => {
    const code = await currentCode();
    expect((await login({ code })).status).toBe(303);
    expect((await login({ code })).status).toBe(401);
    // An older code is refused too; the next one works.
    expect((await login({ code: await currentCode(-1) })).status).toBe(401);
    expect((await login({ code: await currentCode(1) })).status).toBe(303);
  });
});
