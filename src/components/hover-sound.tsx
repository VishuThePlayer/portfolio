"use client";

import { useEffect } from "react";
import { cursorTarget, type CursorKind } from "@/lib/cursor";
import { playHover, type HoverSound } from "@/lib/sound";

// Which sound each cursor kind makes. Plain page is silent.
const SOUND_FOR: Record<CursorKind, HoverSound | null> = {
  dot: null,
  ring: "control",
  hidden: "control",
  external: "external",
  label: "card",
};

// Plays a short sound when the mouse moves onto anything that changes the cursor: a link, button,
// dock icon, external link or card. It sounds once per element, however the pointer moves inside it.
// Renders nothing. Touch screens have no hover, so only a mouse counts.
export function HoverSound() {
  useEffect(() => {
    let current: Element | null = null;

    const onOver = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const { cursor, element } = cursorTarget(event.target);
      if (element === current) return;
      current = element;

      const sound = SOUND_FOR[cursor.kind];
      if (sound) playHover(sound);
    };

    document.addEventListener("pointerover", onOver);
    return () => document.removeEventListener("pointerover", onOver);
  }, []);

  return null;
}
