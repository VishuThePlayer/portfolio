import { Experience } from "@/components/experience";
import { GithubActivity } from "@/components/github-activity";
import { Hero } from "@/components/hero";
import { Projects } from "@/components/projects";
import { Section } from "@/components/section";
import { StackMarquee } from "@/components/stack-marquee";
import { achievements, education, profile } from "@/content/profile";

export default function Home() {
  return (
    <main id="top" className="mx-auto max-w-2xl px-5 pb-36">
      <Hero />

      <Section id="stack" title="Stack">
        <StackMarquee />
      </Section>

      <Section id="work" title="Experience">
        <Experience />
      </Section>

      <Section id="projects" title="Projects">
        <Projects />
      </Section>

      <Section id="github" title="On GitHub">
        <GithubActivity username={profile.handle} />
      </Section>

      <Section id="education" title="Education">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h3 className="font-medium">{education.school}</h3>
          <p className="font-mono text-xs text-muted">{education.period}</p>
        </div>
        <p className="text-sm text-muted">
          {education.degree} · {education.note}
        </p>
        <ul className="mt-4 list-disc space-y-1.5 pl-4 text-sm text-muted marker:text-border">
          {achievements.map((achievement) => (
            <li key={achievement}>{achievement}</li>
          ))}
        </ul>
      </Section>

      <Section id="contact" title="Say hello">
        <p className="leading-relaxed text-muted">
          Hiring, building something, or just want to talk shop? Email me at{" "}
          <a href={`mailto:${profile.email}`} className="text-foreground underline decoration-accent underline-offset-4">
            {profile.email}
          </a>
          .
        </p>
      </Section>

      <footer className="mt-10 border-t border-border pt-6 font-mono text-xs text-muted">
        © {new Date().getFullYear()} {profile.name}
      </footer>
    </main>
  );
}
