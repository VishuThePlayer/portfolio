"use client";

import { animate } from "motion/react";
import { useEffect, useRef } from "react";
import { GREETINGS } from "@/lib/greetings";
import { INTRO_DONE_EVENT, introIsPlaying, introMode } from "@/lib/intro";
import { greetingSchedule } from "@/lib/intro-schedule";

// The opening sequence: one enormous hello after another, each in a different language and script,
// led by the site's green status dot. Every greeting dissolves behind the next, the last one gives
// way to the name, and the name and the dot glide into their places on the page underneath, which
// was already loaded behind the overlay the whole time.
//
// The inline script in src/lib/intro-boot.ts decides whether it plays at all, and CSS in globals.css
// shows the overlay from the first frame. This component only runs the animation and then removes it.

// 1 plays in real time. Raise it while working on the animation to watch it in slow motion.
const TIME_SCALE = 1;
const sec = (milliseconds: number) => (milliseconds / 1000) * TIME_SCALE;

const EASE = [0.22, 1, 0.36, 1] as const;
const GLIDE = { type: "spring", stiffness: 170, damping: 24 } as const;
const FONT_WAIT_MS = 800;
// The travelling dot, in pixels: the size of the avatar's status dot it ends on (size-3).
const DOT_SIZE = 12;

// Thrown to abandon the sequence when the visitor skips it.
class Skipped extends Error {}

// What an animation hands back to wait on.
type Playback = { finished: Promise<unknown> };
const finished = (...playbacks: Playback[]) => Promise.all(playbacks.map((playback) => playback.finished));

export function Intro({ name }: { name: string }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!introIsPlaying() || !root.current) return;
    const overlay = root.current;
    const beats = greetingSchedule(GREETINGS.length, introMode());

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
      // From here the sequence always ends by itself, and on a slow device the failsafe could cut it off mid-glide.
      overlay.style.animation = "none";

      // The dot starts beside the greeting, at whatever size the type gives it. Take it over (it is
      // 12px, scaled to match) so it can stay put while the words change, and travel later.
      const dot = one("dot");
      const slot = one("dot-slot").getBoundingClientRect();
      const atSlot = { x: slot.left + slot.width / 2 - DOT_SIZE / 2, y: slot.top + slot.height / 2 - DOT_SIZE / 2, scale: slot.width / DOT_SIZE };
      await animate(dot, { ...atSlot, opacity: 1 }, { duration: 0 }).finished;
      one("dot-slot").style.visibility = "hidden";

      // Distances follow the size of the type, which follows the width of the screen.
      const em = parseFloat(getComputedStyle(one("lockup")).fontSize);
      const greetings = all("greeting");
      const arrive = (greeting: HTMLElement) => {
        greeting.style.zIndex = "1";
        animate(greeting, { opacity: [0, 1], y: [0.12 * em, 0], filter: [`blur(${0.07 * em}px)`, "blur(0px)"] }, { duration: sec(260), ease: EASE });
      };
      // The word doesn't vanish: it turns green and drifts up out of focus behind the one replacing it.
      const dissolve = (greeting: HTMLElement) => {
        greeting.style.zIndex = "0";
        greeting.style.color = "var(--accent)";
        animate(
          greeting,
          { opacity: [0.55, 0], y: [0, -0.16 * em], scale: [1, 1.05], filter: ["blur(0px)", `blur(${0.09 * em}px)`] },
          { duration: sec(520), ease: "easeOut" },
        );
      };

      // The first greeting is already on screen, drawn by the server.
      await step(wait(sec(beats[0].hold)));
      for (const [turn, beat] of beats.entries()) {
        if (turn === 0) continue;
        dissolve(greetings[beats[turn - 1].index]);
        arrive(greetings[beat.index]);
        // The last greeting rests. The dot beats once, and the skip hint has done its job.
        if (turn === beats.length - 1) {
          animate(dot, { scale: [atSlot.scale, atSlot.scale * 1.5, atSlot.scale] }, { duration: sec(280), delay: sec(160) });
          animate(one("hint"), { opacity: 0 }, { duration: sec(200) });
        }
        await step(wait(sec(beat.hold)));
      }

      // Fonts must be loaded before measuring, or the name would land where the fallback font put it.
      await step(Promise.race([document.fonts.ready, wait(FONT_WAIT_MS / 1000)]));
      dissolve(greetings[beats[beats.length - 1].index]);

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
        // Where the greetings were: the name arrives as the last of them, over the one dissolving.
        const startY = window.innerHeight / 2 - nameBox.height / 2;

        await animate(heading, { x: startX, y: startY }, { duration: 0 }).finished;
        await step(
          finished(
            animate(heading, { opacity: [0, 1], y: [startY + 12, startY], filter: ["blur(6px)", "blur(0px)"] }, { duration: sec(420), ease: EASE }),
          ),
        );
        await step(wait(sec(120)));
        // The name lands exactly on the real heading, and the dot on the avatar's status dot.
        await step(
          finished(
            animate(heading, { x: nameBox.left, y: nameBox.top }, GLIDE),
            animate(dot, { x: statusBox.left, y: statusBox.top, scale: statusBox.width / DOT_SIZE }, GLIDE),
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
  }, []);

  return (
    <div ref={root} aria-hidden="true" className="intro-overlay fixed inset-0 z-[60] place-items-center overflow-hidden">
      <div data-part="backdrop" className="absolute inset-0 bg-background" />

      {/* The type is as large as the longest greeting allows on a phone. The greetings share one
          grid cell and one baseline, each starting right after the dot. */}
      <div data-part="lockup" className="relative flex items-baseline text-[clamp(4rem,21vw,12rem)] leading-none">
        <span data-part="dot-slot" className="mr-[0.14em] size-[0.11em] shrink-0 -translate-y-[0.2em] rounded-full bg-accent" />
        <div className="grid items-baseline justify-items-start">
          {GREETINGS.map(({ text, lang, dir, setting }, index) => (
            <span
              key={lang}
              data-part="greeting"
              lang={lang}
              dir={dir}
              style={
                setting && {
                  fontFamily: setting.fonts,
                  fontSize: `${setting.size}em`,
                  fontWeight: setting.weight,
                  fontStyle: setting.italic && "italic",
                }
              }
              className={`col-start-1 row-start-1 whitespace-nowrap ${setting ? "" : "font-serif tracking-[-0.03em] italic"} ${
                index === 0 ? "intro-first" : "opacity-0"
              }`}
            >
              {text}
            </span>
          ))}
        </div>
      </div>

      <span data-part="dot" className="fixed top-0 left-0 size-3 rounded-full bg-accent opacity-0" />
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
