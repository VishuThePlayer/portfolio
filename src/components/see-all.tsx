import { ArrowRight } from "lucide-react";
import Link from "next/link";

// The small "more of this" link under a home page section.
export function SeeAll({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="mt-5 inline-flex items-center gap-1 font-mono text-xs text-muted transition-colors hover:text-foreground">
      {label} <ArrowRight className="size-3.5" aria-hidden="true" />
    </Link>
  );
}
