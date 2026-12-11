// Gives every built page a script policy, after `next build` has written the site to out/.
//
// The static export starts each page with inline scripts (the theme, the intro, React's page
// data), so the policy can't simply say "no inline scripts". Instead each page lists the hashes of
// exactly the inline scripts it was built with, and a browser runs those, files from the site
// itself, and nothing else.
//
// The list goes in a <meta> tag in the page rather than in public/_headers, for two reasons:
// Cloudflare caps a _headers line at 2,000 characters and the home page alone needs about 3,000,
// and the 404 page is served for addresses no _headers rule can name. The policies that a <meta>
// tag cannot carry (frame-ancestors and friends) stay in public/_headers.

import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const INLINE_SCRIPT = /<script(?![^>]*\ssrc=)([^>]*)>([\s\S]*?)<\/script>/g;
// A script with another type is data: browsers don't run it and the policy doesn't cover it.
const RUNS = /^(text\/javascript|module)?$/;
// The charset has to stay within the first 1,024 bytes of the page, so the policy goes right after it.
const CHARSET = /<meta charset="utf-8"\s*\/?>/i;

/** The hashes a browser would compute for the page's inline scripts, in "'sha256-…'" form. */
export function inlineScriptHashes(html) {
  const hashes = new Set();
  for (const [, attributes, code] of html.matchAll(INLINE_SCRIPT)) {
    const type = /\stype="([^"]*)"/.exec(attributes)?.[1] ?? "";
    if (RUNS.test(type)) hashes.add(`'sha256-${createHash("sha256").update(code).digest("base64")}'`);
  }
  return [...hashes];
}

/** The page with its script policy added. Every script that comes after the tag is held to it. */
export function addScriptPolicy(html) {
  if (!CHARSET.test(html)) throw new Error("no <meta charset> to put the policy after");
  if (html.slice(0, html.search(CHARSET)).includes("<script")) throw new Error("a script comes before the policy");
  const policy = ["script-src", "'self'", ...inlineScriptHashes(html)].join(" ");
  return html.replace(CHARSET, (charset) => `${charset}<meta http-equiv="Content-Security-Policy" content="${policy}"/>`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!existsSync("out")) {
    console.error("out/ is missing. Run `npm run build`, which builds the site first.");
    process.exit(1);
  }
  const pages = readdirSync("out", { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".html"))
    .map((entry) => `${entry.parentPath.replaceAll("\\", "/")}/${entry.name}`)
    // The admin's files are not pages of the site; the Worker sends its own policy with them.
    .filter((page) => !page.startsWith("out/_admin/"));

  for (const page of pages) {
    try {
      writeFileSync(page, addScriptPolicy(readFileSync(page, "utf8")));
    } catch (error) {
      console.error(`${page}: ${error.message}`);
      process.exit(1);
    }
  }
  console.log(`Script policy added to ${pages.length} pages.`);
}
