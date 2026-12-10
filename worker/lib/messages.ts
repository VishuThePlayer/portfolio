import type { Message } from "../../shared/contact";

export const KEEP_MESSAGES_DAYS = 180;
// The most messages stored in one day. With no Turnstile the form is open to scripts; this keeps
// a flood from filling the database, and a real person can still use the email address.
export const MAX_MESSAGES_PER_DAY = 200;
const INBOX_SIZE = 200;
const DAY_MS = 24 * 60 * 60 * 1000;

type Row = { id: number; name: string; email: string; message: string; created_at: string; read_at: string | null };

const toMessage = (row: Row): Message => ({
  id: row.id,
  name: row.name,
  email: row.email,
  message: row.message,
  createdAt: row.created_at,
  readAt: row.read_at,
});

/** Stores a message. Returns false, storing nothing, when the day's limit has been reached. */
export async function saveMessage(db: D1Database, input: { name: string; email: string; message: string }, now = new Date()): Promise<boolean> {
  const dayAgo = new Date(now.getTime() - DAY_MS).toISOString();
  const recent = await db.prepare("SELECT COUNT(*) AS count FROM messages WHERE created_at > ?").bind(dayAgo).first<{ count: number }>();
  if ((recent?.count ?? 0) >= MAX_MESSAGES_PER_DAY) return false;

  await db
    .prepare("INSERT INTO messages (name, email, message, created_at) VALUES (?, ?, ?, ?)")
    .bind(input.name, input.email, input.message, now.toISOString())
    .run();
  return true;
}

/** Newest first. */
export async function listMessages(db: D1Database): Promise<Message[]> {
  const { results } = await db.prepare("SELECT * FROM messages ORDER BY created_at DESC, id DESC LIMIT ?").bind(INBOX_SIZE).all<Row>();
  return results.map(toMessage);
}

export async function markMessage(db: D1Database, id: number, read: boolean, now = new Date()): Promise<boolean> {
  const result = await db
    .prepare("UPDATE messages SET read_at = ? WHERE id = ?")
    .bind(read ? now.toISOString() : null, id)
    .run();
  return result.meta.changes > 0;
}

export async function deleteMessage(db: D1Database, id: number): Promise<boolean> {
  const result = await db.prepare("DELETE FROM messages WHERE id = ?").bind(id).run();
  return result.meta.changes > 0;
}

// Run by the daily cron trigger: nobody's message is kept for longer than it could be useful.
export async function pruneMessages(db: D1Database, now = new Date()): Promise<void> {
  const cutoff = new Date(now.getTime() - KEEP_MESSAGES_DAYS * DAY_MS).toISOString();
  await db.prepare("DELETE FROM messages WHERE created_at < ?").bind(cutoff).run();
}
