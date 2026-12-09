import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { ProjectCover } from "@/components/project-cover";
import { SocialIcon } from "@/components/social-icon";
import type { Project } from "@/lib/content/schema";

// A grid of project cards. With `featureFirst`, the first card spans the full width.
export function ProjectGrid({ projects, featureFirst = false }: { projects: Project[]; featureFirst?: boolean }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {projects.map((project, index) => {
        const featured = featureFirst && index === 0;
        return (
          <li key={project.slug} className={featured ? "sm:col-span-2" : undefined}>
            <ProjectCard project={project} featured={featured} />
          </li>
        );
      })}
    </ul>
  );
}

function ProjectCard({ project, featured }: { project: Project; featured: boolean }) {
  return (
    <article
      data-cursor-label="View"
      className={`group relative h-full overflow-hidden rounded-2xl border border-border bg-subtle/40 transition-transform duration-300 hover:-translate-y-1 ${
        featured ? "sm:grid sm:grid-cols-2" : "flex flex-col"
      }`}
    >
      <ProjectCover
        name={project.cover}
        className={featured ? "sm:aspect-auto sm:h-full sm:border-r sm:border-b-0" : undefined}
      />

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-serif text-xl">
            {/* The ::after layer stretches this link over the whole card. */}
            <Link href={`/projects/${project.slug}`} className="after:absolute after:inset-0">
              {project.name}
            </Link>
          </h3>
          {project.status && <StatusBadge label={project.status} />}
        </div>

        <p className="mt-2 flex-1 text-[15px] leading-relaxed text-muted">{project.summary}</p>

        <ul className="mt-4 flex flex-wrap gap-1.5">
          {project.tags.map((tag) => (
            <li key={tag} className="rounded-md bg-subtle px-2 py-0.5 font-mono text-[11px] text-muted">
              {tag}
            </li>
          ))}
        </ul>

        {(project.live || project.source) && (
          // `relative` lifts these links above the card-wide link so each one is clickable on its own.
          <div className="relative mt-4 flex gap-4 text-sm">
            <ProjectLinks project={project} />
          </div>
        )}
      </div>
    </article>
  );
}

export function ProjectLinks({ project }: { project: Project }) {
  return (
    <>
      {project.live && (
        <a href={project.live} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-accent">
          Live <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </a>
      )}
      {project.source && (
        <a href={project.source} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-accent">
          <SocialIcon name="github" className="size-3.5" /> Source
        </a>
      )}
    </>
  );
}

export function StatusBadge({ label }: { label: string }) {
  const live = label.toLowerCase() === "live";

  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border px-2 py-0.5 font-mono text-[11px] text-muted">
      <span className="relative flex size-1.5">
        <span
          className={`absolute inline-flex size-full animate-ping rounded-full opacity-60 motion-reduce:hidden ${live ? "bg-accent" : "bg-amber-400"}`}
        />
        <span className={`relative inline-flex size-1.5 rounded-full ${live ? "bg-accent" : "bg-amber-400"}`} />
      </span>
      {label}
    </span>
  );
}
