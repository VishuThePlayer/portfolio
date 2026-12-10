import { parse as parseYaml, stringify as stringifyYaml } from "yaml";

// Reading and writing the content files' formats. No Node APIs, so the build, the Worker and the
// admin page in the browser can all use it.

export type ContentKind = "site" | "experience" | "education" | "uses" | "testimonials" | "sponsors" | "project" | "post" | "media";

const jsonFiles: Record<string, ContentKind> = {
  "content/seed/site.json": "site",
  "content/seed/experience.json": "experience",
  "content/seed/education.json": "education",
  "content/seed/uses.json": "uses",
  "content/seed/testimonials.json": "testimonials",
  "content/seed/sponsors.json": "sponsors",
};

const PROJECT_PATH = /^content\/seed\/projects\/[a-z0-9-]+\.md$/;
const POST_PATH = /^content\/seed\/posts\/[a-z0-9-]+\.md$/;
// No SVG: it can carry scripts.
const MEDIA_PATH = /^public\/media\/[a-z0-9][a-z0-9._-]*\.(png|jpe?g|gif|webp|avif)$/;

/** What a repo path holds, or null when the admin may not write there. */
export function contentKind(path: string): ContentKind | null {
  if (path in jsonFiles) return jsonFiles[path];
  if (PROJECT_PATH.test(path)) return "project";
  if (POST_PATH.test(path)) return "post";
  if (MEDIA_PATH.test(path)) return "media";
  return null;
}

/** "content/seed/posts/kafka-alerts.md" becomes "kafka-alerts". */
export const slugOf = (path: string): string => path.slice(path.lastIndexOf("/") + 1).replace(/\.md$/, "");

const FRONTMATTER = /^---\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)/;

/** Splits a Markdown file into its frontmatter and body. Throws when the frontmatter isn't valid YAML. */
export function parseMarkdownFile(text: string): { data: unknown; body: string } {
  const source = text.replace(/^﻿/, "");
  const match = FRONTMATTER.exec(source);
  if (!match) return { data: {}, body: source.trim() };
  return { data: parseYaml(match[1] ?? "") ?? {}, body: source.slice(match[0].length).trim() };
}

export function formatMarkdownFile(data: Record<string, unknown>, body: string): string {
  // lineWidth 0 keeps long summaries on one line instead of folding them.
  return `---\n${stringifyYaml(data, { lineWidth: 0 })}---\n\n${body.trim()}\n`;
}

export const formatJsonFile = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;
