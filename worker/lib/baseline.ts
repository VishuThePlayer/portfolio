import type { Baseline } from "../../shared/admin";
import type { Encoding } from "../../shared/content/validate";
import type { Env } from "../env";

// The published content as the admin should see it. The build's snapshot (out/_admin/content.json)
// is right except between a publish and the end of its deploy, when the branch is ahead of the
// build. For that time the files of the publish are kept in `published_files` and laid over the
// snapshot here, so the admin goes on from what was published instead of from the old build.

/**
 * A build stamped this long after a publish was certainly checked out after it. If such a build
 * still differs, the file was changed again outside the admin (a push, a revert) and the build is right.
 */
const SETTLED_MS = 10 * 60 * 1000;

type PublishedRow = { path: string; content: string; encoding: Encoding; sha: string | null; published_at: string };

const isMedia = (path: string) => path.startsWith("public/media/");

export async function readBaseline(env: Env, requestUrl: string): Promise<Baseline | null> {
  const snapshot = await env.ASSETS.fetch(new URL("/_admin/content.json", requestUrl));
  if (!snapshot.ok) return null;
  const baseline = (await snapshot.json()) as Baseline;

  // Image bytes are not needed here, only their blob ids.
  const { results } = await env.DB.prepare(
    "SELECT path, CASE encoding WHEN 'utf8' THEN content ELSE '' END AS content, encoding, sha, published_at FROM published_files",
  ).all<PublishedRow>();

  const builtAt = baseline.builtAt ? Date.parse(baseline.builtAt) : null;
  const superseded: PublishedRow[] = [];
  const pending: string[] = [];

  for (const row of results) {
    const built = (baseline.files[row.path] ?? baseline.media[row.path])?.sha ?? null;
    if (built === row.sha || (builtAt !== null && builtAt - Date.parse(row.published_at) > SETTLED_MS)) {
      superseded.push(row);
      continue;
    }

    pending.push(row.path);
    delete baseline.files[row.path];
    delete baseline.media[row.path];
    if (row.sha === null) continue;
    if (isMedia(row.path)) baseline.media[row.path] = { sha: row.sha };
    else baseline.files[row.path] = { text: row.content, sha: row.sha };
  }

  if (superseded.length) {
    // Only the row that was read: a publish may have replaced it in the meantime.
    const remove = env.DB.prepare("DELETE FROM published_files WHERE path = ? AND published_at = ?");
    await env.DB.batch(superseded.map((row) => remove.bind(row.path, row.published_at)));
  }
  return { ...baseline, pending };
}

/** An image that was published but is not on the site yet, as base64, or null. */
export async function pendingImage(db: D1Database, path: string): Promise<string | null> {
  const row = await db
    .prepare("SELECT content FROM published_files WHERE path = ? AND encoding = 'base64' AND sha IS NOT NULL")
    .bind(path)
    .first<{ content: string }>();
  return row?.content ?? null;
}
