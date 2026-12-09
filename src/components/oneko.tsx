"use client";

import { useEffect } from "react";

// The pixel cat that chases your cursor: https://github.com/adryd325/oneko.js (MIT, files in public/oneko).
// The script stops on its own when the visitor prefers reduced motion.
export function Oneko() {
  useEffect(() => {
    if (document.getElementById("oneko-script")) return;

    const script = document.createElement("script");
    script.id = "oneko-script";
    script.src = "/oneko/oneko.js";
    script.dataset.cat = "/oneko/oneko.gif";
    script.async = true;
    document.body.appendChild(script);
  }, []);

  return null;
}
