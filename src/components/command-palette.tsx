"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { PaletteLink } from "@/components/command-palette-dialog";

export type { PaletteLink };

// Anything can open the palette by dispatching this event (the dock's search button does).
export const OPEN_PALETTE_EVENT = "command-palette:open";

// Most visits never open the palette, so the dialog and its search library are fetched the first
// time someone does, instead of with every page.
const PaletteDialog = dynamic(() => import("@/components/command-palette-dialog").then((module) => module.PaletteDialog), { ssr: false });

// Opens with Ctrl+K / ⌘K or the dock button.
export function CommandPalette({ links, email }: { links: PaletteLink[]; email: string }) {
  const [open, setOpen] = useState(false);
  const [wanted, setWanted] = useState(false);

  useEffect(() => {
    const show = (next: (current: boolean) => boolean) => {
      setWanted(true);
      setOpen(next);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        show((current) => !current);
      }
    };
    const onOpen = () => show(() => true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_PALETTE_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_PALETTE_EVENT, onOpen);
    };
  }, []);

  return wanted ? <PaletteDialog links={links} email={email} open={open} setOpen={setOpen} /> : null;
}
