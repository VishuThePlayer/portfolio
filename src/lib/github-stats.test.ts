import { describe, expect, it } from "vitest";
import { summarize, type ContributionDay } from "./github-stats";

const days = (counts: number[]): ContributionDay[] =>
  counts.map((count, index) => ({ date: `2026-01-${String(index + 1).padStart(2, "0")}`, count, level: 0 }));

describe("summarize", () => {
  it("totals, counts active days and finds the longest streak", () => {
    const stats = summarize(days([1, 2, 0, 5, 1, 1, 0]));
    expect(stats).toMatchObject({ total: 10, activeDays: 5, longestStreak: 3 });
  });

  it("reports the busiest day with its date", () => {
    expect(summarize(days([1, 2, 0, 5, 1])).busiestDay).toEqual({ date: "2026-01-04", count: 5 });
  });

  it("handles a year with no contributions", () => {
    expect(summarize(days([0, 0, 0]))).toEqual({ total: 0, activeDays: 0, longestStreak: 0, busiestDay: null });
  });

  it("handles no days at all", () => {
    expect(summarize([])).toEqual({ total: 0, activeDays: 0, longestStreak: 0, busiestDay: null });
  });

  it("counts a streak that runs to the last day", () => {
    expect(summarize(days([0, 1, 1, 1, 1])).longestStreak).toBe(4);
  });
});
