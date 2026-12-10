import type { Metadata } from "next";
import { Page } from "@/components/page";
import { PageHeader } from "@/components/page-header";
import { BackerList, hasSponsorContent, SponsorTiers } from "@/components/sponsors";
import { getSponsors } from "@/lib/content";

const sponsors = getSponsors();
const DEFAULT_INTRO = "Ways to support the things I build and write.";

export const metadata: Metadata = {
  title: "Sponsor",
  description: DEFAULT_INTRO,
  // While there is nothing to offer, the page is in no menu or sitemap, and search engines are asked to skip it.
  robots: hasSponsorContent(sponsors) ? undefined : { index: false },
};

export default function SponsorPage() {
  const { intro, tiers, backers } = sponsors;

  return (
    <Page>
      <PageHeader title="Sponsor" intro={intro || DEFAULT_INTRO} />

      {!hasSponsorContent(sponsors) && <p className="py-6 text-muted">Nothing here yet.</p>}

      {tiers.length > 0 && (
        <section className="py-6">
          <SponsorTiers tiers={tiers} />
          <p className="mt-4 font-mono text-xs text-muted">Each button opens the payment page of the service that handles it.</p>
        </section>
      )}

      {backers.length > 0 && (
        <section className="py-6">
          <h2 className="mb-4 font-serif text-2xl italic">Backers</h2>
          <BackerList backers={backers} />
        </section>
      )}
    </Page>
  );
}
