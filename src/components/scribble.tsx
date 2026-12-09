"use client";

import { motion } from "motion/react";

// Handwritten note with an arrow that draws itself, pointing back at the "Get in touch" button.
// Only shown on wide screens, where there's room beside the button.
export function Scribble() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute top-1/2 -left-40 hidden -translate-y-1/2 lg:block">
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7, duration: 0.4 }}
        className="-rotate-6 font-hand text-xl text-muted"
      >
        say hi, I reply fast
      </motion.p>
      <svg viewBox="0 0 120 50" className="ml-16 h-10 w-24 text-muted" fill="none">
        <motion.path
          d="M4 4 C 30 40, 70 46, 108 30 M108 30 l-10 -2 M108 30 l-5 9"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ delay: 0.9, duration: 0.8, ease: "easeInOut" }}
        />
      </svg>
    </div>
  );
}
