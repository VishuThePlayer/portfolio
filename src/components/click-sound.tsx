"use client";

import { useEffect } from "react";
import { playClick } from "@/lib/sound";

// Anything you can press: clicks here get the full tick, clicks elsewhere get a softer one.
const CONTROLS = "a, button, summary, input, select, textarea, label, [role='button']";

// Plays the click sound for every click on the page. One listener on the document also covers
// keyboard activation (Enter on a link, Space on a button). Renders nothing.
export function ClickSound() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const onControl = event.target instanceof Element && event.target.closest(CONTROLS) !== null;
      playClick({ soft: !onControl });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
