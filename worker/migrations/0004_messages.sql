-- Messages sent through the contact form. The sender's address is never stored, only what they
-- typed. Rows older than 180 days are deleted by the scheduled clean-up. Times are ISO 8601, UTC.
CREATE TABLE messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  message    TEXT NOT NULL,
  created_at TEXT NOT NULL,
  -- NULL until the owner has opened it in the admin's inbox.
  read_at    TEXT
);
CREATE INDEX messages_created_at ON messages (created_at);
