-- What the admin published most recently, kept until a build of the site contains it. The admin
-- reads the published content from a snapshot made when the site was built, which is out of date
-- from the moment of a publish until its deploy finishes; these rows fill that gap.
--
-- `content` is the whole file as it was committed (images as base64). `sha` is its git blob,
-- NULL when the publish deleted the file. `published_at` is ISO 8601, UTC.
CREATE TABLE published_files (
  path         TEXT PRIMARY KEY,
  content      TEXT NOT NULL,
  encoding     TEXT NOT NULL DEFAULT 'utf8' CHECK (encoding IN ('utf8', 'base64')),
  sha          TEXT,
  published_at TEXT NOT NULL
);
