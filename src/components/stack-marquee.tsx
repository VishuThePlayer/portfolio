import { TechIcon } from "@/components/tech-icon";
import { getSite } from "@/lib/content";

// Two rows sliding in opposite directions. Each row renders its list twice and moves by half its
// width, so the loop has no visible seam. Hovering a row pauses it.
export function StackMarquee() {
  const { stack } = getSite();
  const half = Math.ceil(stack.length / 2);

  return (
    <div className="space-y-2 [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
      <p className="sr-only">{stack.join(", ")}</p>
      <MarqueeRow items={stack.slice(0, half)} animation="animate-marquee" />
      <MarqueeRow items={stack.slice(half)} animation="animate-marquee-reverse" />
    </div>
  );
}

function MarqueeRow({ items, animation }: { items: string[]; animation: string }) {
  return (
    <div aria-hidden="true" className="group overflow-hidden">
      <ul className={`flex w-max gap-2 ${animation} group-hover:[animation-play-state:paused]`}>
        {[...items, ...items].map((name, index) => (
          <li
            key={`${name}-${index}`}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-subtle py-1.5 pr-3.5 pl-1.5 text-sm whitespace-nowrap text-foreground/80 transition-colors hover:border-accent/40 hover:text-foreground"
          >
            <span className="grid size-6 place-items-center rounded-full bg-background">
              <TechIcon name={name} />
            </span>
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}
