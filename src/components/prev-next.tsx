import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";

type Neighbour = { href: string; title: string } | undefined;

// "Previous / next" links at the end of a case study or post.
export function PrevNext({ previous, next }: { previous: Neighbour; next: Neighbour }) {
  if (!previous && !next) return null;

  return (
    <nav aria-label="More" className="mt-16 grid gap-3 border-t border-border pt-8 sm:grid-cols-2">
      {previous ? (
        <Link href={previous.href} className="group rounded-xl border border-border p-4 transition-colors hover:bg-subtle">
          <span className="inline-flex items-center gap-1 font-mono text-xs text-muted">
            <ArrowLeft className="size-3.5" aria-hidden="true" /> Previous
          </span>
          <span className="mt-1 block font-serif text-lg">{previous.title}</span>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link href={next.href} className="group rounded-xl border border-border p-4 text-right transition-colors hover:bg-subtle">
          <span className="inline-flex items-center gap-1 font-mono text-xs text-muted">
            Next <ArrowRight className="size-3.5" aria-hidden="true" />
          </span>
          <span className="mt-1 block font-serif text-lg">{next.title}</span>
        </Link>
      )}
    </nav>
  );
}
