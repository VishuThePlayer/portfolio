"use client";

import { useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { RankedList } from "@/components/ranked-list";
import { countryName } from "@/lib/countries";
import { UNKNOWN_COUNTRY, type Count } from "../../shared/pulse";

// The globe and its map data are a separate download, fetched only when this section is about to
// be seen. No other page, and no visitor who never scrolls this far, pays for it.
const VisitorGlobe = dynamic(() => import("@/components/visitor-globe"), {
  ssr: false,
  loading: () => <div className="mx-auto aspect-square w-[88%] animate-pulse rounded-full bg-subtle" />,
});

const SHOWN_AT_FIRST = 8;

// Where visitors are: a globe to look at and a ranked list that says the same thing in words.
// The list is the real content. The globe is left out for anyone who asks for reduced motion,
// and wherever the browser can't draw it.
export function VisitorMap({ countries }: { countries: Count[] }) {
  const reduceMotion = useReducedMotion();
  const section = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (!section.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: "300px" },
    );
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);

  const withGlobe = !reduceMotion && !unavailable;
  const shown = showAll ? countries : countries.slice(0, SHOWN_AT_FIRST);

  return (
    <div ref={section} className={withGlobe ? "grid items-center gap-8 sm:grid-cols-2" : undefined}>
      {withGlobe && (
        <div className="mx-auto w-full max-w-[22rem] sm:max-w-none">
          {near && <VisitorGlobe countries={countries} focused={highlighted} onUnavailable={() => setUnavailable(true)} />}
        </div>
      )}

      <div>
        <RankedList
          showShare
          empty="No visitors recorded in this range."
          onHighlight={withGlobe ? setHighlighted : undefined}
          items={shown.map((country) => ({
            key: country.name,
            label: countryName(country.name),
            detail: country.name === UNKNOWN_COUNTRY ? undefined : country.name,
            value: country.visitors,
          }))}
        />
        {countries.length > SHOWN_AT_FIRST && (
          <button
            type="button"
            aria-expanded={showAll}
            onClick={() => setShowAll(!showAll)}
            className="mt-4 font-mono text-xs text-muted underline decoration-accent underline-offset-4 hover:text-foreground"
          >
            {showAll ? "Show fewer" : `Show all ${countries.length} countries`}
          </button>
        )}
      </div>
    </div>
  );
}
