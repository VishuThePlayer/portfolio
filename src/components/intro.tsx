"use client";

import { animate, stagger } from "motion/react";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { INTRO_DONE_EVENT, introIsPlaying, introMode } from "@/lib/intro";
import { readTimings, waterfall, type Timings } from "@/lib/intro-timing";

// The opening sequence: a trace of the page load the visitor just made. `GET /` types out, four bars
// draw with this browser's real timings, `200 OK`, then the name and a green dot glide into their
// places on the page underneath, which was already loaded behind the overlay the whole time.
//
// The inline script in src/lib/intro-boot.ts decides whether it plays at all, and CSS in globals.css
// shows the overlay from the first frame. This component only runs the animation and then removes it.

// 1 plays in real time. Raise it while working on the animation to watch it in slow motion.
const TIME_SCALE = 1;
const sec = (milliseconds: number) => (milliseconds / 1000) * TIME_SCALE;

const EASE = [0.22, 1, 0.36, 1] as const;
const GLIDE = { type: "spring", stiffness: 170, damping: 24 } as const;
const FONT_WAIT_MS = 800;
const NO_TIMINGS: Timings = { connect: 0, ttfb: 0, download: 0, hydrate: 0, total: 0 };

// Thrown to abandon the sequence when the visitor skips it.
class Skipped extends Error {}

// This visitor's page-load timings, measured once when the page becomes interactive. Null when no
// intro is playing, so ordinary visits measure nothing. Cached so React always sees the same object.
let measured: Timings | null | undefined;
function measureOnce(): Timings | null {
  if (measured === undefined) {
    const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    measured = introIsPlaying() ? readTimings(navigation, performance.now()) : null;
  }
  return measured;
}
const subscribeNever = () => () => {};

// What an animation hands back to wait on.
type Playback = { finished: Promise<unknown> };
const finished = (...playbacks: Playback[]) => Promise.all(playbacks.map((playback) => playback.finished));

export function Intro({ name }: { name: string }) {
  const root = useRef<HTMLDivElement>(null);
  // Null on the server and until the page is interactive; the rows then show placeholders, hidden at opacity 0.
  const timings = useSyncExternalStore(subscribeNever, measureOnce, () => null);

  useEffect(() => {
    if (!timings || !root.current) return;
    const overlay = root.current;
    const mode = introMode();

    const one = (part: string) => overlay.querySelector<HTMLElement>(`[data-part="${part}"]`)!;
    const all = (part: string) => Array.from(overlay.querySelectorAll<HTMLElement>(`[data-part="${part}"]`));

    // Any input skips ahead. `skip()` makes every `step` below throw, which ends the sequence.
    let skip = () => {};
    const skipSignal = new Promise<never>((_, reject) => {
      skip = () => reject(new Skipped());
    });
    skipSignal.catch(() => undefined);
    const step = <T,>(work: Promise<T>) => Promise.race([work, skipSignal]);
    const wait = (seconds: number) => new Promise<void>((resolve) => window.setTimeout(resolve, seconds * 1000));

    const skipEvents = ["keydown", "pointerdown", "wheel", "touchstart"] as const;
    skipEvents.forEach((type) => window.addEventListener(type, skip, { passive: true }));

    const finish = () => {
      skipEvents.forEach((type) => window.removeEventListener(type, skip));
      document.documentElement.removeAttribute("data-intro");
      document.documentElement.removeAttribute("data-intro-mode");
      window.dispatchEvent(new Event(INTRO_DONE_EVENT));
    };

    async function run() {
      // If the page took so long to load that the CSS failsafe already hid the overlay, there's nothing to show.
      if (getComputedStyle(overlay).visibility === "hidden") return;

      // The dot starts in the header. Take it over so it can travel later.
      const dot = one("dot");
      const slot = one("dot-slot").getBoundingClientRect();
      await animate(dot, { x: slot.left, y: slot.top, opacity: 1 }, { duration: 0 }).finished;
      one("dot-slot").style.visibility = "hidden";

      if (mode === "full") {
        const rows = all("row");
        await step(
          finished(
            animate(rows, { opacity: [0, 1], x: [-8, 0] }, { duration: sec(320), delay: stagger(sec(160)), ease: EASE }),
            animate(all("bar"), { scaleX: [0, 1] }, { duration: sec(320), delay: stagger(sec(160)), ease: EASE }),
          ),
        );
        await step(finished(animate(one("status-line"), { opacity: [0, 1] }, { duration: sec(200) })));
        await step(finished(animate(dot, { scale: [1, 1.6, 1] }, { duration: sec(240) })));
        await step(wait(sec(250)));
        await step(finished(animate([one("status-line"), ...rows], { opacity: 0, y: -8 }, { duration: sec(200), delay: stagger(sec(30)) })));
      }

      // The header line and the skip hint have done their job once the name is about to appear.
      await step(finished(animate([one("header"), one("hint")], { opacity: 0 }, { duration: sec(200) })));

      // Fonts must be loaded before measuring, or the name would land where the fallback font put it.
      await step(Promise.race([document.fonts.ready, wait(FONT_WAIT_MS / 1000)]));

      const target = document.querySelector<HTMLElement>('[data-intro-target="name"]');
      const status = document.querySelector<HTMLElement>('[data-intro-target="status"]');
      if (target && status) {
        const nameBox = target.getBoundingClientRect();
        const statusBox = status.getBoundingClientRect();
        const heading = one("name");
        // Same width as the real heading, so the text wraps the same way on narrow screens.
        heading.style.width = `${nameBox.width}px`;
        const textWidth = one("name-text").getBoundingClientRect().width;
        // A name that fits on one line starts centred; one that wraps starts at the heading's left edge.
        const startX = textWidth < nameBox.width - 2 ? (window.innerWidth - textWidth) / 2 : nameBox.left;
        const startY = window.innerHeight / 2 - nameBox.height / 2;

        await animate(heading, { x: startX, y: startY }, { duration: 0 }).finished;
        await step(
          finished(
            animate(heading, { opacity: [0, 1], y: [startY + 12, startY], filter: ["blur(6px)", "blur(0px)"] }, { duration: sec(420), ease: EASE }),
          ),
        );
        await step(wait(sec(120)));
        // The name lands exactly on the real heading, and the dot on the avatar's status dot (12px, from 8px).
        await step(
          finished(
            animate(heading, { x: nameBox.left, y: nameBox.top }, GLIDE),
            animate(dot, { x: statusBox.left + 2, y: statusBox.top + 2, scale: 1.5 }, GLIDE),
          ),
        );
      }

      // Only now does the background fade, so the real page appears around the name and dot.
      await step(finished(animate(one("backdrop"), { opacity: 0 }, { duration: sec(350), ease: "easeOut" })));
    }

    const play = async () => {
      try {
        await run();
      } catch (error) {
        if (!(error instanceof Skipped)) throw error;
        await animate(overlay, { opacity: 0 }, { duration: 0.25 }).finished;
      }
      finish();
    };

    // Waiting a tick means React's development double-run starts one sequence, not two.
    const start = window.setTimeout(play, 0);
    return () => {
      window.clearTimeout(start);
      skipEvents.forEach((type) => window.removeEventListener(type, skip));
    };
  }, [timings]);

  const rows = waterfall(timings ?? NO_TIMINGS);

  return (
    <div ref={root} aria-hidden="true" className="intro-overlay fixed inset-0 z-[60] place-items-center">
      <div data-part="backdrop" className="absolute inset-0 bg-background">
        <div className="absolute inset-0 bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:16px_16px] opacity-40" />
      </div>

      <div className="relative w-[min(28rem,calc(100vw-3rem))] space-y-4">
        <div data-part="header" className="flex items-center gap-3 font-mono text-[13px] text-muted">
          <span data-part="dot-slot" className="size-2 rounded-full bg-accent" />
          <span className="intro-typed">GET / HTTP/2</span>
        </div>

        <div className="space-y-2.5">
          {rows.map((row) => (
            <div key={row.label} data-part="row" className="grid grid-cols-[4.5rem_1fr_4.5rem] items-center gap-3 opacity-0">
              <span className="font-mono text-[11px] text-muted">{row.label}</span>
              <span className="relative h-1.5 rounded-full bg-border">
                <span
                  data-part="bar"
                  className="absolute inset-y-0 origin-left rounded-full bg-accent"
                  style={{ left: `${row.start * 100}%`, width: `${row.width * 100}%` }}
                />
              </span>
              <span className="text-right font-mono text-[11px] text-foreground tabular-nums">
                {timings ? (row.label === "dns+tls" && row.ms === 0 ? "cached" : `${row.ms} ms`) : "–"}
              </span>
            </div>
          ))}
        </div>

        <p data-part="status-line" className="font-mono text-[13px] opacity-0">
          <span className="text-accent">200</span> <span className="text-muted">OK ·</span> {timings?.total ?? 0} ms
        </p>
      </div>

      <span data-part="dot" className="fixed top-0 left-0 size-2 rounded-full bg-accent opacity-0" />
      {/* Looks exactly like the heading on the page, which this name glides onto. */}
      <p
        data-part="name"
        className="fixed top-0 left-0 font-serif text-5xl leading-[1.05] tracking-[-0.02em] italic opacity-0 sm:text-6xl"
      >
        <span data-part="name-text" className="inline-block">
          {name}
        </span>
      </p>

      <p data-part="hint" className="absolute inset-x-0 bottom-8 text-center font-mono text-[11px] text-muted/70">
        press any key to skip
      </p>
    </div>
  );
}
