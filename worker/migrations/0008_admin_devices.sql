-- Browsers that have signed in to the admin before. Their sign-in attempts are counted apart from
-- everyone else's, so guesses from strangers cannot lock the owner out. Only a hash of the cookie's
-- id is kept, and the cookie lets nobody in by itself. Times are milliseconds since 1970.
CREATE TABLE admin_devices (
  id_hash    TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

-- The remembered browser an attempt came from (its id_hash above), NULL for any other browser.
ALTER TABLE login_attempts ADD COLUMN device TEXT;
