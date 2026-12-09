// The site's sounds, synthesised with the Web Audio API (no audio files): a tick on every click and a
// softer, different sound when the pointer moves onto a link, button or card.
// The on/off choice is stored in localStorage and shared with the dock's sound toggle.

const STORAGE_KEY = "sound";
const listeners = new Set<() => void>();
let audio: AudioContext | null = null;
let lastClickAt = 0;
let lastHoverAt = 0;

// Two clicks closer together than this count as one, so a click that two places both report
// (a mouse click on a palette item, which also plays on Enter) is heard once.
const MIN_GAP_MS = 40;
// Hover sounds are spaced a little wider, so sweeping across a row of icons ticks along rather than buzzing.
const HOVER_GAP_MS = 70;

// Default is on, except for visitors who ask their system for reduced motion.
export function isSoundOn(): boolean {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) return saved === "on";
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function setSoundOn(on: boolean) {
  localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  listeners.forEach((notify) => notify());
}

// For useSyncExternalStore: also hears changes made in other tabs.
export function subscribeToSound(notify: () => void) {
  listeners.add(notify);
  const onStorage = (event: StorageEvent) => event.key === STORAGE_KEY && notify();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", onStorage);
  };
}

// One short synthesised note: a wave that glides from one pitch to another and fades out.
type Note = {
  wave: OscillatorType;
  from: number;
  to: number;
  /** Seconds taken to glide from `from` to `to`. */
  glide: number;
  peak: number;
  /** Seconds until it has faded to silence. */
  seconds: number;
  /** Seconds to wait before it starts, to put notes one after another. */
  at?: number;
};

// Browsers only allow audio after a user gesture, so the AudioContext is created when first needed.
function ring({ wave, from, to, glide, peak, seconds, at = 0 }: Note) {
  audio ??= new AudioContext();
  if (audio.state === "suspended") void audio.resume();

  const start = audio.currentTime + at;
  const tone = audio.createOscillator();
  const volume = audio.createGain();

  tone.type = wave;
  tone.frequency.setValueAtTime(from, start);
  tone.frequency.exponentialRampToValueAtTime(to, start + glide);
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(peak, start + 0.002);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + seconds);

  tone.connect(volume).connect(audio.destination);
  tone.start(start);
  tone.stop(start + seconds + 0.015);
}

export const CLICK_PEAK = 0.05;
export const SOFT_CLICK_PEAK = 0.028;

// A short tick: a triangle wave sweeping down in pitch. Clicks on controls get the full tick;
// clicks on empty page (`soft`) are lower and quieter.
export function playClick({ soft = false } = {}) {
  if (!isSoundOn()) return;
  const now = performance.now();
  if (now - lastClickAt < MIN_GAP_MS) return;
  lastClickAt = now;

  ring({ wave: "triangle", from: soft ? 1200 : 1800, to: soft ? 420 : 600, glide: 0.03, peak: soft ? SOFT_CLICK_PEAK : CLICK_PEAK, seconds: 0.045 });
}

export type HoverSound = "control" | "external" | "card";

// Smooth sine waves, so they sound softer than the click's triangle, and each kind is easy to tell apart:
//   control   links, buttons, dock icons: a short rising "pip"
//   external  links that leave the site: two quick notes a fifth apart, rising
//   card      cards that open a page: a lower, rounder note that falls
// All are quieter than the quietest click.
export const HOVER_SOUNDS: Record<HoverSound, Note[]> = {
  control: [{ wave: "sine", from: 880, to: 1100, glide: 0.03, peak: 0.016, seconds: 0.05 }],
  external: [
    { wave: "sine", from: 1100, to: 1100, glide: 0.02, peak: 0.014, seconds: 0.045 },
    { wave: "sine", from: 1650, to: 1650, glide: 0.02, peak: 0.014, seconds: 0.055, at: 0.05 },
  ],
  card: [{ wave: "sine", from: 520, to: 330, glide: 0.05, peak: 0.022, seconds: 0.08 }],
};

export function playHover(kind: HoverSound) {
  if (!isSoundOn()) return;
  // Moving the mouse isn't a click, so browsers keep sound locked until the visitor has used the page once.
  // Until then hovering stays silent instead of starting an audio context that can't play.
  if (!audio && !navigator.userActivation?.hasBeenActive) return;
  const now = performance.now();
  if (now - lastHoverAt < HOVER_GAP_MS) return;
  lastHoverAt = now;

  HOVER_SOUNDS[kind].forEach(ring);
}
