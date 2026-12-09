// Shared by the opening sequence, the inline script that decides whether to play it, the cat and the
// command palette. The sequence itself lives in src/components/intro.tsx.

import type { IntroMode } from "./intro-schedule";

/** sessionStorage: this tab has already had its intro, so moving around the site never replays it. */
export const INTRO_SEEN_KEY = "intro:seen";
/** localStorage: this browser has seen the full intro before, so later sessions get the short one. */
export const INTRO_VISITED_KEY = "intro:visited";
/** Fired on window when the intro has finished or been skipped. */
export const INTRO_DONE_EVENT = "intro:done";

/** True while the intro is on screen. The inline script sets data-intro on <html>; the intro clears it. */
export const introIsPlaying = (): boolean => document.documentElement.dataset.intro === "play";

export const introMode = (): IntroMode => (document.documentElement.dataset.introMode === "short" ? "short" : "full");

// Forgets that the intro has played and reloads the home page, which then plays the full version.
export function replayIntro() {
  sessionStorage.removeItem(INTRO_SEEN_KEY);
  localStorage.removeItem(INTRO_VISITED_KEY);
  // A full page load on purpose: the inline script that starts the intro only runs when the document loads.
  window.location.assign(window.location.origin);
}
