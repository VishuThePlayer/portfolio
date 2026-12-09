// The rhythm of the opening sequence: which greetings play, and how long each stays on screen.

export type IntroMode = "full" | "short";

/** One greeting's turn: its place in the list, and how long it stays before the next, in milliseconds. */
export type Beat = { index: number; hold: number };

// The first greeting has been on screen since the first paint, so its hold only counts from when
// the page became interactive. The ones in between speed up from `from` to `to`, and the last one
// rests before the name takes its place.
const PACE = {
  full: { first: 380, from: 340, to: 200, last: 520 },
  short: { first: 100, from: 170, to: 170, last: 220 },
} as const;

const SHORT_COUNT = 4;

// `shown` positions spread evenly over a list of `count`, always including the first and the last.
const evenlySpaced = (count: number, shown: number): number[] =>
  Array.from({ length: shown }, (_, step) => (shown === 1 ? 0 : Math.round((step * (count - 1)) / (shown - 1))));

/**
 * The full version plays every greeting in order. The short one plays `picked` if it's given, and
 * otherwise a few spread evenly across the list. Both start on the first and end on the last.
 */
export function greetingSchedule(count: number, mode: IntroMode, picked?: readonly number[]): Beat[] {
  const pace = PACE[mode];
  const indices =
    mode === "full" ? evenlySpaced(count, count) : picked && picked.length > 0 ? picked : evenlySpaced(count, Math.min(count, SHORT_COUNT));
  const shown = indices.length;
  const between = shown - 2;

  return indices.map((index, step) => {
    if (step === shown - 1) return { index, hold: pace.last };
    if (step === 0) return { index, hold: pace.first };
    const progress = between > 1 ? (step - 1) / (between - 1) : 0;
    return { index, hold: Math.round(pace.from + (pace.to - pace.from) * progress) };
  });
}

/** How long the greetings take in all, in milliseconds. */
export const scheduleLength = (beats: Beat[]): number => beats.reduce((total, beat) => total + beat.hold, 0);
