"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { InsightsPanel, InsightsSkeleton } from "@/components/insights-panel";
import { usePulse } from "@/components/pulse-provider";
import { isQuiet } from "@/lib/insights";

// The home-page Insights section: the last 7 days, read from the numbers the API returned for this page view.
export function InsightsSummary({ minVisitors }: { minVisitors: number }) {
  const pulse = usePulse();

  if (pulse.status === "loading") return <InsightsSkeleton />;
  if (pulse.status === "failed") {
    return <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted">Live numbers are unavailable right now.</p>;
  }

  // With very little traffic (at first, mostly the owner's own visits) a chart would only look sad or
  // misleading, so say so plainly. Everything is still counted, and /insights always has the real numbers.
  if (isQuiet(pulse.insights.days, minVisitors)) {
    return (
      <p className="text-[15px] leading-relaxed text-muted">
        Just getting started. The numbers show here once there&apos;s enough traffic to mean something.{" "}
        <Link href="/insights" className="whitespace-nowrap text-foreground underline decoration-accent underline-offset-4">
          See the live numbers
        </Link>
        .
      </p>
    );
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
