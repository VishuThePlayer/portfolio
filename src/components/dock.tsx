"use client";

import { Briefcase, FolderGit2, House, Mail, Moon, Sun } from "lucide-react";
import { motion } from "motion/react";
import { useTheme } from "next-themes";
import { useSyncExternalStore, type ReactNode } from "react";
import { profile } from "@/content/profile";

const links = [
  { href: "#top", label: "Home", icon: House },
  { href: "#work", label: "Experience", icon: Briefcase },
  { href: "#projects", label: "Projects", icon: FolderGit2 },
  { href: `mailto:${profile.email}`, label: "Email", icon: Mail },
];

export function Dock() {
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
          <a href={href} aria-label={label} className={itemClass}>
            <Icon className="size-[18px]" aria-hidden="true" />
          </a>
        </DockItem>
      ))}

      <span aria-hidden="true" className="mx-1 h-5 w-px bg-border" />
      <ThemeToggle />
    </motion.nav>
  );
}

const itemClass =
  "grid size-10 place-items-center rounded-full text-muted transition-colors hover:bg-subtle hover:text-foreground";

function DockItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <motion.div whileHover={{ y: -3 }} whileTap={{ scale: 0.92 }} title={label}>
      {children}
    </motion.div>
  );
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  // The theme is only known in the browser; render a neutral icon on the server to avoid a mismatch.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const isDark = !mounted || resolvedTheme === "dark";

  return (
    <DockItem label="Toggle theme">
      <button
        type="button"
        aria-label="Toggle theme"
        onClick={() => setTheme(isDark ? "light" : "dark")}
        className={itemClass}
      >
        {isDark ? <Sun className="size-[18px]" aria-hidden="true" /> : <Moon className="size-[18px]" aria-hidden="true" />}
      </button>
    </DockItem>
  );
}
