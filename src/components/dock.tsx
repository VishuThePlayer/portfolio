"use client";

import { Briefcase, FolderGit2, House, Mail, Moon, Sun, Volume2, VolumeX } from "lucide-react";
import { motion } from "motion/react";
import { useTheme } from "next-themes";
import { useSyncExternalStore, type ReactNode } from "react";
import { iconButton } from "@/components/icon-button";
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

export function Dock({ email }: { email: string }) {
  const links = [
    { href: "/#top", label: "Home", icon: House },
    { href: "/#experience", label: "Experience", icon: Briefcase },
    { href: "/projects", label: "Projects", icon: FolderGit2 },
    { href: `mailto:${email}`, label: "Email", icon: Mail },
  ];

  return (
    <motion.nav
      aria-label="Main"
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.3, type: "spring", stiffness: 260, damping: 24 }}
      className="fixed inset-x-0 bottom-5 z-40 mx-auto flex w-fit items-center gap-1 rounded-full border border-border bg-background/70 p-1.5 shadow-lg ring-1 shadow-black/10 ring-black/5 backdrop-blur-md dark:ring-0"
    >
      {links.map(({ href, label, icon: Icon }) => (
        <DockItem key={label} label={label}>
          <a href={href} aria-label={label} data-click-sound className={itemClass}>
            <Icon className={iconSize} aria-hidden="true" />
          </a>
        </DockItem>
      ))}

      <span aria-hidden="true" className="mx-1 h-5 w-px bg-border" />
      <ThemeToggle />
      <SoundToggle />
    </motion.nav>
  );
}

function DockItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <motion.div whileTap={{ scale: 0.92 }} title={label}>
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
        onClick={() => setSoundOn(!soundOn)}
        className={itemClass}
      >
        {soundOn ? <Volume2 className={iconSize} aria-hidden="true" /> : <VolumeX className={iconSize} aria-hidden="true" />}
      </button>
    </DockItem>
  );
}
