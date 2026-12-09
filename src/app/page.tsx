import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Education } from "@/components/education";
import { Experience } from "@/components/experience";
import { GithubActivity } from "@/components/github-activity";
import { Hero } from "@/components/hero";
import { InsightsSummary } from "@/components/insights-summary";
import { PostList } from "@/components/post-list";
import { ProjectGrid } from "@/components/projects";
import { Section } from "@/components/section";
import { StackMarquee } from "@/components/stack-marquee";
import { Toolbox } from "@/components/toolbox";
import { getPosts, getProjects, getSite, getUses } from "@/lib/content";
import type { SectionId } from "@/lib/content/schema";
import { Page } from "@/components/page";

// Which component renders each home section. A section with no renderer yet, or one that returns
// null because it has nothing to show, is skipped, and the numbering closes the gap.
const sectionContent: Partial<Record<SectionId, () => ReactNode>> = {
  stack: () => <StackMarquee />,
  experience: () => (
    <>
      <Experience />
      <SeeAll href="/work" label="Work and resume" />
    </>
  ),
  projects: () => (
    <>
      <ProjectGrid projects={getProjects().slice(0, 3)} featureFirst />
      <SeeAll href="/projects" label="All projects" />
    </>
  ),
  activity: () => <GithubActivity username={getSite().profile.handle} />,
  insights: () => <InsightsSummary minVisitors={getSite().insights.minVisitors} />,
  writing: () => {
    const posts = getPosts();
    if (!posts.length) return null;
    return (
      <>
        <PostList posts={posts.slice(0, 3)} />
        {posts.length > 3 && <SeeAll href="/blog" label="All writing" />}
      </>
    );
  },
  toolbox: () => {
    const { toolbox } = getUses();
    if (!toolbox.length) return null;
    return (
      <>
        <Toolbox names={toolbox} />
        <SeeAll href="/uses" label="Everything I use" />
      </>
    );
  },
  education: () => <Education />,
  contact: () => <ContactBlock />,
};

export default function Home() {
  const visible = getSite()
    .sections.filter((section) => section.enabled)
    .map((section) => ({ ...section, content: sectionContent[section.id]?.() ?? null }))
    .filter((section) => section.content !== null);

  return (
    <Page id="top">
      <Hero />
      {visible.map((section, index) => (
        <Section key={section.id} id={section.id} index={index + 1} title={section.title}>
          {section.content}
        </Section>
      ))}
    </Page>
  );
}

function SeeAll({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="mt-5 inline-flex items-center gap-1 font-mono text-xs text-muted transition-colors hover:text-foreground">
      {label} <ArrowRight className="size-3.5" aria-hidden="true" />
    </Link>
  );
}

function ContactBlock() {
  const { email } = getSite().profile;

  return (
    <p className="leading-relaxed text-muted">
      Hiring, building something, or just want to talk shop? Email me at{" "}
      <a href={`mailto:${email}`} className="text-foreground underline decoration-accent underline-offset-4">
        {email}
      </a>
      .
    </p>
  );
}
