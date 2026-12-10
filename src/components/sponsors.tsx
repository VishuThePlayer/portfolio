import { ArrowUpRight } from "lucide-react";
import type { Sponsors } from "@/lib/content/schema";
import { SeeAll } from "@/components/see-all";

type Tier = Sponsors["tiers"][number];
type Backer = Sponsors["backers"][number];

/** False while there is nothing to offer and nobody to thank; the section and page then stay hidden. */
export const hasSponsorContent = (sponsors: Sponsors): boolean => sponsors.tiers.length > 0 || sponsors.backers.length > 0;

// The tiers, each a card that links to its page on the payment service. Nothing is paid on this site.
export function SponsorTiers({ tiers }: { tiers: Tier[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {tiers.map((tier) => (
        <li key={tier.name} className="flex flex-col gap-3 rounded-2xl border border-border bg-subtle p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h3 className="font-medium">{tier.name}</h3>
            <p className="font-mono text-xs text-muted">{tier.price}</p>
          </div>
          {tier.description && <p className="text-sm leading-relaxed text-muted">{tier.description}</p>}
          <a
            href={tier.href}
            target="_blank"
            rel="noreferrer"
            className="mt-auto inline-flex items-center gap-1 self-start rounded-full bg-foreground px-4 py-1.5 text-sm font-medium text-background transition-opacity hover:opacity-85"
          >
            Sponsor <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </a>
        </li>
      ))}
    </ul>
  );
}

export function BackerList({ backers }: { backers: Backer[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {backers.map((backer) => (
        <li key={backer.name} className="rounded-full border border-border px-3 py-1 text-sm">
          {backer.href ? (
            <a href={backer.href} target="_blank" rel="noreferrer" className="hover:text-accent">
              {backer.name}
            </a>
          ) : (
            backer.name
          )}
        </li>
      ))}
    </ul>
  );
}

// The home page section: who backs the work, and the way to the page with the tiers.
export function SponsorSummary({ sponsors }: { sponsors: Sponsors }) {
  return (
    <>
      {sponsors.backers.length > 0 ? (
        <>
          <p className="mb-4 leading-relaxed text-muted">Thank you to the people backing this work.</p>
          <BackerList backers={sponsors.backers} />
        </>
      ) : (
        <p className="leading-relaxed text-muted">If something I built or wrote helped you, you can support the next thing.</p>
      )}
      {sponsors.tiers.length > 0 && (
        <div>
          <SeeAll href="/sponsor" label="Ways to sponsor" />
        </div>
      )}
    </>
  );
}
