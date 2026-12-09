"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { InsightsPanel, InsightsSkeleton } from "@/components/insights-panel";
import { usePulse } from "@/components/pulse-provider";

// The home-page Insights section: the last 7 days, read from the numbers the API returned for this page view.
export function InsightsSummary() {
  const pulse = usePulse();

  if (pulse.status === "loading") return <InsightsSkeleton />;
  if (pulse.status === "failed") {
    return <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted">Live numbers are unavailable right now.</p>;
  }

  return (
    <>
      <InsightsPanel days={pulse.insights.days} previous={pulse.insights.previous} since={pulse.insights.since} />
      <Link href="/insights" className="mt-5 inline-flex items-center gap-1 font-mono text-xs text-muted transition-colors hover:text-foreground">
        More detail <ArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
    </>
  );
}
