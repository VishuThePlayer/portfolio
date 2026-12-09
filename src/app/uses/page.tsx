import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { getUses } from "@/lib/content";
import { Page } from "@/components/page";

export const metadata: Metadata = {
  title: "Uses",
  description: "The editor, tools and services I use to build and run things.",
};

export default function UsesPage() {
  const { groups } = getUses();

  return (
    <Page>
      <PageHeader title="Uses" intro="The editor, tools and services I use to build and run things." />

      {groups.map((group) => (
        <section key={group.title} className="py-6">
          <h2 className="mb-4 font-serif text-2xl italic">{group.title}</h2>
          <ul className="divide-y divide-border border-y border-border">
            {group.items.map((item) => (
              <li key={item.name} className="flex items-baseline justify-between gap-4 py-3">
                <span className="font-medium">
                  {item.href ? (
                    <a href={item.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-accent">
                      {item.name} <ArrowUpRight className="size-3.5 text-muted" aria-hidden="true" />
                    </a>
                  ) : (
                    item.name
                  )}
                </span>
                <span className="text-right text-sm text-muted">{item.note}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Page>
  );
}
