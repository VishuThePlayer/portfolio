"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState, type KeyboardEvent, type PointerEvent } from "react";
import type { InsightDay } from "../../shared/pulse";
import { formatDay, niceMax } from "@/lib/insights";

// The chart is drawn in a fixed 700×200 box and stretched to fit, so lines are vector paths and the
// text, dots and tooltip are ordinary HTML laid over it by percentage.
const WIDTH = 700;
const HEIGHT = 200;
const PADDING = 8;
const LABEL_COUNT = 7;

type Series = { key: "views" | "visitors"; label: string; stroke: string; swatch: string };

// Views are the accent colour; visitors are neutral. Both are labelled, so colour isn't the only cue.
const SERIES: Series[] = [
  { key: "views", label: "Views", stroke: "stroke-accent", swatch: "bg-accent" },
  { key: "visitors", label: "Visitors", stroke: "stroke-muted", swatch: "bg-muted" },
];

export function LineChart({ days }: { days: InsightDay[] }) {
  const [active, setActive] = useState<number | null>(null);
  const reduceMotion = useReducedMotion();

  const top = niceMax(Math.max(...days.map((day) => Math.max(day.views, day.visitors))));
  const x = (index: number) => (index / (days.length - 1)) * WIDTH;
  const y = (value: number) => HEIGHT - PADDING - (value / top) * (HEIGHT - 2 * PADDING);
  const pathFor = (key: Series["key"]) => days.map((day, i) => `${i === 0 ? "M" : "L"}${x(i)} ${y(day[key])}`).join(" ");

  const moveTo = (index: number) => setActive(Math.min(days.length - 1, Math.max(0, index)));
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    moveTo(Math.round(((event.clientX - box.left) / box.width) * (days.length - 1)));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") moveTo((active ?? days.length) - 1);
    else if (event.key === "ArrowRight") moveTo((active ?? -1) + 1);
    else if (event.key === "Escape") setActive(null);
    else return;
    event.preventDefault();
  };

  // A label under about seven of the days, whatever the range.
  const labelEvery = Math.ceil(days.length / LABEL_COUNT);
  const labelStyle = days.length <= LABEL_COUNT ? "weekday" : "short";
  const activeDay = active === null ? null : days[active];
  const tooltipShift = active === 0 ? "" : active === days.length - 1 ? "-translate-x-full" : "-translate-x-1/2";

  return (
    <figure>
      <ul className="mb-3 flex gap-4 font-mono text-xs text-muted">
        {SERIES.map((series) => (
          <li key={series.key} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`h-0.5 w-4 rounded-full ${series.swatch}`} />
            {series.label}
          </li>
        ))}
      </ul>

      <div
        tabIndex={0}
        role="group"
        aria-label="Visits chart. Use the left and right arrow keys to read each day."
        onPointerMove={onPointerMove}
        onPointerLeave={() => setActive(null)}
        onKeyDown={onKeyDown}
        onBlur={() => setActive(null)}
        className="relative h-44 rounded-lg outline-offset-4 focus-visible:outline-2 focus-visible:outline-accent"
      >
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full">
          {[PADDING, HEIGHT - PADDING].map((line) => (
            <line key={line} x1={0} x2={WIDTH} y1={line} y2={line} strokeDasharray="2 4" className="stroke-border" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          ))}
          {/* Visitors first, so the views line, which is never lower, is drawn on top and stays visible. */}
          {[...SERIES].reverse().map((series) => (
            <motion.path
              key={series.key}
              d={pathFor(series.key)}
              fill="none"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              className={series.stroke}
              initial={reduceMotion ? false : { pathLength: 0 }}
              whileInView={{ pathLength: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, ease: "easeOut" }}
            />
          ))}
        </svg>

        <span aria-hidden="true" className="absolute top-0 left-0 font-mono text-[11px] text-muted">
          {top}
        </span>
        <span aria-hidden="true" className="absolute bottom-0 left-0 font-mono text-[11px] text-muted">
          0
        </span>

        {activeDay && active !== null && (
          <>
            <span aria-hidden="true" className="absolute inset-y-0 w-px bg-border" style={{ left: `${(x(active) / WIDTH) * 100}%` }} />
            {SERIES.map((series) => (
              <span
                key={series.key}
                aria-hidden="true"
                className={`absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-background ${series.swatch}`}
                style={{ left: `${(x(active) / WIDTH) * 100}%`, top: `${(y(activeDay[series.key]) / HEIGHT) * 100}%` }}
              />
            ))}
            <div
              aria-live="polite"
              className={`pointer-events-none absolute top-0 z-10 rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs shadow-lg ${tooltipShift}`}
              style={{ left: `${(x(active) / WIDTH) * 100}%` }}
            >
              <p className="text-muted">
                {formatDay(activeDay.date, "long")}
                {/* The API's last day is always today, which is only partly counted so far. */}
                {active === days.length - 1 && " · today so far"}
              </p>
              {SERIES.map((series) => (
                <p key={series.key}>
                  {series.label} <span className="text-foreground">{activeDay[series.key]}</span>
                </p>
              ))}
            </div>
          </>
        )}
      </div>

      <div aria-hidden="true" className="relative mt-2 h-4 font-mono text-[11px] text-muted">
        {days.map((day, index) =>
          index % labelEvery === 0 ? (
            <span key={day.date} className="absolute -translate-x-1/2 first:translate-x-0" style={{ left: `${(x(index) / WIDTH) * 100}%` }}>
              {formatDay(day.date, labelStyle)}
            </span>
          ) : null,
        )}
      </div>

      {/* The same numbers as a table, for screen readers. */}
      <table className="sr-only">
        <caption>Visits per day</caption>
        <thead>
          <tr>
            <th>Date</th>
            <th>Views</th>
            <th>Visitors</th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day.date}>
              <td>{formatDay(day.date, "long")}</td>
              <td>{day.views}</td>
              <td>{day.visitors}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
