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

/**
 * The full version plays every greeting in order. The short one plays a few, spread evenly across
 * the list, and like the full one always starts on the first and ends on the last.
 */
export function greetingSchedule(count: number, mode: IntroMode): Beat[] {
  const pace = PACE[mode];
  const shown = mode === "full" ? count : Math.min(count, SHORT_COUNT);
  const between = shown - 2;

  return Array.from({ length: shown }, (_, step) => {
    const index = shown === 1 ? 0 : Math.round((step * (count - 1)) / (shown - 1));
    if (step === shown - 1) return { index, hold: pace.last };
    if (step === 0) return { index, hold: pace.first };
    const progress = between > 1 ? (step - 1) / (between - 1) : 0;
    return { index, hold: Math.round(pace.from + (pace.to - pace.from) * progress) };
  });
}

/** How long the greetings take in all, in milliseconds. */
export const scheduleLength = (beats: Beat[]): number => beats.reduce((total, beat) => total + beat.hold, 0);
