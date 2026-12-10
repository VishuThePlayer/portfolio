import type { ContributionDay } from "../../shared/pulse";

export type { ContributionDay };

export type ContributionStats = {
  total: number;
  activeDays: number;
  longestStreak: number;
  busiestDay: { date: string; count: number } | null;
};

// Summary numbers for a run of days, oldest first. A streak is consecutive days with at least
// one contribution; a quiet day resets it.
export function summarize(days: ContributionDay[]): ContributionStats {
  let total = 0;
  let activeDays = 0;
  let longestStreak = 0;
  let currentStreak = 0;
  let busiestDay: ContributionStats["busiestDay"] = null;

  for (const day of days) {
    total += day.count;
    if (day.count > 0) {
      activeDays += 1;
      currentStreak += 1;
      longestStreak = Math.max(longestStreak, currentStreak);
      if (!busiestDay || day.count > busiestDay.count) busiestDay = { date: day.date, count: day.count };
    } else {
      currentStreak = 0;
    }
  }

  return { total, activeDays, longestStreak, busiestDay };
}
