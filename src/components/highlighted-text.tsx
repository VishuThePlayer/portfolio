import { Highlight } from "@/components/highlight";

// Renders a content string, turning each `[[word or phrase]]` into a hover highlight.
// Kept apart from highlight.tsx so server components can call it.
export function HighlightedText({ text }: { text: string }) {
  return text
    .split(/\[\[(.+?)\]\]/)
    .map((part, index) => (index % 2 === 1 ? <Highlight key={index}>{part}</Highlight> : part));
}
