"use client";

import { Briefcase, FolderGit2, House, Mail, Moon, PenLine, Search, Sun, Volume2, VolumeX, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useSyncExternalStore, type ReactNode } from "react";
import { OPEN_PALETTE_EVENT } from "@/components/command-palette";
import { iconButton } from "@/components/icon-button";
import type { NavPage } from "@/lib/navigation";
import { isSoundOn, setSoundOn, subscribeToSound } from "@/lib/sound";

const itemClass = `${iconButton} size-10`;
const iconSize = "size-[18px]";

// True only after hydration. Theme and sound choices live in the browser, so the server renders a
// neutral state and the real one appears once mounted, without a hydration mismatch.
const subscribeNever = () => () => {};
const useMounted = () =>
  useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );

// Pages that get a dock button, and their icons. Other pages are in the footer.
const dockIcons: Record<string, LucideIcon> = {
  "/": House,
  "/projects": FolderGit2,
  "/blog": PenLine,
  "/work": Briefcase,
};

export function Dock({ email, pages }: { email: string; pages: NavPage[] }) {
  const pathname = usePathname();
  // "/projects/jarvis/" counts as being on Projects; Home only matches exactly.
  const isCurrent = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <motion.nav
      aria-label="Main"
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.3, type: "spring", stiffness: 260, damping: 24 }}
      className="fixed inset-x-0 bottom-5 z-40 mx-auto flex w-fit items-center gap-1 rounded-full border border-border bg-background/70 p-1.5 shadow-lg ring-1 shadow-black/10 ring-black/5 backdrop-blur-md dark:ring-0"
    >
      {pages
        .filter((page) => dockIcons[page.href])
        .map((page) => {
          const Icon = dockIcons[page.href];
          const current = isCurrent(page.href);
          return (
            <DockItem key={page.href} label={page.label}>
              <Link
                href={page.href}
                aria-label={page.label}
                aria-current={current ? "page" : undefined}
                data-click-sound
                data-cursor="hidden"
                className={`${itemClass} ${current ? "text-foreground" : ""}`}
              >
                <Icon className={iconSize} aria-hidden="true" />
                {current && <span aria-hidden="true" className="absolute bottom-1 size-1 rounded-full bg-accent" />}
              </Link>
            </DockItem>
          );
        })}

      {/* Email is also in the hero and footer, so on narrow phones it gives up its dock spot. */}
      <DockItem label="Email" className="hidden sm:block">
        <a href={`mailto:${email}`} aria-label="Email" data-click-sound data-cursor="hidden" className={itemClass}>
          <Mail className={iconSize} aria-hidden="true" />
        </a>
      </DockItem>

      <span aria-hidden="true" className="mx-1 h-5 w-px bg-border" />
      <DockItem label="Search (Ctrl+K)">
        <button
          type="button"
          aria-label="Search"
          aria-keyshortcuts="Control+K Meta+K"
          data-click-sound
          data-cursor="hidden"
          onClick={() => window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))}
          className={itemClass}
        >
          <Search className={iconSize} aria-hidden="true" />
        </button>
      </DockItem>
      <ThemeToggle />
      <SoundToggle />
    </motion.nav>
  );
}

function DockItem({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <motion.div whileTap={{ scale: 0.92 }} title={label} className={className}>
      {children}
    </motion.div>
  );
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = !useMounted() || resolvedTheme === "dark";

  return (
    <DockItem label="Toggle theme">
      <button
        type="button"
        aria-label="Toggle theme"
        data-click-sound
        data-cursor="hidden"
        onClick={() => setTheme(isDark ? "light" : "dark")}
        className={itemClass}
      >
        {isDark ? <Sun className={iconSize} aria-hidden="true" /> : <Moon className={iconSize} aria-hidden="true" />}
      </button>
    </DockItem>
  );
}

function SoundToggle() {
  const soundOn = useSyncExternalStore(subscribeToSound, isSoundOn, () => true);

  return (
    <DockItem label={soundOn ? "Mute sound effects" : "Turn on sound effects"}>
      {/* The click listener runs after this handler, so turning sound on plays a confirming tick. */}
      <button
        type="button"
        aria-label="Sound effects"
        aria-pressed={soundOn}
        data-click-sound
        data-cursor="hidden"
        onClick={() => setSoundOn(!soundOn)}
        className={itemClass}
      >
        {soundOn ? <Volume2 className={iconSize} aria-hidden="true" /> : <VolumeX className={iconSize} aria-hidden="true" />}
      </button>
    </DockItem>
  );
}
