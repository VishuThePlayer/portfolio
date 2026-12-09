import { describe, expect, it } from "vitest";
import { INTRO_SEEN_KEY, INTRO_VISITED_KEY } from "./intro";
import { INTRO_BOOT_SCRIPT } from "./intro-boot";

type Setup = { path?: string; session?: string[]; local?: string[]; reducedMotion?: boolean; blockedStorage?: boolean };

// Runs the inline script against stand-ins for the browser, and reports what it left behind.
function visit({ path = "/", session = [], local = [], reducedMotion = false, blockedStorage = false }: Setup = {}) {
  const sessionKeys = new Set(session);
  const localKeys = new Set(local);
  const dataset: Record<string, string> = {};
  const storage = (keys: Set<string>) => ({
    getItem: (key: string) => {
      if (blockedStorage) throw new Error("storage is blocked");
      return keys.has(key) ? "1" : null;
    },
    setItem: (key: string) => {
      if (blockedStorage) throw new Error("storage is blocked");
      keys.add(key);
    },
  });

  new Function("location", "sessionStorage", "localStorage", "matchMedia", "document", INTRO_BOOT_SCRIPT)(
    { pathname: path },
    storage(sessionKeys),
    storage(localKeys),
    () => ({ matches: reducedMotion }),
    { documentElement: { dataset } },
  );
  return { play: dataset.intro === "play", mode: dataset.introMode, sessionKeys, localKeys };
}

describe("the intro boot script", () => {
  it("plays the full intro on a first visit to the home page", () => {
    const result = visit();
    expect(result.play).toBe(true);
    expect(result.mode).toBe("full");
  });

  it("remembers the tab and the browser", () => {
    const result = visit();
    expect(result.sessionKeys.has(INTRO_SEEN_KEY)).toBe(true);
    expect(result.localKeys.has(INTRO_VISITED_KEY)).toBe(true);
  });

  it("plays the short version once the browser has been here before", () => {
    const result = visit({ local: [INTRO_VISITED_KEY] });
    expect(result.play).toBe(true);
    expect(result.mode).toBe("short");
  });

  it("doesn't replay within the same tab", () => {
    expect(visit({ session: [INTRO_SEEN_KEY] }).play).toBe(false);
  });

  it("doesn't play on other pages, and counts landing there as having seen it", () => {
    const result = visit({ path: "/projects/jarvis/" });
    expect(result.play).toBe(false);
    expect(result.sessionKeys.has(INTRO_SEEN_KEY)).toBe(true);
  });

  it("stays off for visitors who ask for reduced motion", () => {
    expect(visit({ reducedMotion: true }).play).toBe(false);
  });

  it("stays off, without errors, when storage is blocked", () => {
    expect(visit({ blockedStorage: true }).play).toBe(false);
  });
});
