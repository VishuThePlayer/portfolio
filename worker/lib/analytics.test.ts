import { describe, expect, it } from "vitest";
import { call, testEnv } from "../test/env";
import { createTestDb } from "../test/node.mjs";
import { MIN_CITY_VISITORS, readBreakdowns, readInsights, readOwnerBreakdowns, recordVisit, type Visit } from "./analytics";

const NOW = new Date("2026-12-10T12:00:00Z");
const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

const visit = (overrides: Partial<Visit> = {}): Visit => ({
  path: "/",
  ip: "1.1.1.1",
  userAgent: CHROME,
  country: "IN",
  city: "IN|Maharashtra|Pune",
  referrer: null,
  ...overrides,
});

describe("recordVisit", () => {
  it("counts a visitor's country, source, device, browser and system once a day, however many pages they view", async () => {
    const db = createTestDb();
    await recordVisit(db, "secret", visit({ referrer: "google.com" }), NOW);
    await recordVisit(db, "secret", visit({ path: "/uses", referrer: "github.com" }), NOW);
    await recordVisit(db, "secret", visit({ ip: "2.2.2.2", userAgent: IPHONE, country: "DE", city: null }), NOW);

    const insights = await readInsights(db, 7, NOW);
    expect(insights.days.at(-1)).toEqual({ date: "2026-12-10", views: 3, visitors: 2 });

    expect(await readBreakdowns(db, 7, NOW)).toEqual({
      countries: [
        { name: "DE", visitors: 1 },
        { name: "IN", visitors: 1 },
      ],
      sources: [
        { name: "Direct", visitors: 1 },
        { name: "Google", visitors: 1 },
      ],
      devices: [
        { name: "Desktop", visitors: 1 },
        { name: "Phone", visitors: 1 },
      ],
      browsers: [
        { name: "Chrome", visitors: 1 },
        { name: "Safari", visitors: 1 },
      ],
      systems: [
        { name: "Windows", visitors: 1 },
        { name: "iOS", visitors: 1 },
      ],
    });
  });

  it("adds up days, most visitors first, and leaves out days before the range", async () => {
    const db = createTestDb();
    await recordVisit(db, "secret", visit({ country: "US" }), new Date("2026-11-01T12:00:00Z"));
    await recordVisit(db, "secret", visit({ country: "DE" }), new Date("2026-12-08T12:00:00Z"));
    await recordVisit(db, "secret", visit({ country: "IN" }), new Date("2026-12-09T12:00:00Z"));
    await recordVisit(db, "secret", visit({ country: "IN" }), NOW);

    expect((await readBreakdowns(db, 7, NOW)).countries).toEqual([
      { name: "IN", visitors: 2 },
      { name: "DE", visitors: 1 },
    ]);
    expect((await readBreakdowns(db, 90, NOW)).countries).toHaveLength(3);
  });

  it("keeps host names and cities for the owner, and cities only once enough visitors share one", async () => {
    const db = createTestDb();
    for (let index = 0; index < MIN_CITY_VISITORS; index++) {
      await recordVisit(db, "secret", visit({ ip: `10.0.0.${index}`, referrer: "blog.example" }), NOW);
    }
    await recordVisit(db, "secret", visit({ ip: "3.3.3.3", city: "IS||Reykjavik", country: "IS" }), NOW);

    expect(await readOwnerBreakdowns(db, 7, NOW)).toEqual({
      referrers: [{ name: "blog.example", visitors: MIN_CITY_VISITORS }],
      cities: [{ name: "IN|Maharashtra|Pune", visitors: MIN_CITY_VISITORS }],
    });
    expect((await readBreakdowns(db, 7, NOW)).sources).toEqual([
      { name: "Other sites", visitors: MIN_CITY_VISITORS },
      { name: "Direct", visitors: 1 },
    ]);
  });

  it("stops keeping new host names once a day has a hundred of them", async () => {
    const db = createTestDb();
    for (let index = 0; index < 105; index++) {
      await recordVisit(db, "secret", visit({ ip: `10.0.1.${index}`, referrer: `spam-${index}.example` }), NOW);
    }
    // One already seen is still counted under its own name.
    await recordVisit(db, "secret", visit({ ip: "4.4.4.4", referrer: "spam-0.example" }), NOW);

    const { referrers } = await readOwnerBreakdowns(db, 7, NOW, 500);
    expect(referrers).toHaveLength(101);
    expect(referrers[0]).toEqual({ name: "(others)", visitors: 5 });
    expect(referrers[1]).toEqual({ name: "spam-0.example", visitors: 2 });
  });
});

describe("the API", () => {
  const page = { fetch: async () => new Response(null, { status: 200 }) } as unknown as Fetcher;
  const send = (env: ReturnType<typeof testEnv>, headers: Record<string, string>, body: unknown) =>
    call(env, "/api/pulse", {
      method: "POST",
      headers: { Origin: "http://localhost:3000", "Content-Type": "application/json", "User-Agent": CHROME, "CF-IPCountry": "JP", ...headers },
      body: JSON.stringify(body),
    });

  it("records a visit's country and source, and serves them", async () => {
    const env = testEnv({ DB: createTestDb(), ASSETS: page });
    expect((await send(env, {}, { path: "/", referrer: "www.google.com" })).status).toBe(200);
    // The site's own pages are not a source.
    expect((await send(env, { "CF-Connecting-IP": "9.9.9.9" }, { path: "/", referrer: "localhost:3000" })).status).toBe(200);

    const response = await call(env, "/api/insights?days=7");
    const { breakdowns } = (await response.json()) as { breakdowns: Awaited<ReturnType<typeof readBreakdowns>> };
    expect(breakdowns.countries).toEqual([{ name: "JP", visitors: 2 }]);
    expect(breakdowns.sources).toEqual([
      { name: "Direct", visitors: 1 },
      { name: "Google", visitors: 1 },
    ]);
    expect(JSON.stringify(breakdowns)).not.toContain("google.com");
  });

  it.each<Record<string, string>>([{ DNT: "1" }, { "Sec-GPC": "1" }, { "User-Agent": "Googlebot/2.1" }])("records nothing for %o", async (headers) => {
    const env = testEnv({ DB: createTestDb(), ASSETS: page });
    expect((await send(env, headers, { path: "/", referrer: "google.com" })).status).toBe(200);
    const { breakdowns } = (await (await call(env, "/api/insights?days=7")).json()) as { breakdowns: { countries: unknown[] } };
    expect(breakdowns.countries).toEqual([]);
  });

  it("gives the owner the host names and cities, and nobody else", async () => {
    const env = testEnv({ DB: createTestDb(), ASSETS: page, ADMIN_AUTH: "dev" });
    await send(env, {}, { path: "/", referrer: "blog.example" });

    const response = await call(env, "/api/test-slug-0123456789/insights?days=30");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ referrers: [{ name: "blog.example", visitors: 1 }], cities: [], minCityVisitors: MIN_CITY_VISITORS });
    expect((await call(testEnv({ DB: env.DB }), "/api/test-slug-0123456789/insights?days=30")).status).toBe(404);
  });
});
