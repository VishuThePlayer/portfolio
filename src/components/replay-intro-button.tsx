"use client";

import { replayIntro } from "@/lib/intro";

// A footer link that plays the opening sequence again, for the owner and the curious.
export function ReplayIntroButton() {
  return (
    <button type="button" onClick={replayIntro} className="text-muted transition-colors hover:text-foreground">
      Replay intro
    </button>
  );
}
