import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchContributions } from "./github-calendar";

const calendar = {
  contributionsCollection: {
    contributionCalendar: {
      weeks: [
        { contributionDays: [{ date: "2026-12-08", contributionCount: 0, contributionLevel: "NONE" }] },
        { contributionDays: [{ date: "2026-12-09", contributionCount: 3, contributionLevel: "SECOND_QUARTILE" }] },
      ],
    },
  },
};

function answerWith(body: unknown, status = 200) {
  const requests: { query: string; variables?: { login: string } }[] = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    requests.push(JSON.parse(String(init.body)));
    return Response.json(body, { status });
  });
  return requests;
}

afterEach(() => vi.unstubAllGlobals());

describe("fetchContributions", () => {
  it("reads a named account's calendar, oldest day first", async () => {
    const requests = answerWith({ data: { user: { login: "octocat", ...calendar } } });
    expect(await fetchContributions("token", "octocat")).toEqual({
      login: "octocat",
      days: [
        { date: "2026-12-08", count: 0, level: 0 },
        { date: "2026-12-09", count: 3, level: 2 },
      ],
    });
    expect(requests[0].query).toContain("user(login: $login)");
    expect(requests[0].variables).toEqual({ login: "octocat" });
  });

  it("reads the token owner's calendar when no account is named", async () => {
    const requests = answerWith({ data: { viewer: { login: "octocat", ...calendar } } });
    expect((await fetchContributions("token")).login).toBe("octocat");
    expect(requests[0].query).toContain("viewer");
  });

  it.each([
    ["an account that doesn't exist", { data: { user: null } }, 200],
    ["a refused token", { message: "Bad credentials" }, 401],
  ])("throws for %s", async (_what, body, status) => {
    answerWith(body, status);
    await expect(fetchContributions("token", "nobody")).rejects.toThrow(`GitHub answered ${status}`);
  });
});
