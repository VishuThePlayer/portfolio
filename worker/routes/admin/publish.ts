import { Hono } from "hono";
import type { Draft, PublishHistoryResponse, PublishPlan, PublishResponse } from "../../../shared/admin";
import { validateFile } from "../../../shared/content/validate";
import { listDrafts, recordAudit } from "../../lib/drafts";
import { commitChanges, PublishConflict, type CommittedFile } from "../../lib/github";
import type { AdminApp } from "./index";

const HISTORY_LENGTH = 20;

export const publish = new Hono<AdminApp>();

const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** What a publish would do right now: which files, and with what commit message. */
function plan(drafts: Draft[]): PublishPlan {
  const ready = drafts.filter((draft) => !draft.hold);
  const files = ready.map((draft) => ({ path: draft.path, action: draft.deleted ? ("delete" as const) : draft.baseSha ? ("update" as const) : ("add" as const) }));
  const title = files.length === 1 ? `${files[0].action === "delete" ? "Remove" : "Update"} ${fileName(files[0].path)}` : `Update ${files.length} content files`;
  const message = `${title}\n\n${files.map((file) => `- ${file.action} ${file.path}`).join("\n")}\n`;
  return { files, held: drafts.filter((draft) => draft.hold).map((draft) => draft.path), message };
}

// Earlier publishes, newest first, and whether publishing is set up.
publish.get("/", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT id, commit_sha, paths, created_at FROM publishes ORDER BY id DESC LIMIT ?")
    .bind(HISTORY_LENGTH)
    .all<{ id: number; commit_sha: string; paths: string; created_at: string }>();

  return c.json<PublishHistoryResponse>({
    canPublish: Boolean(c.env.GITHUB_TOKEN && c.env.GITHUB_REPO),
    repo: c.env.GITHUB_REPO ?? null,
    publishes: results.map((row) => ({ id: row.id, commitSha: row.commit_sha, paths: JSON.parse(row.paths) as string[], createdAt: row.created_at })),
  });
});

// Publishes every draft that isn't held back, as one commit. With ?dryRun=1 it only reports
// what it would do, which is all it can do until GITHUB_TOKEN is set.
publish.post("/", async (c) => {
  const drafts = await listDrafts(c.env.DB);
  const ready = drafts.filter((draft) => !draft.hold);
  const planned = plan(drafts);

  // Drafts were valid when saved, but the rules may have changed since, so they are checked again.
  const issues = ready.flatMap((draft) => (draft.deleted ? [] : validateFile(draft.path, draft.content, draft.encoding).map((issue) => `${draft.path}: ${issue}`)));
  if (issues.length) return c.json({ error: "Some drafts can't be published as they are", issues }, 422);

  if (c.req.query("dryRun")) return c.json<PublishPlan>(planned);
  if (!ready.length) return c.json({ error: "There is nothing to publish" }, 400);
  if (!c.env.GITHUB_TOKEN || !c.env.GITHUB_REPO) {
    return c.json({ error: "Publishing is not set up: GITHUB_TOKEN is missing. Only ?dryRun=1 works without it." }, 501);
  }

  const repository = { repo: c.env.GITHUB_REPO, branch: c.env.GITHUB_BRANCH || "main", token: c.env.GITHUB_TOKEN };
  let commitSha: string;
  let files: CommittedFile[];
  try {
    ({ commitSha, files } = await commitChanges(repository, ready, planned.message));
  } catch (error) {
    if (error instanceof PublishConflict) return c.json({ error: error.message, paths: error.paths }, 409);
    throw error;
  }

  const paths = ready.map((draft) => draft.path);
  const now = new Date().toISOString();
  const db = c.env.DB;
  await db.batch([
    db.prepare("INSERT INTO publishes (commit_sha, paths, created_at) VALUES (?, ?, ?)").bind(commitSha, JSON.stringify(paths), now),
    ...ready.flatMap((draft, index) => [
      // Kept until a build contains it, so the admin can go on from it meanwhile (see lib/baseline.ts).
      db
        .prepare(
          `INSERT INTO published_files (path, content, encoding, sha, published_at) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (path) DO UPDATE SET content = excluded.content, encoding = excluded.encoding, sha = excluded.sha, published_at = excluded.published_at`,
        )
        .bind(draft.path, draft.content, draft.encoding, files[index].after, now),
      // Only the version that was published is removed. A draft saved again in the meantime stays,
      // and now starts from the file as it was just published.
      db.prepare("DELETE FROM drafts WHERE path = ? AND updated_at = ?").bind(draft.path, draft.updatedAt),
      db.prepare("UPDATE drafts SET base_sha = ? WHERE path = ?").bind(files[index].after, draft.path),
    ]),
  ]);
  await recordAudit(c.env.DB, "publish", commitSha);

  return c.json<PublishResponse>({ commitSha, repo: repository.repo, files: planned.files });
});
