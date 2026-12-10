import { Download } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Education } from "@/components/education";
import { Experience } from "@/components/experience";
import { PageHeader } from "@/components/page-header";
import { getEducation, getExperience, getSite } from "@/lib/content";
import { Page } from "@/components/page";

export const metadata: Metadata = {
  title: "Work",
  description: "Where I've worked, what I did there, and my resume.",
};

export default function WorkPage() {
  const { resumeUrl } = getSite().profile;

  return (
    <Page>
      <PageHeader title="Work" intro="Where I've worked and what I did there." />

      <Block title="Experience">
        <Experience jobs={getExperience()} />
      </Block>

      <Block title="Education">
        <Education education={getEducation()} />
      </Block>

      {resumeUrl && (
        <Block title="Resume">
          <a
            href={resumeUrl}
            download
            className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background transition-opacity hover:opacity-85"
          >
            <Download className="size-4" aria-hidden="true" />
            Download PDF
          </a>
          {/* Desktop browsers show the PDF inline; phones get the download button only. */}
          <iframe
            src={resumeUrl}
            title="Resume"
            className="mt-6 hidden aspect-[1/1.3] w-full rounded-2xl border border-border sm:block"
          />
        </Block>
      )}
    </Page>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="py-8">
      <h2 className="mb-6 font-serif text-2xl italic">{title}</h2>
      {children}
    </section>
  );
}
