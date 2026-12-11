"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { diagrams, type DiagramName } from "@/lib/diagram";
import { createPlayer, type Player, type View } from "@/lib/diagram/player";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

const roundButton =
  "grid size-9 place-items-center rounded-full border border-border text-muted transition-colors hover:border-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

// The player's controls: which flow, play or pause, one step back or on, and what the current
// step means in words. Loaded on demand by system-diagram-live.tsx, never rendered on the server.
// Visitors who ask for reduced motion get the same controls without the play button: the diagram
// stands still and they step through it.
export default function SystemDiagramControls({ name }: { name: DiagramName }) {
  const scene = diagrams[name];
  const anchor = useRef<HTMLDivElement>(null);
  const player = useRef<Player | null>(null);
  const [view, setView] = useState<View>({ flow: 0, step: 0 });
  const [still, setStill] = useState(() => window.matchMedia(REDUCED_MOTION).matches);
  const [playing, setPlaying] = useState(() => !window.matchMedia(REDUCED_MOTION).matches);

  useEffect(() => {
    const root = anchor.current?.closest<HTMLElement>("[data-diagram]");
    if (!root) return;
    const created = createPlayer(root, scene, {
      onView: setView,
      onPick: (picked) => {
        setPlaying(false);
        created.show(picked);
      },
    });
    player.current = created;

    // Drawing stops while the diagram is off screen or the tab is in the background.
    let onScreen = false;
    const report = () => created.setVisible(onScreen && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      report();
    });
    observer.observe(root);
    document.addEventListener("visibilitychange", report);

    const motion = window.matchMedia(REDUCED_MOTION);
    const onMotion = () => {
      setStill(motion.matches);
      if (motion.matches) setPlaying(false);
    };
    motion.addEventListener("change", onMotion);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", report);
      motion.removeEventListener("change", onMotion);
      created.destroy();
      player.current = null;
    };
  }, [scene]);

  useEffect(() => {
    player.current?.setPlaying(playing);
  }, [playing]);

  const flow = scene.flows[view.flow];
  const step = flow.steps[view.step];
  const label = scene.nodes.find((node) => node.id === step.node)?.label;

  const stepBy = (offset: 1 | -1) => {
    setPlaying(false);
    player.current?.step(offset);
  };

  return (
    // Phones: the flows, then the step and the buttons side by side, then the words.
    // Wider: the buttons move up beside the flows.
    <div ref={anchor} className="grid grid-cols-[minmax(0,1fr)_auto] content-start items-center gap-x-3">
      <div role="group" aria-label="Flow to follow" className="col-span-2 flex w-fit max-w-full gap-0.5 rounded-full border border-border bg-background p-0.5 md:col-span-1">
        {scene.flows.map((item, index) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={index === view.flow}
            onClick={() => player.current?.show({ flow: index, step: 0 })}
            className={`min-h-9 rounded-full px-2.5 font-mono sm:px-3 text-xs whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              index === view.flow ? "bg-foreground text-background" : "text-muted hover:text-foreground"
            }`}
          >
            {item.name}
          </button>
        ))}
      </div>

      <p className="order-2 mt-3 truncate font-mono text-xs text-muted md:order-3 md:col-span-2">
        <span className="text-accent">
          {String(view.step + 1).padStart(2, "0")} / {String(flow.steps.length).padStart(2, "0")}
        </span>
        <span className="mx-2 text-border">|</span>
        <span className="text-foreground">{label}</span>
      </p>

      <div className="order-3 mt-3 flex gap-1.5 md:order-2 md:mt-0">
        <button type="button" aria-label="Previous step" onClick={() => stepBy(-1)} className={roundButton}>
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
        {!still && (
          <button type="button" aria-label={playing ? "Pause the diagram" : "Play the diagram"} onClick={() => setPlaying(!playing)} className={roundButton}>
            {playing ? <Pause className="size-3.5" aria-hidden="true" /> : <Play className="size-3.5" aria-hidden="true" />}
          </button>
        )}
        <button type="button" aria-label="Next step" onClick={() => stepBy(1)} className={roundButton}>
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>

      {/* Announced only while the visitor is stepping; read out during playback it would never stop talking. */}
      <p aria-live={playing ? "off" : "polite"} className="order-4 col-span-2 mt-1.5 min-h-[4.25rem] text-sm leading-relaxed text-foreground md:min-h-[2.875rem]">
        {step.text}
      </p>
    </div>
  );
}
