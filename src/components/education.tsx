import type { Education as EducationContent } from "@/lib/content/schema";

export function Education({ education }: { education: EducationContent }) {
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
