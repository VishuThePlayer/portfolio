"use client";

import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { useEffect, useSyncExternalStore } from "react";

const FINE_POINTER = "(hover: hover) and (pointer: fine)";

// A small dot that trails the mouse. The real cursor always stays visible; the dot only adds to it.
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

  return hasMouse && !reduceMotion ? <Dot /> : null;
}

function Dot() {
  // Motion values update the DOM directly, so moving the mouse never re-renders React.
  const pointerX = useMotionValue(-100);
  const pointerY = useMotionValue(-100);
  const x = useSpring(pointerX, { stiffness: 500, damping: 40, mass: 0.4 });
  const y = useSpring(pointerY, { stiffness: 500, damping: 40, mass: 0.4 });
  const opacity = useMotionValue(0);
  const scale = useSpring(1, { stiffness: 400, damping: 30 });

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointerX.set(event.clientX);
      pointerY.set(event.clientY);
      opacity.set(1);
    };
    // Over links and buttons the dot shrinks away, so it never covers an icon or a label.
    const onOver = (event: PointerEvent) => {
      const overControl = event.target instanceof Element && event.target.closest("a, button");
      scale.set(overControl ? 0 : 1);
    };
    const onLeaveWindow = () => opacity.set(0);

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver);
    document.documentElement.addEventListener("mouseleave", onLeaveWindow);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      document.documentElement.removeEventListener("mouseleave", onLeaveWindow);
    };
  }, [pointerX, pointerY, opacity, scale]);

  return (
    <motion.div
      aria-hidden="true"
      style={{ x, y, translateX: "-50%", translateY: "-50%", opacity, scale }}
      // `mix-blend-difference` turns the white dot dark over light backgrounds, so it works in both themes.
      className="pointer-events-none fixed top-0 left-0 z-50 size-2.5 rounded-full bg-white mix-blend-difference will-change-transform"
    />
  );
}
