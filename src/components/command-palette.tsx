"use client";

import { Command } from "cmdk";
import { Copy, FileText, FolderGit2, Moon, PenLine, Play, Search, Volume2, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { replayIntro } from "@/lib/intro";
import { isSoundOn, playClick, setSoundOn } from "@/lib/sound";

export type PaletteLink = { href: string; label: string; group: "Pages" | "Projects" | "Writing" };

// Anything can open the palette by dispatching this event (the dock's search button does).
export const OPEN_PALETTE_EVENT = "command-palette:open";

const groupIcons: Record<PaletteLink["group"], LucideIcon> = {
  Pages: FileText,
  Projects: FolderGit2,
  Writing: PenLine,
};

// Search everything on the site and run quick actions. Opens with Ctrl+K / ⌘K or the dock button.
export function CommandPalette({ links, email }: { links: PaletteLink[]; email: string }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_PALETTE_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_PALETTE_EVENT, onOpen);
    };
  }, []);

  // Close first, then act, so the action isn't hidden behind the dialog.
  const run = (action: () => void) => {
    setOpen(false);
    playClick();
    action();
  };

  const groups = (["Pages", "Projects", "Writing"] as const)
    .map((group) => ({ group, items: links.filter((link) => link.group === group) }))
    .filter(({ items }) => items.length > 0);

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="Search the site"
      overlayClassName="fixed inset-0 z-50 bg-background/60 backdrop-blur-sm"
      contentClassName="fixed top-[15vh] left-1/2 z-50 w-[min(92vw,34rem)] -translate-x-1/2 overflow-hidden rounded-2xl border border-border bg-background shadow-2xl shadow-black/30"
    >
      <div className="flex items-center gap-2 border-b border-border px-4">
        <Search className="size-4 text-muted" aria-hidden="true" />
        <Command.Input
          placeholder="Search pages, projects, posts…"
          className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted"
        />
        <kbd className="rounded border border-border px-1.5 font-mono text-[10px] text-muted">Esc</kbd>
      </div>

      <Command.List className="max-h-[min(60vh,24rem)] overflow-y-auto p-2">
        <Command.Empty className="px-3 py-6 text-center text-sm text-muted">Nothing matches that.</Command.Empty>

        {groups.map(({ group, items }) => (
          <Command.Group key={group} heading={group} className={groupClass}>
            {items.map((link) => (
              <PaletteItem
                key={link.href}
                icon={groupIcons[group]}
                label={link.label}
                onSelect={() => run(() => router.push(link.href))}
              />
            ))}
          </Command.Group>
        ))}

        <Command.Group heading="Actions" className={groupClass}>
          <PaletteItem icon={Copy} label="Copy email address" onSelect={() => run(() => void navigator.clipboard.writeText(email))} />
          <PaletteItem
            icon={Moon}
            label={resolvedTheme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            onSelect={() => run(() => setTheme(resolvedTheme === "dark" ? "light" : "dark"))}
          />
          <PaletteItem icon={Volume2} label="Turn sound effects on or off" onSelect={() => run(() => setSoundOn(!isSoundOn()))} />
          <PaletteItem icon={Play} label="Replay the opening intro" onSelect={() => run(replayIntro)} />
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}

// cmdk renders group headings with this attribute, so they're styled from the group's class.
const groupClass = "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:text-muted";

function PaletteItem({ icon: Icon, label, onSelect }: { icon: LucideIcon; label: string; onSelect: () => void }) {
  return (
    <Command.Item
      value={label}
      onSelect={onSelect}
      className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted data-[selected=true]:bg-subtle data-[selected=true]:text-foreground"
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      {label}
    </Command.Item>
  );
}
