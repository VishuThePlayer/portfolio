import { describe, expect, it } from "vitest";
import { call, testEnv, writeHeaders } from "../../test/env";

const routes = ["/api/admin", "/api/admin/me", "/api/admin/drafts", "/api/admin/media", "/api/admin/publish", "/api/admin/anything/else"];
const methods = ["GET", "POST", "PUT", "DELETE", "OPTIONS"];
const everyRequest = routes.flatMap((route) => methods.map((method) => [method, route] as const));

describe("admin API when it is not turned on", () => {
  it.each(everyRequest)("%s %s is a 404", async (method, route) => {
    const init = { method, headers: writeHeaders, body: method === "GET" || method === "OPTIONS" ? undefined : "{}" };
    expect((await call(testEnv(), route, init)).status).toBe(404);
    // What production looks like if "dev" were ever set there by mistake.
    expect((await call(testEnv({ ADMIN_AUTH: "dev" }), route, init, "https://vishuu.com")).status).toBe(404);
    // Access chosen, but its settings are missing.
    expect((await call(testEnv({ ADMIN_AUTH: "access" }), route, init, "https://vishuu.com")).status).toBe(404);
  });
});

describe("admin API with Cloudflare Access", () => {
  const env = testEnv({
    ADMIN_AUTH: "access",
    ACCESS_TEAM_DOMAIN: "team.cloudflareaccess.com",
    ACCESS_AUD: "audience-tag",
    OWNER_EMAIL: "owner@example.com",
  });

  it("refuses a request without an Access token", async () => {
    const response = await call(env, "/api/admin/me", undefined, "https://vishuu.com");
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});

describe("admin API in dev mode on localhost", () => {
  const env = testEnv({ ADMIN_AUTH: "dev" });

  it("says who is signed in, and is never cached", async () => {
    const response = await call(env, "/api/admin/me");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ email: "dev@localhost", mode: "dev" });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("answers the browser's preflight for the admin page's origin", async () => {
    const response = await call(env, "/api/admin/drafts", {
      method: "OPTIONS",
      headers: { Origin: "http://localhost:3000", "Access-Control-Request-Method": "PUT", "Access-Control-Request-Headers": "content-type,x-admin" },
    });
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("http://localhost:3000");
    expect(response.headers.get("Access-Control-Allow-Methods")).toContain("PUT");
    expect(response.headers.get("Access-Control-Allow-Headers")).toContain("X-Admin");
  });

  it.each([
    ["no Origin", { Origin: undefined }, 403],
    ["another site's Origin", { Origin: "https://evil.example" }, 403],
    ["no X-Admin header", { "X-Admin": undefined }, 403],
    ["a form's content type", { "Content-Type": "application/x-www-form-urlencoded" }, 415],
  ])("refuses a change with %s", async (_name, change, status) => {
    const headers = Object.fromEntries(Object.entries({ ...writeHeaders, ...change }).filter(([, value]) => value !== undefined)) as Record<string, string>;
    const response = await call(env, "/api/admin/drafts", { method: "PUT", headers, body: "{}" });
    expect(response.status).toBe(status);
  });

  it("refuses changes over the rate limit", async () => {
    const limited = testEnv({ ADMIN_AUTH: "dev", ADMIN_LIMIT: { limit: async () => ({ success: false }) } as unknown as RateLimit });
    const response = await call(limited, "/api/admin/drafts", { method: "PUT", headers: writeHeaders, body: "{}" });
    expect(response.status).toBe(429);
  });
});
