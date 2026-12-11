// Builds the admin app into out/_admin, after `next build` has written the site to out/.
//
// The admin is deliberately not a page of the site: nothing in the public files may link to it
// or contain its code. The Worker never serves out/_admin directly; it hands these files only to
// the signed-in owner (see worker/routes/admin/index.ts). No source maps are written.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const OUT = "out/_admin";

if (!existsSync("out")) {
  console.error("out/ is missing. Run `npm run build`, which builds the site first.");
  process.exit(1);
}
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

await build({
  entryPoints: { app: "admin/main.tsx" },
  outdir: OUT,
  bundle: true,
  // Split, so large parts (the code highlighter) load only when a screen needs them.
  splitting: true,
  format: "esm",
  target: "es2022",
  minify: true,
  sourcemap: false,
  legalComments: "none",
  jsx: "automatic",
  // The second one is read by src/lib/api.ts, which the preview's contact form pulls in.
  define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_API_URL": "undefined" },
  // The preview draws the site's own components, which expect Next's link; here a plain <a> will do.
  alias: { "next/link": "./admin/shims/link.tsx" },
  logLevel: "warning",
});

// The same id git gives a file, so a publish can tell whether the file changed since this build.
const blobSha = (bytes) => createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");

const filesIn = (folder) =>
  existsSync(folder)
    ? readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => `${entry.parentPath.replaceAll("\\", "/")}/${entry.name}`)
        .sort()
    : [];

const baseline = { commit: process.env.GITHUB_SHA ?? null, builtAt: new Date().toISOString(), files: {}, media: {}, pending: [] };
for (const path of filesIn("content/seed")) {
  // Git stores text with LF line endings (.gitattributes), whatever a Windows checkout has on disk.
  const bytes = Buffer.from(readFileSync(path, "utf8").replaceAll("\r\n", "\n"));
  baseline.files[path] = { text: bytes.toString("utf8"), sha: blobSha(bytes) };
}
for (const path of filesIn("public/media")) {
  baseline.media[path] = { sha: blobSha(readFileSync(path)) };
}
writeFileSync(`${OUT}/content.json`, JSON.stringify(baseline));

console.log(`Admin built: ${readdirSync(OUT).length} files in ${OUT}, ${Object.keys(baseline.files).length} content files.`);
