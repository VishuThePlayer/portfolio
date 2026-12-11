"use client";

import { useEffect, useState } from "react";
import { InsightsPanel, InsightsSkeleton } from "@/components/insights-panel";
import { RankedList } from "@/components/ranked-list";
import { TopPages } from "@/components/top-pages";
import { VisitorMap } from "@/components/visitor-map";
import { apiUrl } from "@/lib/api";
import { INSIGHT_DAYS, INSIGHT_RANGES, type Count, type InsightsResponse } from "../../shared/pulse";

type Result = { status: "ready"; data: InsightsResponse } | { status: "failed" };

const heading = "mt-14 mb-5 font-serif text-2xl italic";

// A small ranked list of visitors by one thing: where they came from, their browser, and so on.
function Breakdown({ title, counts }: { title: string; counts: Count[] }) {
  return (
    <section>
      <h3 className="mb-4 font-mono text-xs tracking-wide text-muted uppercase">{title}</h3>
      <RankedList showShare empty="Nothing recorded in this range." items={counts.map((count) => ({ key: count.name, label: count.name, value: count.visitors }))} />
    </section>
  );
}

// The Insights page: pick 7, 30 or 90 days, see the chart, where visitors are, the most viewed
// pages and what visitors arrived from and with.
// Each range is fetched once and kept, so switching back is instant.
export function InsightsExplorer({ titles }: { titles: Record<string, string> }) {
  const [range, setRange] = useState<number>(INSIGHT_DAYS);
  const [results, setResults] = useState<Record<number, Result>>({});
  const current = results[range];

  useEffect(() => {
    if (results[range]) return;
    const controller = new AbortController();
    const finish = (result: Result) => setResults((previous) => ({ ...previous, [range]: result }));

    fetch(apiUrl(`/api/insights?days=${range}`), { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Insights request failed: ${response.status}`);
        return response.json() as Promise<InsightsResponse>;
      })
      .then((data) => finish({ status: "ready", data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error(error);
        finish({ status: "failed" });
      });

    return () => controller.abort();
  }, [range, results]);

  return (
    <div>
      <div role="group" aria-label="Time range" className="mb-8 flex gap-2">
        {INSIGHT_RANGES.map((days) => (
          <button
            key={days}
            type="button"
            aria-pressed={range === days}
            onClick={() => setRange(days)}
            className={`rounded-full border px-4 py-1.5 font-mono text-xs transition-colors ${
              range === days ? "border-foreground bg-foreground text-background" : "border-border text-muted hover:text-foreground"
            }`}
          >
            {days} days
          </button>
        ))}
      </div>

      {!current && <InsightsSkeleton />}
      {current?.status === "failed" && (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted">Live numbers are unavailable right now.</p>
      )}
      {current?.status === "ready" && (
        <>
          <InsightsPanel days={current.data.insights.days} previous={current.data.insights.previous} since={current.data.insights.since} />
          <h2 className={heading}>Where visitors are</h2>
          <VisitorMap countries={current.data.breakdowns.countries} />

          <h2 className={heading}>Most viewed pages</h2>
          <TopPages pages={current.data.topPages} titles={titles} />

          <h2 className={heading}>How they got here, and on what</h2>
          <div className="grid gap-x-10 gap-y-10 sm:grid-cols-2">
            <Breakdown title="Arrived from" counts={current.data.breakdowns.sources} />
            <Breakdown title="Device" counts={current.data.breakdowns.devices} />
            <Breakdown title="Browser" counts={current.data.breakdowns.browsers} />
            <Breakdown title="Operating system" counts={current.data.breakdowns.systems} />
          </div>
          <p className="mt-6 font-mono text-xs text-muted">Each visitor is counted once a day, on their first page.</p>
        </>
      )}
    </div>
  );
}
