import { lazy, Suspense, useEffect, useState } from "react";
import type { AdminInsightsResponse } from "../shared/admin";
import { INSIGHT_RANGES, UNKNOWN_COUNTRY, type Count } from "../shared/pulse";
import { cityName, countryName } from "../src/lib/countries";
import type { GlobeTheme } from "../src/components/visitor-globe";
import { api } from "./api";

// The same globe as the public Insights page, in its own file so it loads only on this screen.
const VisitorGlobe = lazy(() => import("../src/components/visitor-globe"));

const THEME: GlobeTheme = { dot: "var(--dim)", accent: "var(--accent)", surface: "var(--panel)", text: "var(--text)", border: "var(--line)" };
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type Row = { key: string; label: string; value: number };

function Ranked({ title, rows, empty, onHighlight }: { title: string; rows: Row[]; empty: string; onHighlight?: (key: string | null) => void }) {
  const largest = Math.max(1, ...rows.map((row) => row.value));
  return (
    <section className="ranked">
      <h2>{title}</h2>
      {rows.length === 0 ? (
        <p className="hint">{empty}</p>
      ) : (
        <ol onMouseLeave={onHighlight && (() => onHighlight(null))}>
          {rows.map((row) => (
            <li key={row.key} onMouseEnter={onHighlight && (() => onHighlight(row.key))}>
              <span className="ranked-label">{row.label}</span>
              <span className="ranked-value">{row.value.toLocaleString("en-GB")}</span>
              <span className="ranked-bar" style={{ width: `${(row.value / largest) * 100}%` }} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

const plain = (counts: Count[]): Row[] => counts.map((count) => ({ key: count.name, label: count.name, value: count.visitors }));

/** Who visited: what the public Insights page shows, plus linking sites by host name and cities. */
export function InsightsScreen() {
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<AdminInsightsResponse | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [showGlobe, setShowGlobe] = useState(() => !reducedMotion());

  useEffect(() => {
    let cancelled = false;
    api
      .insights(days)
      .then((next) => {
        if (cancelled) return;
        setData(next);
        setProblem(null);
      })
      .catch((error: Error) => !cancelled && setProblem(error.message));
    return () => {
      cancelled = true;
    };
  }, [days]);

  const ranges = (
    <div className="ranges" role="group" aria-label="Time range">
      {INSIGHT_RANGES.map((range) => (
        <button key={range} type="button" className={range === days ? "current" : undefined} aria-pressed={range === days} onClick={() => setDays(range)}>
          {range} days
        </button>
      ))}
    </div>
  );

  if (problem) return <p className="issues" role="alert">{problem}</p>;
  if (!data) return ranges;

  const total = (field: "visitors" | "views") => data.insights.days.reduce((sum, day) => sum + day[field], 0);
  const countries = data.breakdowns.countries;

  return (
    <>
      {ranges}
      <dl className="totals">
        <div>
          <dt>Visitors</dt>
          <dd>{total("visitors").toLocaleString("en-GB")}</dd>
        </div>
        <div>
          <dt>Views</dt>
          <dd>{total("views").toLocaleString("en-GB")}</dd>
        </div>
        <div>
          <dt>Countries</dt>
          <dd>{countries.filter((country) => country.name !== UNKNOWN_COUNTRY).length}</dd>
        </div>
      </dl>

      <div className={showGlobe ? "insights-map" : undefined}>
        {showGlobe && (
          <div className="insights-globe">
            <Suspense fallback={null}>
              <VisitorGlobe countries={countries} focused={highlighted} theme={THEME} onUnavailable={() => setShowGlobe(false)} />
            </Suspense>
          </div>
        )}
        <Ranked
          title="Countries"
          empty="No visitors recorded in this range."
          onHighlight={showGlobe ? setHighlighted : undefined}
          rows={countries.map((country) => ({ key: country.name, label: countryName(country.name), value: country.visitors }))}
        />
      </div>

      <div className="insights-grid">
        <Ranked
          title="Cities"
          empty={`No city has ${data.minCityVisitors} or more visitors in this range.`}
          rows={data.cities.map((city) => ({ key: city.name, label: cityName(city.name), value: city.visitors }))}
        />
        <Ranked title="Linking sites" empty="Nobody arrived from another site in this range." rows={plain(data.referrers)} />
        <Ranked title="Arrived from" empty="Nothing recorded in this range." rows={plain(data.breakdowns.sources)} />
        <Ranked title="Most viewed pages" empty="No pages recorded in this range." rows={data.topPages.map((page) => ({ key: page.path, label: page.path, value: page.views }))} />
        <Ranked title="Device" empty="Nothing recorded in this range." rows={plain(data.breakdowns.devices)} />
        <Ranked title="Browser" empty="Nothing recorded in this range." rows={plain(data.breakdowns.browsers)} />
        <Ranked title="Operating system" empty="Nothing recorded in this range." rows={plain(data.breakdowns.systems)} />
      </div>

      <p className="hint">
        Each visitor is counted once a day, on their first page. Cities are listed only from {data.minCityVisitors} visitors up. Linking sites are
        whatever host name a visitor&apos;s browser reported, so they can be made up; the public page shows only the &ldquo;Arrived from&rdquo; names.
      </p>
    </>
  );
}
