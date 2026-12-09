import { INTRO_SEEN_KEY, INTRO_VISITED_KEY } from "./intro";

// Runs as an inline script while the browser reads the page, before anything is painted, so the
// opening sequence is on screen from the very first frame instead of flashing the page first.
// It decides whether this visit gets an intro and records that on <html>; CSS does the rest.
//
//   - Only the home page plays it. Landing on any other page counts as having seen it.
//   - Once per tab: moving around the site and coming back to / never replays it.
//   - Not for visitors who ask for reduced motion.
//   - The full version the first time a browser visits, a short one after that.
//   - If storage is blocked it stays off rather than replaying on every load.
export const INTRO_BOOT_SCRIPT = `(function () {
  try {
    if (location.pathname !== "/") {
      sessionStorage.setItem("${INTRO_SEEN_KEY}", "1");
      return;
    }
    if (sessionStorage.getItem("${INTRO_SEEN_KEY}")) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    sessionStorage.setItem("${INTRO_SEEN_KEY}", "1");
    var root = document.documentElement;
    root.dataset.introMode = localStorage.getItem("${INTRO_VISITED_KEY}") ? "short" : "full";
    localStorage.setItem("${INTRO_VISITED_KEY}", "1");
    root.dataset.intro = "play";
  } catch (error) {}
})();`;
