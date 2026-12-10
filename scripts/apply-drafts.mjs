// Writes the local admin's drafts into the working tree, the way a publish would commit them, so
// a full round trip can be checked without GitHub:
//
//   npm run api                      (in another terminal, with ADMIN_AUTH=dev in .dev.vars)
//   node scripts/apply-drafts.mjs    then `npm run build`, and `git diff` to see what changed
//
// Held drafts are skipped, as they are when publishing. Undo with `git checkout content public/media`
// (and delete any new files `git status` lists).

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { contentKind } from "../shared/content/parse.ts";

const slug = existsSync(".dev.vars") ? /^ADMIN_SLUG=(.+)$/m.exec(readFileSync(".dev.vars", "utf8"))?.[1].trim() : undefined;
if (!slug) {
  console.error("Set ADMIN_SLUG (and ADMIN_AUTH=dev) in .dev.vars first; see .dev.vars.example.");
  process.exit(1);
}
const admin = `http://localhost:8795/api/${slug}`;

async function get(path) {
  const response = await fetch(`${admin}/${path}`).catch(() => null);
  if (!response?.ok) {
    console.error(`Could not read ${path} from the local API (${response?.status ?? "not running"}). Is \`npm run api\` running in dev mode?`);
    process.exit(1);
  }
  return response.json();
}

const { drafts } = await get("drafts");
for (const summary of drafts) {
  const { path } = summary;
  if (summary.hold) {
    console.log(`held     ${path}`);
    continue;
  }
  // The server only stores allowed paths; checked again here because this writes to disk.
  if (!contentKind(path)) {
    console.error(`refused  ${path} (not a content file)`);
    process.exitCode = 1;
    continue;
  }

  if (summary.deleted) {
    rmSync(path, { force: true });
    console.log(`deleted  ${path}`);
    continue;
  }
  // The list leaves image bytes out, so those are fetched one by one.
  const draft = summary.content === null ? (await get(`drafts?path=${encodeURIComponent(path)}`)).draft : summary;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, Buffer.from(draft.content, draft.encoding === "base64" ? "base64" : "utf8"));
  console.log(`wrote    ${path}`);
}
if (!drafts.length) console.log("No drafts.");
