"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

const SWAP_EVERY_MS = 2600;
const BOX_SPRING = { type: "spring", stiffness: 320, damping: 32 } as const;
const HANDLE_POSITIONS = ["-top-[3px] -left-[3px]", "-top-[3px] -right-[3px]", "-bottom-[3px] -left-[3px]", "-bottom-[3px] -right-[3px]"];

// The changing phrase under the name, framed like a selection in a design tool: a thin accent
// outline with square handles at the corners. The box springs to the width of each new phrase.
export function RoleRotator({ phrases }: { phrases: readonly string[] }) {
  const [index, setIndex] = useState(0);
  const [widths, setWidths] = useState<number[]>([]);
  const measureRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) return;
    const timer = setInterval(() => setIndex((current) => (current + 1) % phrases.length), SWAP_EVERY_MS);
    return () => clearInterval(timer);
  }, [phrases.length, reduceMotion]);

  // Each phrase is also rendered invisibly so its width can be measured. Measure again once the web
  // font has loaded and whenever a phrase resizes, so the box always fits the text exactly.
  useLayoutEffect(() => {
    const measure = () => setWidths(measureRefs.current.map((element) => element?.offsetWidth ?? 0));
    measure();
    void document.fonts.ready.then(measure);
    const observer = new ResizeObserver(measure);
    measureRefs.current.forEach((element) => element && observer.observe(element));
    return () => observer.disconnect();
  }, [phrases]);

  return (
    <>
      <span className="sr-only">{phrases[0]}</span>
      {/* All phrases share one grid cell, so the line keeps the width of the longest and never reflows. */}
      <span aria-hidden="true" className="inline-grid align-baseline font-mono">
        {phrases.map((phrase, i) => (
          <span
            key={phrase}
            ref={(element) => {
              measureRefs.current[i] = element;
            }}
            className="invisible col-start-1 row-start-1 px-1.5 whitespace-nowrap"
          >
            {phrase}
          </span>
        ))}

        <motion.span
          initial={false}
          animate={{ width: widths[index] || "auto" }}
          transition={reduceMotion ? { duration: 0 } : BOX_SPRING}
          className="relative col-start-1 row-start-1 inline-flex justify-self-start px-1.5 whitespace-nowrap text-foreground ring-1 ring-accent"
        >
          <span className="min-w-0 overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={phrases[index]}
                initial={{ y: 6, opacity: 0, filter: "blur(4px)" }}
                animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
                exit={{ y: -6, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="inline-block"
              >
                {phrases[index]}
              </motion.span>
            </AnimatePresence>
          </span>

          {HANDLE_POSITIONS.map((position) => (
            <span key={position} className={`absolute size-[5px] bg-background ring-1 ring-accent ${position}`} />
          ))}
        </motion.span>
      </span>
    </>
  );
}
