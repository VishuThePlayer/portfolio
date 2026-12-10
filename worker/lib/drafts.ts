import type { Draft } from "../../shared/admin";
import type { Encoding } from "../../shared/content/validate";

type DraftRow = {
  path: string;
  content: string;
  encoding: Encoding;
  deleted: number;
  base_sha: string | null;
  hold: number;
  updated_at: string;
};

const toDraft = (row: DraftRow): Draft => ({
  path: row.path,
  content: row.content,
  encoding: row.encoding,
  deleted: row.deleted === 1,
  baseSha: row.base_sha,
  hold: row.hold === 1,
  updatedAt: row.updated_at,
});

export async function listDrafts(db: D1Database): Promise<Draft[]> {
  const { results } = await db.prepare("SELECT * FROM drafts ORDER BY path").all<DraftRow>();
  return results.map(toDraft);
}

export async function getDraft(db: D1Database, path: string): Promise<Draft | null> {
  const row = await db.prepare("SELECT * FROM drafts WHERE path = ?").bind(path).first<DraftRow>();
  return row ? toDraft(row) : null;
}

/** Stores the draft, replacing any earlier draft of the same file. */
export async function saveDraft(db: D1Database, draft: Omit<Draft, "updatedAt">): Promise<Draft> {
  const saved: Draft = { ...draft, updatedAt: new Date().toISOString() };
  await db
    .prepare(
      `INSERT INTO drafts (path, content, encoding, deleted, base_sha, hold, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (path) DO UPDATE SET content = excluded.content, encoding = excluded.encoding, deleted = excluded.deleted,
         base_sha = excluded.base_sha, hold = excluded.hold, updated_at = excluded.updated_at`,
    )
    .bind(saved.path, saved.content, saved.encoding, saved.deleted ? 1 : 0, saved.baseSha, saved.hold ? 1 : 0, saved.updatedAt)
    .run();
  return saved;
}

/** Returns false when there was no draft of that file. */
export async function deleteDraft(db: D1Database, path: string): Promise<boolean> {
  const result = await db.prepare("DELETE FROM drafts WHERE path = ?").bind(path).run();
  return result.meta.changes > 0;
}

export async function recordAudit(db: D1Database, action: string, path: string | null = null): Promise<void> {
  await db.prepare("INSERT INTO admin_audit (at, action, path) VALUES (?, ?, ?)").bind(new Date().toISOString(), action, path).run();
}
