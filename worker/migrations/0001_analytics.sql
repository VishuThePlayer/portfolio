-- Visit counts. Nothing here identifies a person.

-- One row per day: the numbers the Insights chart draws.
CREATE TABLE stats_daily (
  date     TEXT PRIMARY KEY,
  views    INTEGER NOT NULL DEFAULT 0,
  visitors INTEGER NOT NULL DEFAULT 0
);

-- Views per page per day, for a "top pages" list.
CREATE TABLE page_views_daily (
  date  TEXT NOT NULL,
  path  TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (date, path)
);

-- Today's visitor hashes, only so one person isn't counted twice in a day.
-- Rows older than two days are deleted; stats_daily keeps the totals.
CREATE TABLE visitors_daily (
  date TEXT NOT NULL,
  hash TEXT NOT NULL,
  PRIMARY KEY (date, hash)
);
