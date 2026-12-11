import type { Metadata } from "next";
import { Caveat, Fraunces, Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { ClickSound } from "@/components/click-sound";
import { CommandPalette, type PaletteLink } from "@/components/command-palette";
import { CursorDot } from "@/components/cursor-dot";
import { Dock } from "@/components/dock";
import { Footer } from "@/components/footer";
import { HoverSound } from "@/components/hover-sound";
import { InlineScript } from "@/components/inline-script";
import { Intro } from "@/components/intro";
import { Oneko } from "@/components/oneko";
import { PulseProvider } from "@/components/pulse-provider";
import { getPosts, getProjects, getSite } from "@/lib/content";
import { INTRO_BOOT_SCRIPT } from "@/lib/intro-boot";
import { getNavPages } from "@/lib/navigation";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

// Only the hero's handwritten note uses it, on wide screens, so it is fetched when that is drawn and not before.
const caveat = Caveat({ variable: "--font-caveat", subsets: ["latin"], weight: "600", preload: false });

const { profile, socials } = getSite();

// Everything the command palette can jump to.
const paletteLinks: PaletteLink[] = [
  ...getNavPages().map((page) => ({ href: page.href, label: page.label, group: "Pages" as const })),
  ...getProjects().map((project) => ({ href: `/projects/${project.slug}`, label: project.name, group: "Projects" as const })),
  ...getPosts().map((post) => ({ href: `/blog/${post.slug}`, label: post.title, group: "Writing" as const })),
];
const description = `${profile.role} in ${profile.location}. ${profile.headline}`;

export const metadata: Metadata = {
  metadataBase: new URL(profile.siteUrl),
  title: { default: profile.name, template: `%s · ${profile.name}` },
  description,
  openGraph: { title: profile.name, description, url: "/", siteName: profile.name, type: "website" },
  twitter: { card: "summary_large_image", title: profile.name, description },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // next-themes sets the theme class before React hydrates, so the server and client markup differ on <html>.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} ${caveat.variable} antialiased`}
    >
      <body className="min-h-dvh font-sans">
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
          {/* First in the page, so the intro covers everything below it from the first paint. */}
          <InlineScript code={INTRO_BOOT_SCRIPT} />
          <Intro name={profile.name} />
          <PulseProvider>{children}</PulseProvider>
          <Footer profile={profile} socials={socials} pages={getNavPages()} hasPosts={getPosts().length > 0} />
          <Dock email={profile.email} pages={getNavPages()} />
          <Oneko />
          <CursorDot />
          <ClickSound />
          <HoverSound />
          <CommandPalette links={paletteLinks} email={profile.email} />
        </ThemeProvider>
      </body>
    </html>
  );
}
