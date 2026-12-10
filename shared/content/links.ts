import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";

// Browsers ignore tabs, newlines and leading spaces in a URL, so "java\nscript:" is still a script link.
const IGNORED_BY_BROWSERS = /[\u0000- ]/g;
const SCHEME = /^([a-z][a-z0-9+.-]*):/i;
const ALLOWED_SCHEMES = new Set(["https", "mailto"]);

/** True for https and mailto links, and for links within the site ("/work", "#setup", "notes"). */
export function isSafeHref(href: string): boolean {
  // Browsers also read a backslash as a slash.
  const url = href.replace(IGNORED_BY_BROWSERS, "").replace(/\\/g, "/");
  // "//host/path" leaves the site with whatever scheme the page has.
  if (url.startsWith("//")) return false;
  const scheme = SCHEME.exec(url);
  return !scheme || ALLOWED_SCHEMES.has(scheme[1].toLowerCase());
}

type MarkdownNode = { type: string; url?: string; children?: MarkdownNode[] };

/** Every link and image address in a Markdown text, read the way the site's renderer reads it. */
export function markdownLinks(markdown: string): string[] {
  const links: string[] = [];
  const visit = (node: MarkdownNode) => {
    if ((node.type === "link" || node.type === "image" || node.type === "definition") && node.url !== undefined) {
      links.push(node.url);
    }
    node.children?.forEach(visit);
  };
  visit(unified().use(remarkParse).use(remarkGfm).parse(markdown) as MarkdownNode);
  return links;
}
