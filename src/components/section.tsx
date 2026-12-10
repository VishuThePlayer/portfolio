"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

type SectionProps = {
  id: string;
  index: number;
  title: string;
  children: ReactNode;
  /** False draws the content in place, with no fade. The admin's preview uses it. */
  animate?: boolean;
};

// A page section: numbered heading, and content that fades up the first time it scrolls into view.
export function Section({ id, index, title, children, animate = true }: SectionProps) {
  return (
    <section id={id} className="scroll-mt-16 py-10">
      <h2 className="mb-6 flex items-baseline gap-3 font-serif text-3xl tracking-tight italic">
        <span className="font-mono text-xs text-accent not-italic">{String(index).padStart(2, "0")}</span>
        {title}
      </h2>
      {animate ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.div>
      ) : (
        <div>{children}</div>
      )}
    </section>
  );
}
