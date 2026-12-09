"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { frameOutline, SelectionHandles } from "@/components/selection-frame";

// Mid-tone colours that read on both the dark and the light background.
const FRAME_COLORS = ["#10b981", "#0ea5e9", "#8b5cf6", "#f59e0b", "#f43f5e", "#06b6d4"];

// An important word or phrase. At rest it has a dashed underline as a hint; on hover a selection
// box appears around it in a random colour, never the same colour twice in a row.
export function Highlight({ children }: { children: ReactNode }) {
  const [color, setColor] = useState(FRAME_COLORS[0]);
  const [hovered, setHovered] = useState(false);

  const pickNewColor = () => {
    const others = FRAME_COLORS.filter((option) => option !== color);
    setColor(others[Math.floor(Math.random() * others.length)]);
    setHovered(true);
  };

  return (
    <span
      onMouseEnter={pickNewColor}
      onMouseLeave={() => setHovered(false)}
      style={{ "--frame-color": color } as CSSProperties}
      // nowrap keeps the phrase on one line. A phrase split across two lines would place the
      // absolutely positioned box in the wrong spot.
      className="relative font-medium whitespace-nowrap text-foreground underline decoration-muted/60 decoration-dashed underline-offset-4"
    >
      {children}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-x-1 -inset-y-0.5 transition-opacity duration-150 ${frameOutline} ${
          hovered ? "opacity-100" : "opacity-0"
        }`}
      >
        <SelectionHandles />
      </span>
    </span>
  );
}
