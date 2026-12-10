-- The admin page. Published content lives in git (content/seed); these tables hold only the
-- edits that are waiting to be published, and a record of what was done.

-- One row per edited file. `path` is the file's place in the repository, for example
-- content/seed/posts/kafka-alerts.md. `content` is the whole file (images as base64).
-- `deleted = 1` means publishing removes the file. `base_sha` is the git blob the edit started
-- from (NULL for a new file), so a publish can tell if the file changed underneath it.
-- `hold = 1` keeps an unfinished file out of a publish.
CREATE TABLE drafts (
  path       TEXT PRIMARY KEY,
  content    TEXT NOT NULL,
  encoding   TEXT NOT NULL DEFAULT 'utf8' CHECK (encoding IN ('utf8', 'base64')),
  deleted    INTEGER NOT NULL DEFAULT 0,
  base_sha   TEXT,
  hold       INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

-- Every publish: the commit it made and the files in it (a JSON list).
CREATE TABLE publishes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  commit_sha TEXT NOT NULL,
  paths      TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- What the admin did and when: draft.save, draft.discard, publish.
CREATE TABLE admin_audit (
  at     TEXT NOT NULL,
  action TEXT NOT NULL,
  path   TEXT
);
