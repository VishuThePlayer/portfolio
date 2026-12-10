import { useState, type ReactNode } from "react";
import { slugOf } from "../../shared/content/parse";
import {
  PostMetaSchema,
  ProjectMetaSchema,
  type Education as EducationContent,
  type Job,
  type Post,
  type Project,
  type SectionId,
  type Site,
  type Sponsors,
  type Testimonial,
  type Uses,
} from "../../shared/content/schema";
import { ContactForm } from "@/components/contact-form";
import { Education } from "@/components/education";
import { Experience } from "@/components/experience";
import { Footer } from "@/components/footer";
import { Hero } from "@/components/hero";
import { Page } from "@/components/page";
import { PostList } from "@/components/post-list";
import { ProjectGrid } from "@/components/projects";
import { Section } from "@/components/section";
import { SeeAll } from "@/components/see-all";
import { hasSponsorContent, SponsorSummary } from "@/components/sponsors";
import { StackMarquee } from "@/components/stack-marquee";
import { TestimonialList } from "@/components/testimonials";
import { Toolbox } from "@/components/toolbox";
import { navPages } from "@/lib/nav-pages";
import { SPONSORS_PATH, TESTIMONIALS_PATH } from "../editors/people";
import { SITE_PATH } from "../editors/site";
import { EDUCATION_PATH, EXPERIENCE_PATH, USES_PATH } from "../editors/work";
import { useContent, type MarkdownValue } from "../store";
import { SiteFrame } from "./site-frame";

const PHONE_WIDTH = 390;
const WORDS_PER_MINUTE = 220;

/** The home page as it would look if every draft and unsaved edit were published now. */
export function HomePreview() {
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  return (
    <>
      <div className="toggles">
        <Toggle options={["desktop", "phone"]} value={device} onChange={setDevice} />
        <Toggle options={["dark", "light"]} value={theme} onChange={setTheme} />
        <p className="hint">Includes drafts and unsaved edits. Live numbers are shown as placeholders.</p>
      </div>
      <SiteFrame title="Home page preview" width={device === "phone" ? PHONE_WIDTH : undefined} theme={theme}>
        <Home />
      </SiteFrame>
    </>
  );
}

function Toggle<T extends string>({ options, value, onChange }: { options: readonly T[]; value: T; onChange: (value: T) => void }) {
  return (
    <div className="toggle" role="group">
      {options.map((option) => (
        <button key={option} type="button" aria-pressed={option === value} onClick={() => onChange(option)}>
          {option}
        </button>
      ))}
    </div>
  );
}

/** Reads the Markdown files of a folder as they are being edited, skipping any whose frontmatter isn't valid yet. */
function useProjectsAndPosts(): { projects: Project[]; posts: Post[] } {
  const content = useContent();
  const files = (folder: string) =>
    content
      .list(folder)
      .filter((file) => file.state !== "deleted")
      .map((file) => ({ slug: slugOf(file.path), ...content.value<MarkdownValue>(file.path) }));

  const projects = files("content/seed/projects/").flatMap(({ slug, meta, body }) => {
    const parsed = ProjectMetaSchema.safeParse(meta);
    return parsed.success ? [{ ...parsed.data, slug, body }] : [];
  });
  const posts = files("content/seed/posts/").flatMap(({ slug, meta, body }) => {
    const parsed = PostMetaSchema.safeParse(meta);
    const readingMinutes = Math.max(1, Math.round(body.split(/\s+/).length / WORDS_PER_MINUTE));
    return parsed.success ? [{ ...parsed.data, slug, body, draft: false, readingMinutes }] : [];
  });

  return {
    projects: projects.sort((a, b) => a.order - b.order),
    posts: posts.sort((a, b) => b.date.getTime() - a.date.getTime()),
  };
}

// Mirrors src/app/page.tsx, with the content coming from the admin's working copies.
function Home() {
  const content = useContent();
  const site = content.value<Site>(SITE_PATH);
  const jobs = content.value<Job[]>(EXPERIENCE_PATH);
  const education = content.value<EducationContent>(EDUCATION_PATH);
  const uses = content.value<Uses>(USES_PATH);
  const testimonials = content.value<Testimonial[]>(TESTIMONIALS_PATH);
  const { projects, posts } = useProjectsAndPosts();
  const sponsors = content.value<Sponsors>(SPONSORS_PATH);
  const optionalPages = { hasPosts: posts.length > 0, hasTestimonials: testimonials.length > 0, hasSponsors: hasSponsorContent(sponsors) };

  const sectionContent: Record<SectionId, () => ReactNode> = {
    stack: () => <StackMarquee stack={site.stack} />,
    experience: () => (
      <>
        <Experience jobs={jobs} />
        <SeeAll href="/work" label="Work and resume" />
      </>
    ),
    projects: () => (
      <>
        <ProjectGrid projects={projects.slice(0, 3)} featureFirst />
        <SeeAll href="/projects" label="All projects" />
      </>
    ),
    activity: () => <LivePlaceholder>GitHub activity loads here on the live site.</LivePlaceholder>,
    insights: () => <LivePlaceholder>Visitor numbers load here on the live site.</LivePlaceholder>,
    writing: () =>
      posts.length ? (
        <>
          <PostList posts={posts.slice(0, 3)} />
          {posts.length > 3 && <SeeAll href="/blog" label="All writing" />}
        </>
      ) : null,
    toolbox: () =>
      uses.toolbox.length ? (
        <>
          <Toolbox names={uses.toolbox} />
          <SeeAll href="/uses" label="Everything I use" />
        </>
      ) : null,
    education: () => <Education education={education} />,
    testimonials: () =>
      testimonials.length ? (
        <>
          <TestimonialList testimonials={testimonials.slice(0, 2)} />
          {testimonials.length > 2 && <SeeAll href="/testimonials" label="All testimonials" />}
        </>
      ) : null,
    sponsors: () => (hasSponsorContent(sponsors) ? <SponsorSummary sponsors={sponsors} /> : null),
    contact: () => <ContactForm email={site.profile.email} disabled />,
  };

  const visible = site.sections
    .filter((section) => section.enabled)
    .map((section) => ({ ...section, content: sectionContent[section.id]?.() ?? null }))
    .filter((section) => section.content !== null);

  return (
    <>
      <Page id="top">
        <Hero profile={site.profile} socials={site.socials} />
        {visible.map((section, index) => (
          <Section key={section.id} id={section.id} index={index + 1} title={section.title} animate={false}>
            {section.content}
          </Section>
        ))}
      </Page>
      <Footer profile={site.profile} socials={site.socials} pages={navPages(optionalPages)} hasPosts={optionalPages.hasPosts} />
    </>
  );
}

// Styled inline: the site's stylesheet only has the classes the site itself uses.
function LivePlaceholder({ children }: { children: ReactNode }) {
  return (
    <p style={{ margin: 0, padding: "1.5rem", border: "1px dashed var(--border)", borderRadius: "1rem", color: "var(--muted)", fontSize: "0.875rem" }}>
      {children}
    </p>
  );
}
