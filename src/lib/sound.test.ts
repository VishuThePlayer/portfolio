import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A stand-in for the Web Audio API that records every note started.
type Played = { wave: string; from: number; peak: number; at: number };
let played: Played[];
let contextsCreated: number;
let clock: number;
let storage: Record<string, string>;
let userActivated: boolean;

function installBrowser({ reducedMotion = false } = {}) {
  played = [];
  contextsCreated = 0;
  clock = 1000;
  storage = {};
  userActivated = false;

  // Each oscillator and its gain node belong to one note; the gain's peak is recorded on that note.
  class FakeAudioContext {
    state = "running";
    currentTime = 0;
    destination = {};
    private building: Played = { wave: "", from: 0, peak: 0, at: 0 };

    constructor() {
      contextsCreated += 1;
    }
    resume() {}
    createOscillator() {
      const note: Played = { wave: "", from: 0, peak: 0, at: 0 };
      this.building = note;
      return {
        set type(value: string) {
          note.wave = value;
        },
        frequency: { setValueAtTime: (hz: number) => (note.from = hz), exponentialRampToValueAtTime() {} },
        connect: (node: unknown) => node,
        start: (when: number) => {
          note.at = when;
          played.push(note);
        },
        stop() {},
      };
    }
    createGain() {
      const note = this.building;
      return {
        gain: { setValueAtTime() {}, linearRampToValueAtTime: (peak: number) => (note.peak = peak), exponentialRampToValueAtTime() {} },
        connect: (node: unknown) => node,
      };
    }
  }

  vi.stubGlobal("AudioContext", FakeAudioContext);
  vi.stubGlobal("localStorage", { getItem: (key: string) => storage[key] ?? null, setItem: (key: string, value: string) => (storage[key] = value) });
  vi.stubGlobal("window", { matchMedia: () => ({ matches: reducedMotion }), addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal("navigator", { get userActivation() { return { hasBeenActive: userActivated }; } });
  vi.stubGlobal("performance", { now: () => clock });
}

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

async function load() {
  return import("./sound");
}

describe("hover sounds", () => {
  it("make one note for a control and two for an external link, and each kind sounds different", async () => {
    installBrowser();
    const { HOVER_SOUNDS } = await load();
    expect(HOVER_SOUNDS.control).toHaveLength(1);
    expect(HOVER_SOUNDS.external).toHaveLength(2);
    expect(HOVER_SOUNDS.card).toHaveLength(1);

    const signature = (notes: { from: number; to: number }[]) => notes.map((n) => `${n.from}>${n.to}`).join(",");
    expect(new Set(Object.values(HOVER_SOUNDS).map(signature)).size).toBe(3);
  });

  it("are all quieter than even the quiet click, and short", async () => {
    installBrowser();
    const { HOVER_SOUNDS, SOFT_CLICK_PEAK } = await load();
    for (const notes of Object.values(HOVER_SOUNDS)) {
      for (const note of notes) {
        expect(note.peak).toBeLessThan(SOFT_CLICK_PEAK);
        expect(note.seconds).toBeLessThanOrEqual(0.1);
        expect(note.wave).toBe("sine");
      }
    }
  });

  it("stay silent, and start no audio, until the visitor has used the page", async () => {
    installBrowser();
    const { playHover } = await load();
    playHover("control");
    expect(played).toHaveLength(0);
    expect(contextsCreated).toBe(0);
  });

  it("play once the visitor has used the page", async () => {
    installBrowser();
    userActivated = true;
    const { playHover } = await load();
    playHover("control");
    expect(played).toHaveLength(1);
    expect(contextsCreated).toBe(1);
  });

  it("play an external link's second note after the first", async () => {
    installBrowser();
    userActivated = true;
    const { playHover } = await load();
    playHover("external");
    expect(played.map((note) => note.from)).toEqual([1100, 1650]);
    expect(played[1].at).toBeGreaterThan(played[0].at);
  });

  it("don't play when sound is switched off", async () => {
    installBrowser();
    userActivated = true;
    storage.sound = "off";
    const { playHover } = await load();
    playHover("card");
    expect(played).toHaveLength(0);
  });

  it("start off for visitors who ask for reduced motion", async () => {
    installBrowser({ reducedMotion: true });
    userActivated = true;
    const { playHover } = await load();
    playHover("card");
    expect(played).toHaveLength(0);
  });

  it("are spaced out, so sweeping across icons doesn't buzz", async () => {
    installBrowser();
    userActivated = true;
    const { playHover } = await load();
    playHover("control");
    clock += 30;
    playHover("control");
    expect(played).toHaveLength(1);
    clock += 60;
    playHover("control");
    expect(played).toHaveLength(2);
  });

  it("work after a click has already started audio, even where the browser can't report activation", async () => {
    installBrowser();
    const { playClick, playHover } = await load();
    playClick();
    clock += 200;
    playHover("control");
    expect(played.map((note) => note.wave)).toEqual(["triangle", "sine"]);
    expect(contextsCreated).toBe(1);
  });
});

describe("click sounds", () => {
  it("still play the full tick on controls and a lower one on empty page", async () => {
    installBrowser();
    const { playClick } = await load();
    playClick();
    clock += 100;
    playClick({ soft: true });
    expect(played.map((note) => note.from)).toEqual([1800, 1200]);
  });

  it("ignore a second click within 40 ms", async () => {
    installBrowser();
    const { playClick } = await load();
    playClick();
    clock += 10;
    playClick();
    expect(played).toHaveLength(1);
  });
});
