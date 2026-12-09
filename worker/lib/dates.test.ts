import { describe, expect, it } from "vitest";
import { dayKey, lastDays } from "./dates";

describe("lastDays", () => {
  it("lists the days ending today, oldest first", () => {
    expect(lastDays(3, new Date("2026-12-09T15:00:00Z"))).toEqual(["2026-12-07", "2026-12-08", "2026-12-09"]);
  });

  it("crosses month and year boundaries", () => {
    expect(lastDays(3, new Date("2027-01-01T00:30:00Z"))).toEqual(["2026-12-30", "2026-12-31", "2027-01-01"]);
  });

  it("returns just today for a count of 1", () => {
    expect(lastDays(1, new Date("2026-02-28T23:59:59Z"))).toEqual(["2026-02-28"]);
  });
});

describe("dayKey", () => {
  it("uses the UTC calendar day", () => {
    expect(dayKey(new Date("2026-12-09T23:59:59Z"))).toBe("2026-12-09");
    expect(dayKey(new Date("2026-12-10T00:00:00Z"))).toBe("2026-12-10");
  });
});
