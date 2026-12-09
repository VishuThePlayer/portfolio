import { getExperience } from "@/lib/content";

export function Experience() {
  const experience = getExperience();

  return (
    <ol className="space-y-10">
      {experience.map((job) => (
        <li key={job.company} className="relative border-l border-border pl-6">
          <span aria-hidden="true" className="absolute top-1.5 -left-[5px] size-2.5 rounded-full bg-accent" />

          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h3 className="font-medium">
              {job.role} <span className="text-muted">at</span> {job.company}
            </h3>
            <p className="font-mono text-xs text-muted">{job.period}</p>
          </div>
          <p className="text-sm text-muted">{job.place}</p>

          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-[15px] leading-7 text-muted marker:text-muted/60">
            {job.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
