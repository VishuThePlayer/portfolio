import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { PrevNext } from "@/components/prev-next";
import { ProjectCover } from "@/components/project-cover";
import { ProjectLinks, StatusBadge } from "@/components/projects";
import { SystemDiagram } from "@/components/system-diagram";
import { getProject, getProjects } from "@/lib/content";
import { isDiagramName } from "@/lib/diagram";
import { splitAtDiagram } from "@/lib/diagram/scene";
import { renderMarkdown } from "@/lib/markdown";
import { Page } from "@/components/page";

// Static export: every project page is built ahead of time, and unknown slugs are a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return getProjects().map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({ params }: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const project = getProject((await params).slug);
  return project ? { title: project.name, description: project.summary } : {};
}

export default async function ProjectPage({ params }: PageProps<"/projects/[slug]">) {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) notFound();

  // A case study may place a system diagram between two of its paragraphs.
  const { before, diagram, after } = splitAtDiagram(project.body);
  const [lead, rest] = await Promise.all([renderMarkdown(before), renderMarkdown(after)]);
  const all = getProjects();
  const index = all.findIndex((item) => item.slug === slug);
  const neighbour = (offset: number) => {
    const item = all[index + offset];
    return item && { href: `/projects/${item.slug}`, title: item.name };
  };

  return (
    <Page>
      <PageHeader
        title={project.name}
        intro={project.summary}
        back={{ href: "/projects", label: "All projects" }}
        eyebrow={project.status && <StatusBadge label={project.status} />}
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <ul className="flex flex-wrap gap-1.5">
          {project.tags.map((tag) => (
            <li key={tag} className="rounded-md bg-subtle px-2 py-0.5 font-mono text-[11px] text-muted">
              {tag}
            </li>
          ))}
        </ul>
        <div className="flex gap-4 text-sm">
          <ProjectLinks project={project} />
        </div>
      </div>

      <div className="mt-8 overflow-hidden rounded-2xl border border-border">
        <ProjectCover name={project.cover} className="border-b-0" />
      </div>

      {/* Built from the project's Markdown at build time; raw HTML in the source is stripped. */}
      <article className="mt-10">
        <div className="prose" dangerouslySetInnerHTML={{ __html: lead.html }} />
        {isDiagramName(diagram) && <SystemDiagram name={diagram} />}
        {rest.html && <div className="prose" dangerouslySetInnerHTML={{ __html: rest.html }} />}
      </article>

      <PrevNext previous={neighbour(-1)} next={neighbour(1)} />
    </Page>
  );
}
