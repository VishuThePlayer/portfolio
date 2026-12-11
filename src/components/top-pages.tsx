import { RankedList } from "@/components/ranked-list";
import type { TopPage } from "../../shared/pulse";

// "/projects/jarvis/" and "/projects/jarvis" are the same page.
export const normalizePath = (path: string): string => (path === "/" ? "/" : path.replace(/\/$/, ""));

// The most viewed pages as a ranked list.
// `titles` turns a path into a readable name; unknown paths are shown as they are.
export function TopPages({ pages, titles }: { pages: TopPage[]; titles: Record<string, string> }) {
  return (
    <RankedList
      empty="No pages recorded in this range."
      items={pages.map((page) => ({ key: page.path, label: titles[normalizePath(page.path)] ?? page.path, detail: page.path, value: page.views }))}
    />
  );
}
