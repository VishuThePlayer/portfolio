"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

const SWAP_EVERY_MS = 2600;

export function RoleRotator({ phrases }: { phrases: readonly string[] }) {
  const [index, setIndex] = useState(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) return;
    const timer = setInterval(() => setIndex((current) => (current + 1) % phrases.length), SWAP_EVERY_MS);
    return () => clearInterval(timer);
  }, [phrases.length, reduceMotion]);

  return (
    <>
      <span className="sr-only">{phrases[0]}</span>
      {/* Every phrase sits in the same grid cell, invisible, so the line keeps the width of the longest one. */}
      <span aria-hidden="true" className="inline-grid font-mono text-accent">
        {phrases.map((phrase) => (
          <span key={phrase} className="invisible col-start-1 row-start-1">
            {phrase}
          </span>
        ))}
        <span className="col-start-1 row-start-1 inline-flex items-center">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={phrases[index]}
              initial={{ y: 8, opacity: 0, filter: "blur(4px)" }}
              animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
              exit={{ y: -8, opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              {phrases[index]}
            </motion.span>
          </AnimatePresence>
          <span className="ml-0.5 inline-block h-[1em] w-[2px] animate-pulse bg-accent" />
        </span>
      </span>
    </>
  );
}
