"use client";

import { useEffect } from "react";
import { INTRO_DONE_EVENT, introIsPlaying } from "@/lib/intro";

// The pixel cat that chases your cursor: https://github.com/adryd325/oneko.js (MIT, files in public/oneko).
// The script stops on its own when the visitor prefers reduced motion. During the opening sequence the
// cat waits, since it would otherwise sit on top of the overlay.
export function Oneko() {
  useEffect(() => {
    const addCat = () => {
      if (document.getElementById("oneko-script")) return;

      const script = document.createElement("script");
      script.id = "oneko-script";
      script.src = "/oneko/oneko.js";
      script.dataset.cat = "/oneko/oneko.gif";
      script.async = true;
      document.body.appendChild(script);
    };

    if (!introIsPlaying()) {
      addCat();
      return;
    }
    window.addEventListener(INTRO_DONE_EVENT, addCat, { once: true });
    return () => window.removeEventListener(INTRO_DONE_EVENT, addCat);
  }, []);

  return null;
}
