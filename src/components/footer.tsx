import { ArrowUpRight, Rss } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ReplayIntroButton } from "@/components/replay-intro-button";
import type { Profile, Social } from "@/lib/content/schema";

// Bottom of every page: a big invitation to get in touch, then every page and profile in one place.
type FooterProps = {
  profile: Profile;
  socials: Social[];
  pages: { href: string; label: string }[];
  /** Shows the RSS link, which only makes sense once something is published. */
  hasPosts: boolean;
};

export function Footer({ profile, socials, pages, hasPosts }: FooterProps) {
  return (
    <footer className="mx-auto max-w-page px-5 pt-16 pb-32">
      <div className="border-t border-border pt-12">
        <p className="font-mono text-xs text-muted">Have an idea, a role or a question?</p>
        <a
          href={`mailto:${profile.email}`}
          data-cursor-label="Say hi"
          className="group mt-2 inline-flex items-center gap-2 font-serif text-4xl italic sm:text-5xl"
        >
          Let&apos;s talk
          <ArrowUpRight
            className="size-8 text-accent transition-transform group-hover:translate-x-1 group-hover:-translate-y-1"
            aria-hidden="true"
          />
        </a>
        <p className="mt-2 text-muted">{profile.email}</p>
      </div>

      <div className="mt-12 grid gap-8 font-mono text-xs sm:grid-cols-3">
        <FooterColumn title="Pages">
          {pages.map((page) => (
            <li key={page.href}>
              <Link href={page.href} className="text-muted transition-colors hover:text-foreground">
                {page.label}
              </Link>
            </li>
          ))}
        </FooterColumn>

        <FooterColumn title="Elsewhere">
          {socials.map((social) => (
            <li key={social.name}>
              <a href={social.href} target="_blank" rel="noreferrer" className="text-muted transition-colors hover:text-foreground">
                {social.label}
              </a>
            </li>
          ))}
        </FooterColumn>

        <FooterColumn title="This site">
          {hasPosts && (
            <li>
              <a href="/blog/feed.xml" className="inline-flex items-center gap-1 text-muted transition-colors hover:text-foreground">
                <Rss className="size-3" aria-hidden="true" /> RSS
              </a>
            </li>
          )}
          <li>
            <a
              href={`https://github.com/${profile.handle}/portfolio`}
              target="_blank"
              rel="noreferrer"
              className="text-muted transition-colors hover:text-foreground"
            >
              Source on GitHub
            </a>
          </li>
          <li>
            <ReplayIntroButton />
          </li>
          <li className="text-muted">
            © {new Date().getFullYear()} {profile.name}
          </li>
        </FooterColumn>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="mb-3 text-foreground">{title}</h2>
      <ul className="space-y-2">{children}</ul>
    </div>
  );
}
