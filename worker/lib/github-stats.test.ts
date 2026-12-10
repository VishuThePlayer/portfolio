import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PulseResponse } from "../../shared/pulse";
import type { Env } from "../env";
import { call, testEnv } from "../test/env";
import { createTestDb } from "../test/node.mjs";
import { readCodingStats, refreshCodingStats } from "./github-stats";

const githubAnswer = {
  data: {
    viewer: {
      login: "octocat",
      contributionsCollection: {
        contributionCalendar: {
          weeks: [
            { contributionDays: [{ date: "2026-12-08", contributionCount: 0, contributionLevel: "NONE" }] },
            {
              contributionDays: [
                { date: "2026-12-09", contributionCount: 3, contributionLevel: "SECOND_QUARTILE" },
                { date: "2026-12-10", contributionCount: 12, contributionLevel: "FOURTH_QUARTILE" },
              ],
            },
          ],
        },
      },
    },
  },
};
const codeforcesAnswer = { status: "OK", result: [{ handle: "Tourist", rating: 1500, maxRating: 1620, rank: "specialist" }] };

const NOW = new Date("2026-12-10T12:00:00Z");
const hoursLater = (hours: number) => new Date(NOW.getTime() + hours * 60 * 60 * 1000);

let requests: { url: string; headers: Headers }[];
let githubDown: boolean;

beforeEach(() => {
  requests = [];
  githubDown = false;
  vi.stubGlobal("fetch", async (input: string | URL, init: RequestInit = {}) => {
    const url = String(input);
    requests.push({ url, headers: new Headers(init.headers) });
    if (url.includes("codeforces.com")) return Response.json(codeforcesAnswer);
    return githubDown ? Response.json({ message: "Bad credentials" }, { status: 401 }) : Response.json(githubAnswer);
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const both = () => testEnv({ DB: createTestDb(), GITHUB_STATS_TOKEN: "stats-token", CODEFORCES_HANDLE: "tourist" });

describe("coding stats", () => {
  it("fetches nothing and serves nothing when nothing is set up", async () => {
    const env = testEnv({ DB: createTestDb() });
    await refreshCodingStats(env, NOW);
    expect(requests).toEqual([]);
    expect(await readCodingStats(env, NOW)).toEqual({ github: null, codeforces: null });
  });

  it("stores the GitHub calendar and the Codeforces rating", async () => {
    const env = both();
    await refreshCodingStats(env, NOW);

    expect(requests.find((request) => request.url.includes("github"))!.headers.get("Authorization")).toBe("Bearer stats-token");
    expect(await readCodingStats(env, NOW)).toEqual({
      github: {
        login: "octocat",
        days: [
          { date: "2026-12-08", count: 0, level: 0 },
          { date: "2026-12-09", count: 3, level: 2 },
          { date: "2026-12-10", count: 12, level: 4 },
        ],
        updatedAt: NOW.toISOString(),
      },
      codeforces: { handle: "Tourist", rating: 1500, maxRating: 1620, rank: "specialist", updatedAt: NOW.toISOString() },
    });
  });

  it("keeps the last copy when a service fails, and still refreshes the other", async () => {
    const env = both();
    await refreshCodingStats(env, NOW);
    githubDown = true;
    await refreshCodingStats(env, hoursLater(6));

    const stats = await readCodingStats(env, hoursLater(6));
    expect(stats.github?.updatedAt).toBe(NOW.toISOString());
    expect(stats.codeforces?.updatedAt).toBe(hoursLater(6).toISOString());
  });

  it("stops serving a copy that is more than two days old", async () => {
    const env = both();
    await refreshCodingStats(env, NOW);
    expect((await readCodingStats(env, hoursLater(47))).github).not.toBeNull();
    expect(await readCodingStats(env, hoursLater(49))).toEqual({ github: null, codeforces: null });
  });

  it("stops serving once the setting is removed or the handle changes", async () => {
    const env = both();
    await refreshCodingStats(env, NOW);
    const changed: Env = { ...env, GITHUB_STATS_TOKEN: undefined, CODEFORCES_HANDLE: "someone-else" };
    expect(await readCodingStats(changed, NOW)).toEqual({ github: null, codeforces: null });
  });

  it("is part of what the site gets with every page view", async () => {
    const env = both();
    await refreshCodingStats(env);
    const response = await call(env, "/api/pulse", {
      method: "POST",
      headers: { Origin: "http://localhost:3000", "Content-Type": "application/json", DNT: "1" },
      body: JSON.stringify({ path: "/" }),
    });
    const pulse = (await response.json()) as PulseResponse;
    expect(pulse.github?.login).toBe("octocat");
    expect(pulse.codeforces?.rating).toBe(1500);
    expect(pulse.insights.days).toHaveLength(7);
  });
});
