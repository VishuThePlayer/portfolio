import "server-only";

import rehypeShiki from "@shikijs/rehype";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

export type Heading = { id: string; text: string; level: 2 | 3 };

// Markdown → HTML at build time: GitHub-flavoured Markdown, heading ids for links, and code
// highlighted with Shiki in both themes. Raw HTML inside the Markdown is dropped, so content
// can only ever be text, links, lists, tables, images and code.
const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype)
  .use(rehypeSlug)
  .use(rehypeShiki, { themes: { light: "github-light", dark: "github-dark" }, defaultColor: false })
  .use(rehypeStringify);

export async function renderMarkdown(markdown: string): Promise<{ html: string; headings: Heading[] }> {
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
