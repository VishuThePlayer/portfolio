import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified, type PluggableList } from "unified";
import { isSafeHref } from "./content/links";

// Markdown to HTML, the same way for the built site and for the admin's preview: GitHub-flavoured
// Markdown and heading ids for links. Raw HTML inside the Markdown is dropped, so content can only
// ever be text, links, lists, tables, images and code.

export type Heading = { id: string; text: string; level: 2 | 3 };

/** Shiki's settings: both themes are written out, and globals.css picks the one matching the site theme. */
export const SHIKI_OPTIONS = { themes: { light: "github-light", dark: "github-dark" }, defaultColor: false } as const;

type HtmlNode = { type: string; properties?: Record<string, unknown>; children?: HtmlNode[] };

// Validation already refuses links that could run a script; this removes them from the page as
// well, in case a file ever reaches the renderer without being validated.
function removeUnsafeLinks() {
  const clean = (node: HtmlNode) => {
    for (const attribute of ["href", "src"]) {
      const value = node.properties?.[attribute];
      if (typeof value === "string" && !isSafeHref(value)) delete node.properties![attribute];
    }
    node.children?.forEach(clean);
  };
  return clean;
}

/**
 * Renders Markdown. `highlighting` takes the plugin that colours code blocks: the site passes
 * Shiki at build time, and the admin loads it only when a preview has code in it.
 */
export async function renderMarkdown(markdown: string, highlighting: PluggableList = []): Promise<{ html: string; headings: Heading[] }> {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype)
    .use(rehypeSlug)
    .use(removeUnsafeLinks)
    .use(highlighting)
    .use(rehypeStringify);
  const html = String(await processor.process(markdown));
  return { html, headings: extractHeadings(html) };
}

const entities: Record<string, string> = { "&amp;": "&", "&#x26;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#x27;": "'" };
const decodeEntities = (text: string) => text.replace(/&(amp|lt|gt|quot|#x26|#x27);/g, (match) => entities[match] ?? match);

// Reads the h2/h3 headings (with the ids rehype-slug added) back out of the HTML for a table of contents.
function extractHeadings(html: string): Heading[] {
  const pattern = /<h([23]) id="([^"]+)">(.*?)<\/h\1>/g;
  return Array.from(html.matchAll(pattern), ([, level, id, text]) => ({
    id,
    level: Number(level) as 2 | 3,
    text: decodeEntities(text.replace(/<[^>]+>/g, "")),
  }));
}
