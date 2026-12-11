"use client";

import { ArrowUpRight } from "lucide-react";
import { useMemo } from "react";
import { usePulse } from "@/components/pulse-provider";
import { summarize, type ContributionDay } from "@/lib/github-stats";

const levelClass: Record<ContributionDay["level"], string> = {
  0: "bg-subtle",
  1: "bg-accent/35",
  2: "bg-accent/55",
  3: "bg-accent/80",
  4: "bg-accent",
};

type GithubActivityProps = {
  username: string;
  /** The calendar as it was when the site was built, or null if the build couldn't read it. */
  builtWith: ContributionDay[] | null;
};

// The contribution calendar. It is drawn from the copy the page was built with, and from the API's
// copy instead when it has one, since that is refreshed more often.
export function GithubActivity({ username, builtWith }: GithubActivityProps) {
  const pulse = usePulse();
  // The API's copy comes from the account that owns its token, so it is used only for the same username.
  const live = pulse.status === "ready" && pulse.github?.login.toLowerCase() === username.toLowerCase() ? pulse.github.days : null;
  const days = live ?? builtWith;
  const activity = useMemo(() => (days ? { weeks: groupIntoWeeks(days), stats: summarize(days) } : null), [days]);
  const stats = activity?.stats;
  // Without a built copy, the API may still bring one.
  const waiting = !activity && pulse.status === "loading";

  return (
    <div>
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <p className="text-sm text-muted">
          {activity || waiting ? "Last 12 months on " : "On GitHub as "}
          <span className="text-foreground">@{username}</span>
        </p>
        <a
          href={`https://github.com/${username}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-mono text-xs text-muted transition-colors hover:text-foreground"
        >
          View profile <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </a>
      </div>

      {(activity || waiting) && (
        <>
          <dl className="mb-6 grid grid-cols-2 divide-border border-y border-border sm:grid-cols-4 sm:divide-x">
            <StatTile label="Longest streak" value={stats?.longestStreak} unit="days" />
            <StatTile label="Active days" value={stats?.activeDays} />
            <StatTile label="Busiest day" value={stats?.busiestDay?.count} />
            <StatTile label="Total" value={stats?.total} unit="contributions" />
          </dl>

          {/* Columns are weeks, rows are weekdays. Cells stretch to fill the width, so nothing overflows. */}
          <div
            role="img"
            aria-label={
              stats
                ? `${stats.total} GitHub contributions in the last year, longest streak ${stats.longestStreak} days`
                : "GitHub contributions over the last year"
            }
            className="grid w-full auto-cols-fr grid-flow-col grid-rows-7 gap-[3px]"
          >
            {(activity?.weeks ?? placeholderWeeks).flat().map((day) => (
              <span
                key={day.date}
                title={activity && !isPadding(day) ? `${day.count} contributions on ${day.date}` : undefined}
                className={`aspect-square rounded-[2px] ${levelClass[day.level]} ${activity ? "" : "animate-pulse"} ${isPadding(day) ? "invisible" : ""}`}
              />
            ))}
          </div>

          <div className="mt-3 flex items-center justify-end gap-1.5 font-mono text-[11px] text-muted" aria-hidden="true">
            Less
            {([0, 1, 2, 3, 4] as const).map((level) => (
              <span key={level} className={`size-2.5 rounded-[2px] ${levelClass[level]}`} />
            ))}
            More
          </div>
        </>
      )}
    </div>
  );
}

export function StatTile({ label, value, unit }: { label: string; value: number | string | undefined; unit?: string }) {
  return (
    <div className="px-1 py-4 sm:px-4 sm:first:pl-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 font-mono text-2xl text-foreground">
        {value ?? "–"}
        {unit && value !== undefined && <span className="ml-1.5 text-xs text-muted">{unit}</span>}
      </dd>
    </div>
  );
}

const isPadding = (day: ContributionDay) => day.date.startsWith("pad");

// GitHub draws one column per week, starting on Sunday. Pad the first week so the days line up.
function groupIntoWeeks(days: ContributionDay[]): ContributionDay[][] {
  const weeks: ContributionDay[][] = [];
  const firstWeekday = days.length ? new Date(days[0].date).getUTCDay() : 0;
  let week: ContributionDay[] = Array.from({ length: firstWeekday }, (_, i) => ({ date: `pad-${i}`, count: 0, level: 0 }));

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

const placeholderWeeks: ContributionDay[][] = Array.from({ length: 53 }, (_, w) =>
  Array.from({ length: 7 }, (_, d) => ({ date: `placeholder-${w}-${d}`, count: 0, level: 0 as const })),
);
