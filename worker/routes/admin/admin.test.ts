import { describe, expect, it } from "vitest";
import type { Env } from "../../env";
import { ADMIN, call, SLUG, testEnv, writeHeaders } from "../../test/env";

const routes = ["", "/", "/me", "/baseline", "/drafts", "/insights", "/media", "/publish", "/login", "/logout", "/assets/app.js", "/anything/else"];
const methods = ["GET", "POST", "PUT", "DELETE", "OPTIONS"];
const everyRequest = routes.flatMap((route) => methods.map((method) => [method, route] as const));

const UNKNOWN = "/api/no-such-thing-0123456789";

async function expectNothingThere(env: Env, path: string, init: RequestInit, base?: string) {
  const [response, unknown] = await Promise.all([call(env, path, init, base), call(env, UNKNOWN, init, base)]);
  // Indistinguishable from an address that never existed. For everything but a CORS preflight,
  // which the API answers the same way for any address at all, that means a 404.
  expect(response.status).toBe(init.method === "OPTIONS" ? 204 : 404);
  expect(response.status).toBe(unknown.status);
  expect(await response.text()).toBe(await unknown.text());
  expect([...response.headers.keys()].sort()).toEqual([...unknown.headers.keys()].sort());
  expect(response.headers.get("Set-Cookie")).toBeNull();
}

describe("the admin when it is not turned on", () => {
  const passwordWithoutSecrets = testEnv({ ADMIN_AUTH: "password" });
  const accessWithoutSettings = testEnv({ ADMIN_AUTH: "access" });
  const devOnARealHost = testEnv({ ADMIN_AUTH: "dev" });
  const noSlug = testEnv({ ADMIN_AUTH: "dev", ADMIN_SLUG: undefined });

  it.each(everyRequest)("%s <admin>%s is not there", async (method, route) => {
    const init = { method, headers: writeHeaders, body: method === "GET" || method === "OPTIONS" ? undefined : "{}" };
    await expectNothingThere(testEnv(), `${ADMIN}${route}`, init);
    await expectNothingThere(passwordWithoutSecrets, `${ADMIN}${route}`, init, "https://vishuu.com");
    await expectNothingThere(accessWithoutSettings, `${ADMIN}${route}`, init, "https://vishuu.com");
    await expectNothingThere(devOnARealHost, `${ADMIN}${route}`, init, "https://vishuu.com");
    await expectNothingThere(noSlug, `/api/undefined${route}`, init);
  });
});

describe("the admin's address", () => {
  const env = testEnv({ ADMIN_AUTH: "dev" });

  it.each(["/api/admin", "/api/admin/", "/api/admin/me", `/api/${SLUG}x/me`, `/api/${SLUG.slice(0, -1)}/me`, `/api/${SLUG.toUpperCase()}/me`])(
    "%s is a 404 when the slug is something else",
    async (path) => {
      await expectNothingThere(env, path, {});
    },
  );

  it("adds the trailing slash the page's relative links need", async () => {
    const response = await call(env, ADMIN);
    expect(response.status).toBe(308);
    expect(response.headers.get("Location")).toBe(`${ADMIN}/`);
  });

  it("never hands out the private files directly", async () => {
    const assets = { fetch: async (url: URL) => new Response(url.pathname.startsWith("/_admin/") ? "secret" : "not found page", { status: url.pathname.startsWith("/_admin/") ? 200 : 404 }) };
    const withAssets = testEnv({ ADMIN_AUTH: "dev", ASSETS: assets as unknown as Fetcher });
    for (const path of ["/_admin/app.js", "/_admin/content.json", "/_admin/"]) {
      const response = await call(withAssets, path);
      expect(response.status).toBe(404);
      expect(await response.text()).toBe("not found page");
    }
    const viaAdmin = await call(withAssets, `${ADMIN}/assets/app.js`);
    expect(await viaAdmin.text()).toBe("secret");
    expect((await call(withAssets, `${ADMIN}/assets/..%2Fapp.js`)).status).toBe(404);
    expect((await call(withAssets, `${ADMIN}/assets/index.html`)).status).toBe(404);
    // The content snapshot is read through /baseline, never as a file.
    expect((await call(withAssets, `${ADMIN}/assets/content.json`)).status).toBe(404);
  });
});

describe("the admin with Cloudflare Access", () => {
  const env = testEnv({
    ADMIN_AUTH: "access",
    ACCESS_TEAM_DOMAIN: "team.cloudflareaccess.com",
    ACCESS_AUD: "audience-tag",
    OWNER_EMAIL: "owner@example.com",
  });

  it.each(["/", "/me", "/drafts", "/assets/app.js"])("refuses %s without an Access token", async (route) => {
    const response = await call(env, `${ADMIN}${route}`, undefined, "https://vishuu.com");
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});

describe("the admin in dev mode on localhost", () => {
  const env = testEnv({ ADMIN_AUTH: "dev" });

  it("says who is signed in, and is never cached, indexed or referred from", async () => {
    const response = await call(env, `${ADMIN}/me`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ name: "dev@localhost", mode: "dev" });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(response.headers.get("Referrer-Policy")).toBe("same-origin");
  });

  it("serves the app page, which names no address", async () => {
    const response = await call(env, `${ADMIN}/`);
    expect(response.status).toBe(200);
    const page = await response.text();
    expect(page).toContain('src="assets/app.js"');
    expect(page).not.toContain(SLUG);
  });

  it("does not let other sites call it", async () => {
    const response = await call(env, `${ADMIN}/drafts`, {
      method: "OPTIONS",
      headers: { Origin: "http://localhost:3000", "Access-Control-Request-Method": "PUT", "Access-Control-Request-Headers": "content-type,x-admin" },
    });
    expect(response.headers.get("Access-Control-Allow-Methods") ?? "").not.toContain("PUT");
    expect(response.headers.get("Access-Control-Allow-Headers") ?? "").not.toContain("X-Admin");
  });

  it.each([
    ["no Origin", { Origin: undefined }, 403],
    ["another site's Origin", { Origin: "https://evil.example" }, 403],
    ["an allowed site that is not the admin itself", { Origin: "http://localhost:3000" }, 403],
    ["no X-Admin header", { "X-Admin": undefined }, 403],
    ["a form's content type", { "Content-Type": "application/x-www-form-urlencoded" }, 415],
  ])("refuses a change with %s", async (_name, change, status) => {
    const headers = Object.fromEntries(Object.entries({ ...writeHeaders, ...change }).filter(([, value]) => value !== undefined)) as Record<string, string>;
    const response = await call(env, `${ADMIN}/drafts`, { method: "PUT", headers, body: "{}" });
    expect(response.status).toBe(status);
  });

  it("refuses changes over the rate limit", async () => {
    const limited = testEnv({ ADMIN_AUTH: "dev", ADMIN_LIMIT: { limit: async () => ({ success: false }) } as unknown as RateLimit });
    const response = await call(limited, `${ADMIN}/drafts`, { method: "PUT", headers: writeHeaders, body: "{}" });
    expect(response.status).toBe(429);
  });
});
