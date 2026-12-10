-- The admin's username and password login.

-- Signed-in browsers. Only a hash of the session id is kept, so reading this table gives nobody
-- a session. Deleting a row signs that browser out. Times are milliseconds since 1970.
CREATE TABLE admin_sessions (
  id_hash    TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

-- Failed sign-in attempts, counted to lock out guessing. `client` is a keyed hash of the
-- address, never the address itself. Rows older than two days are deleted by the daily clean-up.
CREATE TABLE login_attempts (
  at     INTEGER NOT NULL,
  client TEXT NOT NULL
);
CREATE INDEX login_attempts_at ON login_attempts (at);

-- Single values the login needs to remember, such as the last one-time code that was used.
CREATE TABLE admin_state (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
