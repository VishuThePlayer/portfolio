import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  intro?: ReactNode;
  back?: { href: string; label: string };
  /** Small mono line above the title, e.g. a date or "Live". */
  eyebrow?: ReactNode;
};

// Top of every inner page: a way back, the page title in the serif, and an optional intro line.
export function PageHeader({ title, intro, back = { href: "/", label: "Home" }, eyebrow }: PageHeaderProps) {
  return (
    <header className="pt-16 pb-8">
      <Link
        href={back.href}
        className="inline-flex items-center gap-1.5 font-mono text-xs text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        {back.label}
      </Link>
      {eyebrow && <div className="mt-8 font-mono text-xs text-muted">{eyebrow}</div>}
      <h1 className={`${eyebrow ? "mt-2" : "mt-8"} font-serif text-4xl tracking-[-0.02em] italic sm:text-5xl`}>{title}</h1>
      {intro && <div className="mt-4 text-lg leading-relaxed text-muted">{intro}</div>}
    </header>
  );
}
