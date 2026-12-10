"use client";

import { ArrowUpRight } from "lucide-react";
import { StatTile } from "@/components/github-activity";
import { usePulse } from "@/components/pulse-provider";

// Codeforces rating tiles under the GitHub calendar. They appear only when the API has the numbers
// (a handle is set up and Codeforces answered); otherwise this draws nothing.
export function CodeforcesStats() {
  const pulse = usePulse();
  const stats = pulse.status === "ready" ? pulse.codeforces : null;
  if (!stats || stats.rating === null) return null;

  return (
    <div className="mt-10">
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <p className="text-sm text-muted">
          Codeforces as <span className="text-foreground">{stats.handle}</span>
        </p>
        <a
          href={`https://codeforces.com/profile/${encodeURIComponent(stats.handle)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-mono text-xs text-muted transition-colors hover:text-foreground"
        >
          View profile <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </a>
      </div>

      <dl className="grid grid-cols-2 divide-border border-y border-border sm:grid-cols-3 sm:divide-x">
        <StatTile label="Rating" value={stats.rating} />
        <StatTile label="Highest rating" value={stats.maxRating ?? stats.rating} />
        <StatTile label="Rank" value={stats.rank ?? "unrated"} />
      </dl>
    </div>
  );
}
