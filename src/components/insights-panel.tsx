import { LineChart } from "@/components/line-chart";
import { canCompare, formatDay, percentChange, sumOf } from "@/lib/insights";
import type { InsightDay } from "../../shared/pulse";

type InsightsPanelProps = {
  days: InsightDay[];
  /** Totals for the same number of days just before `days`. */
  previous: { views: number; visitors: number };
  /** First day any visit was recorded, or null if none yet. */
  since: string | null;
};

// Visitors and views tiles with the change since the period before, and a chart under them.
export function InsightsPanel({ days, previous, since }: InsightsPanelProps) {
  const comparable = canCompare(days, since);

  return (
    <div>
      <dl className="grid grid-cols-2 divide-x divide-border border-y border-border">
        <Tile label="Visitors" value={sumOf(days, "visitors")} change={comparable ? percentChange(sumOf(days, "visitors"), previous.visitors) : null} />
        <Tile label="Views" value={sumOf(days, "views")} change={comparable ? percentChange(sumOf(days, "views"), previous.views) : null} />
      </dl>

      <div className="mt-6">
        {since ? <LineChart days={days} /> : <EmptyChart />}
      </div>

      <p className="mt-4 font-mono text-xs text-muted">
        {comparable
          ? `Change is against the ${days.length} days before.`
          : since
            ? `Collecting since ${formatDay(since, "long")}. Changes appear once there's a full earlier period to compare with.`
            : null}
      </p>
    </div>
  );
}

function Tile({ label, value, change }: { label: string; value: number; change: number | null }) {
  return (
    <div className="px-4 py-4 first:pl-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 flex items-baseline gap-2 font-mono text-3xl text-foreground">
        {value.toLocaleString("en-GB")}
        {change !== null && <Change percent={change} />}
      </dd>
    </div>
  );
}

// Up is the accent colour, down is neutral. A fall in a small site's traffic isn't an alarm, so no red.
function Change({ percent }: { percent: number }) {
  const up = percent > 0;
  const down = percent < 0;
  return (
    <span className={`text-xs ${up ? "text-accent" : "text-muted"}`}>
      {up ? "▲" : down ? "▼" : "–"} {Math.abs(percent)}%
    </span>
  );
}

function EmptyChart() {
  return (
    <div className="grid h-44 place-items-center rounded-lg border border-dashed border-border text-sm text-muted">
      No visits recorded yet. The chart starts with the first one.
    </div>
  );
}

export function InsightsSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse motion-reduce:animate-none">
      <div className="h-20 border-y border-border" />
      <div className="mt-6 h-44 rounded-lg bg-subtle" />
    </div>
  );
}
