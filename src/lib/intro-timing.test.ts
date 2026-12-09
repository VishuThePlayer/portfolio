import { describe, expect, it } from "vitest";
import { readTimings, waterfall } from "./intro-timing";

describe("readTimings", () => {
  it("splits a page load into its stages", () => {
    const timings = readTimings(
      { domainLookupStart: 10, connectEnd: 60, requestStart: 62, responseStart: 140, responseEnd: 180 },
      420,
    );
    expect(timings).toEqual({ connect: 50, ttfb: 78, download: 40, hydrate: 240, total: 420 });
  });

  it("rounds to whole milliseconds and never goes negative", () => {
    const timings = readTimings(
      { domainLookupStart: 0, connectEnd: 0, requestStart: 5.4, responseStart: 5.2, responseEnd: 9.6 },
      12.4,
    );
    expect(timings.ttfb).toBe(0);
    expect(timings.download).toBe(4);
    expect(timings.hydrate).toBe(3);
  });

  it("falls back to zeros when the browser reports no navigation timing", () => {
    expect(readTimings(undefined, 300)).toEqual({ connect: 0, ttfb: 0, download: 0, hydrate: 300, total: 300 });
  });
});

describe("waterfall", () => {
  const rows = waterfall({ connect: 50, ttfb: 78, download: 40, hydrate: 240, total: 420 });

  it("lays four stages end to end", () => {
    expect(rows.map((row) => row.label)).toEqual(["dns+tls", "ttfb", "download", "hydrate"]);
    expect(rows[0].start).toBe(0);
    rows.slice(1).forEach((row, index) => expect(row.start).toBeCloseTo(rows[index].start + rows[index].width, 10));
  });

  it("fills the track exactly", () => {
    const last = rows[rows.length - 1];
    expect(last.start + last.width).toBeCloseTo(1, 10);
  });

  it("sizes each bar by its share of the time", () => {
    expect(rows[3].width).toBeGreaterThan(rows[1].width);
    expect(rows[1].width).toBeGreaterThan(rows[0].width);
  });

  it("gives a zero-length stage a visible bar", () => {
    const withZero = waterfall({ connect: 0, ttfb: 100, download: 100, hydrate: 100, total: 300 });
    expect(withZero[0].width).toBeGreaterThan(0.04);
    expect(withZero[0].ms).toBe(0);
  });

  it("spreads evenly when nothing was measured", () => {
    waterfall({ connect: 0, ttfb: 0, download: 0, hydrate: 0, total: 0 }).forEach((row) => expect(row.width).toBeCloseTo(0.25, 10));
  });
});
