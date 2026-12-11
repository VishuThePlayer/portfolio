"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { DiagramName } from "@/lib/diagram";

// The strip under a system diagram. It starts as a short key to the drawing, which is all a
// visitor without JavaScript ever needs. When the diagram is about to be seen, the player and its
// controls are fetched (a separate download that only a page with a diagram asks for) and take
// the key's place. The strip keeps one height throughout, so nothing below it moves.
const Controls = dynamic(() => import("@/components/system-diagram-controls"), { ssr: false, loading: () => <Key /> });

export function SystemDiagramLive({ name }: { name: DiagramName }) {
  const strip = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (!strip.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: "300px" },
    );
    observer.observe(strip.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={strip} className="grid min-h-[10.25rem] md:min-h-[7.625rem]">
      {near ? <Controls name={name} /> : <Key />}
    </div>
  );
}

function Key() {
  return (
    <ul className="flex flex-wrap content-center items-center justify-center gap-x-5 gap-y-2 font-mono text-xs text-muted">
      <li className="flex items-center gap-2">
        <span className="h-3.5 w-6 rounded border border-dashed border-muted" />
        outside the machine
      </li>
      <li className="flex items-center gap-2">
        <span className="text-accent">model</span>a model call
      </li>
      <li className="flex items-center gap-2">
        <span className="grid size-3.5 place-items-center rounded-full border-[1.5px] border-accent">
          <span className="size-1 rounded-full bg-accent" />
        </span>
        waits for you
      </li>
    </ul>
  );
}
