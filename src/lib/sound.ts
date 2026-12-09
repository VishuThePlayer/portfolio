// Click sound for every click on the site, synthesised with the Web Audio API (no audio files).
// The on/off choice is stored in localStorage and shared with the dock's sound toggle.

const STORAGE_KEY = "sound";
const listeners = new Set<() => void>();
let audio: AudioContext | null = null;
let lastPlayedAt = 0;

// Two clicks closer together than this count as one, so a click that two places both report
// (a mouse click on a palette item, which also plays on Enter) is heard once.
const MIN_GAP_MS = 40;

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

// A short tick: a triangle wave sweeping down in pitch with a 45 ms fade. Clicks on controls get
// the full tick; clicks on empty page (`soft`) are lower and quieter.
// Browsers only allow audio after a user gesture, so the AudioContext is created on the first click.
export function playClick({ soft = false } = {}) {
  if (!isSoundOn()) return;
  const now = performance.now();
  if (now - lastPlayedAt < MIN_GAP_MS) return;
  lastPlayedAt = now;

  audio ??= new AudioContext();
  if (audio.state === "suspended") void audio.resume();

  const start = audio.currentTime;
  const tone = audio.createOscillator();
  const volume = audio.createGain();

  tone.type = "triangle";
  tone.frequency.setValueAtTime(soft ? 1200 : 1800, start);
  tone.frequency.exponentialRampToValueAtTime(soft ? 420 : 600, start + 0.03);
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(soft ? 0.028 : 0.05, start + 0.002);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.045);

  tone.connect(volume).connect(audio.destination);
  tone.start(start);
  tone.stop(start + 0.06);
}
