// Click sound for a few UI controls, synthesised with the Web Audio API (no audio files).
// The on/off choice is stored in localStorage and shared with the dock's sound toggle.

const STORAGE_KEY = "sound";
const listeners = new Set<() => void>();
let audio: AudioContext | null = null;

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

// A short, soft tick: a triangle wave sweeping down from 1800 to 600 Hz with a 45 ms fade.
// Browsers only allow audio after a user gesture, so the AudioContext is created on the first click.
export function playClick() {
  if (!isSoundOn()) return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") void audio.resume();

  const now = audio.currentTime;
  const tone = audio.createOscillator();
  const volume = audio.createGain();

  tone.type = "triangle";
  tone.frequency.setValueAtTime(1800, now);
  tone.frequency.exponentialRampToValueAtTime(600, now + 0.03);
  volume.gain.setValueAtTime(0, now);
  volume.gain.linearRampToValueAtTime(0.05, now + 0.002);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

  tone.connect(volume).connect(audio.destination);
  tone.start(now);
  tone.stop(now + 0.06);
}
