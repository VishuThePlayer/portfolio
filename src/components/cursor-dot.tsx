"use client";

import { ArrowUpRight } from "lucide-react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { useEffect, useState, useSyncExternalStore } from "react";

const FINE_POINTER = "(hover: hover) and (pointer: fine)";

// What the cursor shows depends on what's under it:
//   dot       plain page
//   ring      a link or button (outline only, so the text underneath stays readable)
//   external  a link that leaves the site (ring with an arrow)
//   label     a card that opens a page; its text comes from data-cursor-label="View"
//   hidden    elements with their own hover effect, marked data-cursor="hidden"
export type CursorKind = "dot" | "ring" | "external" | "label" | "hidden";
export type Cursor = { kind: CursorKind; label?: string };

const SIZE: Record<CursorKind, number> = { dot: 10, ring: 36, external: 40, label: 76, hidden: 0 };
const SPRING = { type: "spring", stiffness: 400, damping: 32 } as const;

// Order matters: a link inside a labelled card should show its own ring, not the card's label.
export function cursorFor(target: EventTarget | null): Cursor {
  if (!(target instanceof Element)) return { kind: "dot" };
  if (target.closest("[data-cursor='hidden']")) return { kind: "hidden" };
  if (target.closest("a[target='_blank']")) return { kind: "external" };
  const labelled = target.closest<HTMLElement>("[data-cursor-label]");
  if (labelled) return { kind: "label", label: labelled.dataset.cursorLabel };
  if (target.closest("a, button, summary")) return { kind: "ring" };
  return { kind: "dot" };
}

// The cursor's look, apart from where it is. Also used by the design preview.
export function CursorShape({ cursor, pressed = false }: { cursor: Cursor; pressed?: boolean }) {
  const size = SIZE[cursor.kind];
  // The dot and ring are white and use mix-blend-difference, so they turn dark over light areas and
  // work on both themes. The label disc uses the theme's own colours instead.
  const look =
    cursor.kind === "label"
      ? "bg-foreground text-background"
      : cursor.kind === "ring" || cursor.kind === "external"
        ? "border-[1.5px] border-white text-white mix-blend-difference"
        : "bg-white mix-blend-difference";

  return (
    <motion.div
      animate={{ width: size, height: size, scale: pressed ? 0.85 : 1 }}
      transition={SPRING}
      className={`grid place-items-center overflow-hidden rounded-full font-mono text-xs ${look}`}
    >
      {cursor.kind === "label" && (
        <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.08 }}>
          {cursor.label}
        </motion.span>
      )}
      {cursor.kind === "external" && <ArrowUpRight className="size-4" aria-hidden="true" />}
    </motion.div>
  );
}

// A shape that trails the mouse. The real cursor always stays visible; this only adds to it.
// Mouse users only: hidden on touch screens and for visitors who prefer reduced motion.
export function CursorDot() {
  const hasMouse = useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia(FINE_POINTER);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => window.matchMedia(FINE_POINTER).matches,
    () => false,
  );
  const reduceMotion = useReducedMotion();

  return hasMouse && !reduceMotion ? <TrailingCursor /> : null;
}

function TrailingCursor() {
  // Motion values update the DOM directly, so moving the mouse never re-renders React.
  // Only a change of what's under the mouse (or a press) sets state.
  const pointerX = useMotionValue(-100);
  const pointerY = useMotionValue(-100);
  const x = useSpring(pointerX, { stiffness: 500, damping: 40, mass: 0.4 });
  const y = useSpring(pointerY, { stiffness: 500, damping: 40, mass: 0.4 });
  const opacity = useMotionValue(0);
  const [cursor, setCursor] = useState<Cursor>({ kind: "dot" });
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointerX.set(event.clientX);
      pointerY.set(event.clientY);
      opacity.set(1);
    };
    const onOver = (event: PointerEvent) => {
      const next = cursorFor(event.target);
      // Keep the same object while nothing changed, so React skips the re-render.
      setCursor((current) => (current.kind === next.kind && current.label === next.label ? current : next));
    };
    const onLeaveWindow = () => opacity.set(0);
    const press = () => setPressed(true);
    const release = () => setPressed(false);

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver);
    document.addEventListener("pointerdown", press);
    document.addEventListener("pointerup", release);
    document.documentElement.addEventListener("mouseleave", onLeaveWindow);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerdown", press);
      document.removeEventListener("pointerup", release);
      document.documentElement.removeEventListener("mouseleave", onLeaveWindow);
    };
  }, [pointerX, pointerY, opacity]);

  return (
    <motion.div
      aria-hidden="true"
      style={{ x, y, translateX: "-50%", translateY: "-50%", opacity }}
      className="pointer-events-none fixed top-0 left-0 z-50 will-change-transform"
    >
      <CursorShape cursor={cursor} pressed={pressed} />
    </motion.div>
  );
}
