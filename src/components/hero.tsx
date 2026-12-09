import { FileText } from "lucide-react";
import { profile, socials } from "@/content/profile";
import { SocialIcon } from "@/components/social-icon";

export function Hero() {
  const initials = profile.name
    .split(" ")
    .map((part) => part[0])
    .join("");

  return (
    <header className="pt-20 pb-10">
      <div className="flex items-center justify-between">
        <div
          aria-hidden="true"
          className="grid size-16 place-items-center rounded-2xl border border-border bg-subtle font-serif text-2xl italic"
        >
          {initials}
        </div>

        {profile.available && (
          <span className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs text-muted">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2 rounded-full bg-accent" />
            </span>
            Open to new roles
          </span>
        )}
      </div>

      <h1 className="mt-8 font-serif text-5xl leading-[1.05] tracking-tight sm:text-6xl">{profile.name}</h1>
      <p className="mt-2 font-mono text-sm text-muted">
        {profile.role} · {profile.location}
      </p>

      <p className="mt-8 text-xl leading-snug text-balance sm:text-2xl">{profile.headline}</p>

      <div className="mt-6 space-y-4 leading-relaxed text-muted">
        {profile.about.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-2">
        <a
          href={`mailto:${profile.email}`}
          className="rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background transition-opacity hover:opacity-85"
        >
          Get in touch
        </a>
        {profile.resumeUrl && (
          <a
            href={profile.resumeUrl}
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm transition-colors hover:bg-subtle"
          >
            <FileText className="size-4" aria-hidden="true" />
            Resume
          </a>
        )}

        <ul className="ml-1 flex items-center gap-1">
          {socials
            .filter((social) => social.name !== "email")
            .map((social) => (
              <li key={social.name}>
                <a
                  href={social.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={social.label}
                  title={social.label}
                  className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-subtle hover:text-foreground"
                >
                  <SocialIcon name={social.name} />
                </a>
              </li>
            ))}
        </ul>
      </div>
    </header>
  );
}
