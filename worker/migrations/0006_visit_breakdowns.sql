-- Where visitors come from and what they use, as daily totals only. Nothing here identifies a person:
-- there is no row per visitor, only a count per day for each value.
--
-- `dim` is what is counted and `value` one answer to it:
--   country   two-letter country code, "ZZ" when unknown
--   source    the kind of place that linked here: "Direct", "Google", ... or "Other sites"
--   referrer  the linking site's host name, e.g. "news.ycombinator.com" (admin only)
--   device    "Desktop", "Phone" or "Tablet"
--   browser   "Chrome", "Firefox", ...
--   os        "Windows", "Android", ...
--   city      "IN|Maharashtra|Pune" (admin only, and only shown above a minimum count)
--
-- A visitor is counted once a day, on their first page view of that day.
-- Keyed by dim first, so reading one breakdown never touches the rows of another.
CREATE TABLE visit_breakdowns_daily (
  dim      TEXT NOT NULL,
  date     TEXT NOT NULL,
  value    TEXT NOT NULL,
  visitors INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (dim, date, value)
) WITHOUT ROWID;
