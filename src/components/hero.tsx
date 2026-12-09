import { FileText } from "lucide-react";
import { Banner } from "@/components/banner";
import { HighlightedText } from "@/components/highlighted-text";
import { iconButton } from "@/components/icon-button";
import { RoleRotator } from "@/components/role-rotator";
import { Scribble } from "@/components/scribble";
import { SocialIcon } from "@/components/social-icon";
import { getSite } from "@/lib/content";
import type { Profile, Social } from "@/lib/content/schema";

export function Hero() {
  const { profile, socials } = getSite();

  return (
    <header className="pt-4 pb-10 sm:pt-6">
      <Banner bannerSrc={profile.bannerSrc} />

      <div className="relative -mt-10 flex items-end justify-between px-4 sm:-mt-12">
        <Avatar profile={profile} />
        {profile.available && <AvailableBadge />}
      </div>

      <h1 data-intro-target="name" className="mt-5 font-serif text-5xl leading-[1.05] tracking-[-0.02em] italic sm:text-6xl">{profile.name}</h1>
      <p className="mt-3 text-lg text-muted">
        {profile.role} · building <RoleRotator phrases={profile.roles} />
      </p>

      <div className="mt-6 space-y-4 leading-relaxed text-muted">
        {profile.about.map((paragraph) => (
          <p key={paragraph}>
            <HighlightedText text={paragraph} />
          </p>
        ))}
      </div>

      <div className="relative mt-8 flex flex-wrap items-center gap-2">
        <Scribble />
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
        <SocialLinks socials={socials} />
      </div>
    </header>
  );
}

function Avatar({ profile }: { profile: Profile }) {
  const initials = profile.name
    .split(" ")
    .map((part) => part[0])
    .join("");

  return (
    <div className="relative">
      <div className="grid size-20 place-items-center overflow-hidden rounded-3xl border border-border bg-subtle font-serif text-3xl italic ring-4 ring-background sm:size-24">
        {profile.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- static export serves images as-is
          <img src={profile.avatarUrl} alt={profile.name} className="size-full object-cover" />
        ) : (
          <span aria-hidden="true">{initials}</span>
        )}
      </div>
      <span
        data-intro-target="status"
        aria-hidden="true"
        className="absolute right-0 bottom-0 size-3 rounded-full bg-accent ring-2 ring-background"
      />
    </div>
  );
}

function AvailableBadge() {
  return (
    <span className="mb-1 inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-xs text-muted">
      <span className="relative flex size-2">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60 motion-reduce:hidden" />
        <span className="relative inline-flex size-2 rounded-full bg-accent" />
      </span>
      Open to new roles
    </span>
  );
}

function SocialLinks({ socials }: { socials: Social[] }) {
  return (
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
              data-cursor="hidden"
              className={`${iconButton} size-9`}
            >
              <SocialIcon name={social.name} />
            </a>
          </li>
        ))}
    </ul>
  );
}
