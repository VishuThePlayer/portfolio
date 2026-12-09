import type { TopPage } from "../../shared/pulse";

// "/projects/jarvis/" and "/projects/jarvis" are the same page.
export const normalizePath = (path: string): string => (path === "/" ? "/" : path.replace(/\/$/, ""));

// The most viewed pages as a ranked list, each with a bar sized against the busiest.
// `titles` turns a path into a readable name; unknown paths are shown as they are.
export function TopPages({ pages, titles }: { pages: TopPage[]; titles: Record<string, string> }) {
  if (pages.length === 0) {
    return <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted">No pages recorded in this range.</p>;
  }

  const busiest = pages[0].views;

  return (
    <ol className="space-y-3">
      {pages.map((page) => (
        <li key={page.path}>
          <div className="flex items-baseline justify-between gap-4 text-sm">
            <span className="truncate">
              {titles[normalizePath(page.path)] ?? page.path}
              <span className="ml-2 font-mono text-xs text-muted">{page.path}</span>
            </span>
            <span className="font-mono text-foreground">{page.views.toLocaleString("en-GB")}</span>
          </div>
          <div className="mt-1.5 h-1 rounded-full bg-subtle">
            <div className="h-full rounded-full bg-accent" style={{ width: `${(page.views / busiest) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}
