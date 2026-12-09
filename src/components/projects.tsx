import { ArrowUpRight } from "lucide-react";
import { projects, type Project } from "@/content/profile";
import { SocialIcon } from "@/components/social-icon";

export function Projects() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {projects.map((project) => (
        <li key={project.name}>
          <ProjectCard project={project} />
        </li>
      ))}
    </ul>
  );
}

function ProjectCard({ project }: { project: Project }) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-border p-5 transition-colors hover:bg-subtle">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-serif text-xl">{project.name}</h3>
        {project.status && (
          <span className="rounded-full border border-border px-2 py-0.5 font-mono text-[11px] text-muted">
            {project.status}
          </span>
        )}
      </div>

      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{project.summary}</p>

      <ul className="mt-4 flex flex-wrap gap-1.5">
        {project.tags.map((tag) => (
          <li key={tag} className="rounded-md bg-subtle px-2 py-0.5 font-mono text-[11px] text-muted">
            {tag}
          </li>
        ))}
      </ul>

      {(project.live || project.source) && (
        <div className="mt-4 flex gap-4 text-sm">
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
        </div>
      )}
    </article>
  );
}
