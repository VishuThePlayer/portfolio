import { describe, expect, it } from "vitest";
import type { InsightDay } from "../../shared/pulse";
import { canCompare, formatDay, isQuiet, niceMax, percentChange, shiftDay, sumOf } from "./insights";

const week = (start: string): InsightDay[] =>
  Array.from({ length: 7 }, (_, index) => ({ date: shiftDay(start, index), views: index, visitors: 1 }));

describe("shiftDay", () => {
  it("moves across month and year boundaries", () => {
    expect(shiftDay("2026-12-01", -1)).toBe("2026-11-30");
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDay("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("sumOf", () => {
  it("adds up one field", () => {
    expect(sumOf(week("2026-12-03"), "views")).toBe(21);
    expect(sumOf(week("2026-12-03"), "visitors")).toBe(7);
  });
});

describe("canCompare", () => {
  const recent = week("2026-12-03"); // 3 to 9 December, so the week before starts on 26 November

  it("is false before any visit", () => {
    expect(canCompare(recent, null)).toBe(false);
  });

  it("is false when data only goes back part of the previous week", () => {
    expect(canCompare(recent, "2026-11-30")).toBe(false);
  });

  it("is true once data covers the whole previous week", () => {
    expect(canCompare(recent, "2026-11-26")).toBe(true);
    expect(canCompare(recent, "2026-10-01")).toBe(true);
  });

  it("scales with the length of the period", () => {
    const month = Array.from({ length: 30 }, (_, index) => ({ date: shiftDay("2026-11-10", index), views: 0, visitors: 0 }));
    expect(canCompare(month, "2026-10-11")).toBe(true);
    expect(canCompare(month, "2026-10-12")).toBe(false);
  });
});

describe("percentChange", () => {
  it("rounds to a whole percent", () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(70, 100)).toBe(-30);
    expect(percentChange(101, 300)).toBe(-66);
  });

  it("is null when there was nothing before", () => {
    expect(percentChange(5, 0)).toBeNull();
    expect(percentChange(0, 0)).toBeNull();
  });

  it("is zero when nothing changed", () => {
    expect(percentChange(40, 40)).toBe(0);
  });
});

describe("niceMax", () => {
  it.each([
    [0, 1],
    [1, 1],
    [3, 5],
    [5, 5],
    [7, 10],
    [12, 20],
    [34, 50],
    [150, 200],
    [1000, 1000],
    [1001, 2000],
  ])("rounds %d up to %d", (value, expected) => {
    expect(niceMax(value)).toBe(expected);
  });
});

describe("formatDay", () => {
  it("formats in UTC so the day never shifts with the visitor's timezone", () => {
    expect(formatDay("2026-12-09", "weekday")).toBe("Wed");
    expect(formatDay("2026-12-09", "short")).toBe("9 Dec");
    expect(formatDay("2026-12-09", "long")).toBe("9 December 2026");
  });
});

describe("isQuiet", () => {
  const days = week("2026-12-03"); // 1 visitor a day, so 7 in the week

  it("is quiet below the threshold", () => {
    expect(isQuiet(days, 30)).toBe(true);
    expect(isQuiet(days, 8)).toBe(true);
  });

  it("is not quiet once visitors reach the threshold", () => {
    expect(isQuiet(days, 7)).toBe(false);
    expect(isQuiet(days, 1)).toBe(false);
  });

  it("a threshold of 0 never hides the chart", () => {
    expect(isQuiet([], 0)).toBe(false);
  });
});

