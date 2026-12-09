import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Experience } from "@/components/experience";
import { GithubActivity } from "@/components/github-activity";
import { Hero } from "@/components/hero";
import { PostList } from "@/components/post-list";
import { ProjectGrid } from "@/components/projects";
import { Section } from "@/components/section";
import { StackMarquee } from "@/components/stack-marquee";
import { Toolbox } from "@/components/toolbox";
import { getEducation, getPosts, getProjects, getSite, getUses } from "@/lib/content";
import type { SectionId } from "@/lib/content/schema";

// Which component renders each home section. A section with no renderer yet, or one that returns
// null because it has nothing to show, is skipped, and the numbering closes the gap.
const sectionContent: Partial<Record<SectionId, () => ReactNode>> = {
  stack: () => <StackMarquee />,
  experience: () => <Experience />,
  projects: () => (
    <>
      <ProjectGrid projects={getProjects().slice(0, 3)} featureFirst />
      <SeeAll href="/projects" label="All projects" />
    </>
  ),
  activity: () => <GithubActivity username={getSite().profile.handle} />,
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
    return toolbox.length ? <Toolbox names={toolbox} /> : null;
  },
  education: () => <EducationBlock />,
  contact: () => <ContactBlock />,
};

export default function Home() {
  const visible = getSite()
    .sections.filter((section) => section.enabled)
    .map((section) => ({ ...section, content: sectionContent[section.id]?.() ?? null }))
    .filter((section) => section.content !== null);

  return (
    <main id="top" className="mx-auto max-w-2xl px-5 pb-36">
      <Hero />
      {visible.map((section, index) => (
        <Section key={section.id} id={section.id} index={index + 1} title={section.title}>
          {section.content}
        </Section>
      ))}
    </main>
  );
}

function SeeAll({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="mt-5 inline-flex items-center gap-1 font-mono text-xs text-muted transition-colors hover:text-foreground">
      {label} <ArrowRight className="size-3.5" aria-hidden="true" />
    </Link>
  );
}

function EducationBlock() {
  const education = getEducation();

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="font-medium">{education.school}</h3>
        <p className="font-mono text-xs text-muted">{education.period}</p>
      </div>
      <p className="text-sm text-muted">
        {education.degree} · {education.note}
      </p>
      <ul className="mt-4 list-disc space-y-1.5 pl-4 text-sm text-muted marker:text-muted/60">
        {education.achievements.map((achievement) => (
          <li key={achievement}>{achievement}</li>
        ))}
      </ul>
    </>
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
