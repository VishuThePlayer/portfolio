import type { Metadata } from "next";
import { InsightsExplorer } from "@/components/insights-explorer";
import { Page } from "@/components/page";
import { PageHeader } from "@/components/page-header";
import { normalizePath } from "@/components/top-pages";
import { getPosts, getProjects } from "@/lib/content";
import { getNavPages } from "@/lib/navigation";

export const metadata: Metadata = {
  title: "Insights",
  description: "How many people visit this site and where from, in numbers. No cookies, no tracking.",
};

export default function InsightsPage() {
  // Readable names for the paths in the top-pages list.
  const titles: Record<string, string> = {
    ...Object.fromEntries(getNavPages().map((page) => [normalizePath(page.href), page.label])),
    ...Object.fromEntries(getProjects().map((project) => [`/projects/${project.slug}`, project.name])),
    ...Object.fromEntries(getPosts().map((post) => [`/blog/${post.slug}`, post.title])),
  };

  return (
    <Page>
      <PageHeader title="Insights" intro="How many people visit this site, and where from, in numbers." />
      <InsightsExplorer titles={titles} />

      <section className="mt-16 rounded-2xl border border-border p-6">
        <h2 className="font-serif text-xl italic">How this is counted</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          There are no cookies and nothing follows you around. A visit adds to a daily total, and the only thing
          kept to avoid counting the same person twice is a scrambled code made from your connection and browser
          together with the date. It&apos;s different every day, can&apos;t be turned back into an address, and is deleted
          after two days. Search-engine crawlers are ignored, and so is anyone whose browser sends Do Not Track or
          Global Privacy Control.
        </p>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          The country, the kind of device, the browser, the operating system and the site you arrived from are
          counted the same way: each adds one to a daily total, such as &ldquo;visitors from India today&rdquo;, and
          is never stored against you. There is no record of any single visit to look up.
        </p>
        <p className="mt-3 font-mono text-xs text-muted">Map data: Natural Earth, public domain.</p>
      </section>
    </Page>
  );
}
