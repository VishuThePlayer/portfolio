"use client";

import { useEffect, useRef, useState } from "react";
import type { Count } from "../../shared/pulse";
import { countryName, visitorCount } from "../lib/countries";
import landDots from "../lib/globe/land-dots.json";
import { FILL } from "../lib/globe/math";
import { createGlobe, type Globe, type GlobeData, type Rgb } from "../lib/globe/renderer";

/** CSS colours, so the globe follows whichever page it sits on. The defaults are the site's own. */
export type GlobeTheme = { dot: string; accent: string; surface: string; text: string; border: string };

const SITE_THEME: GlobeTheme = {
  dot: "var(--muted)",
  accent: "var(--accent)",
  surface: "var(--background)",
  text: "var(--foreground)",
  border: "var(--border)",
};

type VisitorGlobeProps = {
  countries: Count[];
  /** A country to turn towards and light up, e.g. the one hovered in the list beside the globe. */
  focused?: string | null;
  theme?: GlobeTheme;
  /** Called when the browser can't draw it (no WebGL); the caller keeps showing its list. */
  onUnavailable?: () => void;
};

// Any CSS colour, as the numbers WebGL wants. The browser does the parsing.
function toRgb(color: string): Rgb {
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!context) return [0.5, 0.5, 0.5];
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  return [red / 255, green / 255, blue / 255];
}

type Tip = { code: string; x: number; y: number };

// The globe itself: a canvas, a soft disc behind it for the sphere's body, and a label that
// follows the pointer. It is decoration for sighted mouse and touch users; the list next to it
// says the same thing in text, so this is hidden from assistive technology.
// Loaded on demand (it carries the map data), so import it lazily.
export default function VisitorGlobe({ countries, focused = null, theme = SITE_THEME, onUnavailable }: VisitorGlobeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dotProbe = useRef<HTMLSpanElement>(null);
  const accentProbe = useRef<HTMLSpanElement>(null);
  const globe = useRef<Globe | null>(null);
  const unavailable = useRef(onUnavailable);
  const [tip, setTip] = useState<Tip | null>(null);

  useEffect(() => {
    unavailable.current = onUnavailable;
  }, [onUnavailable]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !dotProbe.current || !accentProbe.current) return;
    const readColors = () => ({
      dot: toRgb(getComputedStyle(dotProbe.current!).color),
      accent: toRgb(getComputedStyle(accentProbe.current!).color),
    });

    const created = createGlobe(canvas, {
      data: landDots as GlobeData,
      colors: readColors(),
      onHover: (code, x, y) => setTip(code ? { code, x, y } : null),
    });
    if (!created) {
      unavailable.current?.();
      return;
    }
    globe.current = created;

    // The light and dark themes swap a class on <html>; the colours are read again when it changes.
    const themeObserver = new MutationObserver(() => created.setColors(readColors()));
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });

    return () => {
      themeObserver.disconnect();
      created.destroy();
      globe.current = null;
    };
  }, []);

  useEffect(() => {
    globe.current?.setVisitors(Object.fromEntries(countries.map((country) => [country.name, country.visitors])));
  }, [countries]);

  useEffect(() => {
    globe.current?.focus(focused);
  }, [focused]);

  const visitorsIn = (code: string) => countries.find((country) => country.name === code)?.visitors ?? 0;

  return (
    <div aria-hidden="true" style={{ position: "relative", width: "100%", aspectRatio: "1", userSelect: "none" }}>
      <span ref={dotProbe} style={{ display: "none", color: theme.dot }} />
      <span ref={accentProbe} style={{ display: "none", color: theme.accent }} />

      {/* The sphere's body: a faint highlight from the upper left, a hairline edge and a glow around it. */}
      <div
        style={{
          position: "absolute",
          inset: `${((1 - FILL) / 2) * 100}%`,
          borderRadius: "50%",
          background: `radial-gradient(circle at 32% 26%, color-mix(in oklab, ${theme.accent} 13%, transparent), color-mix(in oklab, ${theme.accent} 4%, transparent) 52%, color-mix(in oklab, ${theme.text} 5%, transparent) 100%)`,
          boxShadow: `inset 0 0 0 1px ${theme.border}, inset -14px -18px 44px -22px color-mix(in oklab, ${theme.text} 22%, transparent), 0 0 70px -18px color-mix(in oklab, ${theme.accent} 55%, transparent)`,
        }}
      />

      <canvas
        ref={canvasRef}
        // Sideways swipes turn the globe; up and down still scroll the page on a phone.
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", touchAction: "pan-y", cursor: tip ? "pointer" : "grab" }}
      />

      {tip && (
        <div
          style={{
            position: "absolute",
            left: tip.x,
            top: tip.y,
            transform: `translate(${tip.x > 180 ? "calc(-100% - 12px)" : "12px"}, -130%)`,
            pointerEvents: "none",
            whiteSpace: "nowrap",
            padding: "6px 10px",
            borderRadius: 8,
            border: `1px solid ${theme.border}`,
            background: theme.surface,
            color: theme.text,
            fontSize: 12,
            lineHeight: 1.35,
            boxShadow: "0 6px 24px -10px rgb(0 0 0 / 0.35)",
          }}
        >
          <div style={{ fontWeight: 500 }}>{countryName(tip.code)}</div>
          <div style={{ color: visitorsIn(tip.code) > 0 ? theme.accent : theme.dot, fontFamily: "var(--font-mono, ui-monospace, monospace)", fontSize: 11 }}>
            {visitorsIn(tip.code) > 0 ? visitorCount(visitorsIn(tip.code)) : "No visitors in this range"}
          </div>
        </div>
      )}
    </div>
  );
}
