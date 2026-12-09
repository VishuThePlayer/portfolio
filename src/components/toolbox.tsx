import { TechIcon } from "@/components/tech-icon";

// A row of the tools used day to day, each a logo with its name underneath.
export function Toolbox({ names }: { names: string[] }) {
  return (
    <ul className="flex flex-wrap gap-3">
      {names.map((name) => (
        <li key={name} className="flex w-20 flex-col items-center gap-2 text-center">
          <span className="grid size-12 place-items-center rounded-xl border border-border bg-subtle transition-colors hover:border-accent/40">
            <TechIcon name={name} className="size-6" />
          </span>
          <span className="font-mono text-[11px] text-muted">{name}</span>
        </li>
      ))}
    </ul>
  );
}
