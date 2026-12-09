import type { ReactNode } from "react";

type SectionProps = {
  id: string;
  title: string;
  children: ReactNode;
};

export function Section({ id, title, children }: SectionProps) {
  return (
    <section id={id} className="scroll-mt-16 py-10">
      <h2 className="mb-6 font-serif text-3xl tracking-tight italic">{title}</h2>
      {children}
    </section>
  );
}
