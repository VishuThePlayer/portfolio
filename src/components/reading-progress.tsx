"use client";

import { motion, useScroll, useSpring } from "motion/react";

// A thin accent bar across the top of the window that fills as you read.
export function ReadingProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 30 });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-accent motion-reduce:hidden"
    />
  );
}
