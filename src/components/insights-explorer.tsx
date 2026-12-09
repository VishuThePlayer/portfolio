"use client";

import { useEffect, useState } from "react";
import { InsightsPanel, InsightsSkeleton } from "@/components/insights-panel";
import { TopPages } from "@/components/top-pages";
import { apiUrl } from "@/lib/api";
import { INSIGHT_DAYS, INSIGHT_RANGES, type InsightsResponse } from "../../shared/pulse";

type Result = { status: "ready"; data: InsightsResponse } | { status: "failed" };

// The Insights page: pick 7, 30 or 90 days, see the chart and the most viewed pages for it.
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
          <h2 className="mt-12 mb-5 font-serif text-2xl italic">Most viewed pages</h2>
          <TopPages pages={current.data.topPages} titles={titles} />
        </>
      )}
    </div>
  );
}
