"use client";

import { useEffect } from "react";
import { playClick } from "@/lib/sound";

// Plays the click sound for any element marked with `data-click-sound`. One listener on the
// document covers mouse clicks and keyboard activation. Renders nothing.
export function ClickSound() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("[data-click-sound]")) playClick();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
