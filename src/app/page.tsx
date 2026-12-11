import type { ReactNode } from "react";
import { CodeforcesStats } from "@/components/codeforces-stats";
import { Education } from "@/components/education";
import { Experience } from "@/components/experience";
import { GithubActivity } from "@/components/github-activity";
import { Hero } from "@/components/hero";
import { InsightsSummary } from "@/components/insights-summary";
import { PostList } from "@/components/post-list";
import { ProjectGrid } from "@/components/projects";
import { Section } from "@/components/section";
import { SeeAll } from "@/components/see-all";
import { hasSponsorContent, SponsorSummary } from "@/components/sponsors";
import { StackMarquee } from "@/components/stack-marquee";
import { TestimonialList } from "@/components/testimonials";
import { Toolbox } from "@/components/toolbox";
import { getEducation, getExperience, getPosts, getProjects, getSite, getSponsors, getTestimonials, getUses } from "@/lib/content";
import type { SectionId } from "@/lib/content/schema";
import { getContributions } from "@/lib/contributions";
import { Page } from "@/components/page";

const HOME_TESTIMONIALS = 2;

// Which component renders each home section. A section with no renderer yet, or one that returns
// null because it has nothing to show, is skipped, and the numbering closes the gap.
const sectionContent: Partial<Record<SectionId, () => ReactNode>> = {
  stack: () => <StackMarquee stack={getSite().stack} />,
  experience: () => (
    <>
      <Experience jobs={getExperience()} />
      <SeeAll href="/work" label="Work and resume" />
    </>
  ),
  projects: () => (
    <>
      <ProjectGrid projects={getProjects().slice(0, 3)} featureFirst />
      <SeeAll href="/projects" label="All projects" />
    </>
  ),
  activity: () => <Activity username={getSite().profile.handle} />,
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
  education: () => <Education education={getEducation()} />,
  testimonials: () => {
    const testimonials = getTestimonials();
    if (!testimonials.length) return null;
    return (
      <>
        <TestimonialList testimonials={testimonials.slice(0, HOME_TESTIMONIALS)} />
        {testimonials.length > HOME_TESTIMONIALS && <SeeAll href="/testimonials" label="All testimonials" />}
      </>
    );
  },
  sponsors: () => {
    const sponsors = getSponsors();
    return hasSponsorContent(sponsors) ? <SponsorSummary sponsors={sponsors} /> : null;
  },
};

async function Activity({ username }: { username: string }) {
  return (
    <>
      <GithubActivity username={username} builtWith={await getContributions(username)} />
      <CodeforcesStats />
    </>
  );
}

export default function Home() {
  const site = getSite();
  const visible = site.sections.filter((section) => section.enabled)
    .map((section) => ({ ...section, content: sectionContent[section.id]?.() ?? null }))
    .filter((section) => section.content !== null);

  return (
    <Page id="top">
      <Hero profile={site.profile} socials={site.socials} />
      {visible.map((section, index) => (
        <Section key={section.id} id={section.id} index={index + 1} title={section.title}>
          {section.content}
        </Section>
      ))}
    </Page>
  );
}
