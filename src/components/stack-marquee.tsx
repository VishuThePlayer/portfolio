import { stack } from "@/content/profile";

// The list is rendered twice and slid left by half its width, so the loop has no visible seam.
export function StackMarquee() {
  return (
    <div className="group relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
      <ul className="flex w-max animate-marquee gap-2 group-hover:[animation-play-state:paused]">
        {[...stack, ...stack].map((name, index) => (
          <li
            key={`${name}-${index}`}
            aria-hidden={index >= stack.length}
            className="rounded-full border border-border bg-subtle px-3 py-1 font-mono text-xs whitespace-nowrap text-muted"
          >
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}
