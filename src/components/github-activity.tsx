"use client";

import { ArrowUpRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { usePulse } from "@/components/pulse-provider";
import { summarize, type ContributionDay } from "@/lib/github-stats";

// Public proxy that reads the contribution graph from a GitHub profile page. It allows browser requests.
// Used only when the site's own API has no fresh copy: no token is set up, or the API is down.
const PROXY = "https://github-contributions-api.jogruber.de/v4";

const levelClass: Record<ContributionDay["level"], string> = {
  0: "bg-subtle",
  1: "bg-accent/35",
  2: "bg-accent/55",
  3: "bg-accent/80",
  4: "bg-accent",
};

export function GithubActivity({ username }: { username: string }) {
  const pulse = usePulse();
  const [proxied, setProxied] = useState<ContributionDay[] | null>(null);
  const [failed, setFailed] = useState(false);

  // The API's copy comes from the account that owns its token, so it is used only for the same username.
  const cached = pulse.status === "ready" && pulse.github?.login.toLowerCase() === username.toLowerCase() ? pulse.github.days : null;
  const needsProxy = pulse.status !== "loading" && !cached;

  useEffect(() => {
    if (!needsProxy) return;
    const controller = new AbortController();

    fetch(`${PROXY}/${username}?y=last`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`GitHub activity request failed: ${response.status}`);
        return response.json() as Promise<{ contributions: ContributionDay[] }>;
      })
      .then(({ contributions }) => setProxied(contributions))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          console.error(error);
          setFailed(true);
        }
      });

    return () => controller.abort();
  }, [username, needsProxy]);

  const days = cached ?? proxied;
  const activity = useMemo(() => (days ? { weeks: groupIntoWeeks(days), stats: summarize(days) } : null), [days]);

  if (failed && !activity) return null;

  const stats = activity?.stats;

  return (
    <div>
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <p className="text-sm text-muted">
          Last 12 months on <span className="text-foreground">@{username}</span>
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
