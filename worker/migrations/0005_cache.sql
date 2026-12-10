-- Answers from other services (GitHub, Codeforces) that the cron trigger fetches now and then,
-- so the site's visitors never wait on them. `value` is JSON; `updated_at` is ISO 8601, UTC.
CREATE TABLE cache (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
