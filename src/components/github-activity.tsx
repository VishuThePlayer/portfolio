"use client";

import { useEffect, useState } from "react";

type Day = { date: string; count: number; level: 0 | 1 | 2 | 3 | 4 };
type Activity = { total: number; weeks: Day[][] };

// Public proxy that reads the contribution graph from a GitHub profile page. It allows browser requests,
// so the graph stays current without rebuilding the site.
const API = "https://github-contributions-api.jogruber.de/v4";

const levelClass: Record<Day["level"], string> = {
  0: "bg-subtle",
  1: "bg-accent/35",
  2: "bg-accent/55",
  3: "bg-accent/80",
  4: "bg-accent",
};

export function GithubActivity({ username }: { username: string }) {
  const [activity, setActivity] = useState<Activity | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    fetch(`${API}/${username}?y=last`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`GitHub activity request failed: ${response.status}`);
        return response.json() as Promise<{ total: { lastYear: number }; contributions: Day[] }>;
      })
      .then((data) => setActivity({ total: data.total.lastYear, weeks: groupIntoWeeks(data.contributions) }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          console.error(error);
          setFailed(true);
        }
      });

    return () => controller.abort();
  }, [username]);

  if (failed) return null;

  return (
    <div>
      {/* Columns are weeks, rows are weekdays. Cells stretch to fill the width, so nothing overflows. */}
      <div
        role="img"
        aria-label="GitHub contributions over the last year"
        className="grid w-full auto-cols-fr grid-flow-col grid-rows-7 gap-[3px]"
      >
        {(activity?.weeks ?? placeholderWeeks).flat().map((day) => (
          <span
            key={day.date}
            title={activity && !day.date.startsWith("pad") ? `${day.count} contributions on ${day.date}` : undefined}
            className={`aspect-square rounded-[2px] ${levelClass[day.level]} ${activity ? "" : "animate-pulse"} ${day.date.startsWith("pad") ? "invisible" : ""}`}
          />
        ))}
      </div>
      <p className="mt-2 font-mono text-xs text-muted">
        {activity ? `${activity.total} contributions in the last year` : "Loading activity…"}
      </p>
    </div>
  );
}

// GitHub draws one column per week, starting on Sunday. Pad the first week so the days line up.
function groupIntoWeeks(days: Day[]): Day[][] {
  const weeks: Day[][] = [];
  const firstWeekday = days.length ? new Date(days[0].date).getUTCDay() : 0;
  let week: Day[] = Array.from({ length: firstWeekday }, (_, i) => ({ date: `pad-${i}`, count: 0, level: 0 }));

  for (const day of days) {
    week.push(day);
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length) weeks.push(week);
  return weeks;
}

const placeholderWeeks: Day[][] = Array.from({ length: 53 }, (_, w) =>
  Array.from({ length: 7 }, (_, d) => ({ date: `placeholder-${w}-${d}`, count: 0, level: 0 as const })),
);
