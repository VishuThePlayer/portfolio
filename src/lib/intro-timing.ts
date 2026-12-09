// The numbers behind the opening sequence: how long this visitor's own page load really took, and
// how to lay those durations out as a waterfall of bars.

export type Timings = { connect: number; ttfb: number; download: number; hydrate: number; total: number };

type NavigationTiming = Pick<PerformanceNavigationTiming, "domainLookupStart" | "connectEnd" | "requestStart" | "responseStart" | "responseEnd">;

const whole = (milliseconds: number) => Math.max(0, Math.round(milliseconds));

/**
 * Splits the page load into its stages, in milliseconds. `now` is the time since navigation began,
 * so `hydrate` is how long after the last byte arrived the page became interactive.
 * Browsers that don't report navigation timing get zeros, which the sequence shows honestly.
 */
export function readTimings(navigation: NavigationTiming | undefined, now: number): Timings {
  if (!navigation) return { connect: 0, ttfb: 0, download: 0, hydrate: whole(now), total: whole(now) };

  return {
    connect: whole(navigation.connectEnd - navigation.domainLookupStart),
    ttfb: whole(navigation.responseStart - navigation.requestStart),
    download: whole(navigation.responseEnd - navigation.responseStart),
    hydrate: whole(now - navigation.responseEnd),
    total: whole(now),
  };
}

export type WaterfallRow = { label: string; ms: number; /** 0 to 1 along the track */ start: number; width: number };

// Even the shortest stage gets a bar you can see.
const MIN_SHARE = 0.06;

/** Lays the stages end to end along a track, each bar as wide as its share of the time. */
export function waterfall(timings: Timings): WaterfallRow[] {
  const stages = [
    { label: "dns+tls", ms: timings.connect },
    { label: "ttfb", ms: timings.ttfb },
    { label: "download", ms: timings.download },
    { label: "hydrate", ms: timings.hydrate },
  ];
  const sum = stages.reduce((total, stage) => total + stage.ms, 0);
  const floor = sum > 0 ? sum * MIN_SHARE : 1;
  const shown = stages.map((stage) => Math.max(stage.ms, floor));
  const shownTotal = shown.reduce((total, value) => total + value, 0);

  let before = 0;
  return stages.map((stage, index) => {
    const row = { label: stage.label, ms: stage.ms, start: before / shownTotal, width: shown[index] / shownTotal };
    before += shown[index];
    return row;
  });
}
