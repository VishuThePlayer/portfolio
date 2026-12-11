import { randomToken } from "../../shared/password";
import { clearedCookie, readSignedCookie, sha256, signedCookie } from "./cookies";

// Sessions for the password login. The browser holds a random id and its signature in a cookie
// that scripts can't read; the database holds a hash of the id and when it expires. A session
// is valid only while its row exists, so signing out (or deleting rows) ends it at once.

export const SESSION_COOKIE = "__Host-session";
export const SESSION_MS = 4 * 60 * 60 * 1000;

/** Starts a session and returns the Set-Cookie header that gives it to the browser. */
export async function createSession(db: D1Database, secret: string, now = Date.now()): Promise<string> {
  const id = randomToken(32);
  await db
    .prepare("INSERT INTO admin_sessions (id_hash, created_at, expires_at) VALUES (?, ?, ?)")
    .bind(await sha256(id), now, now + SESSION_MS)
    .run();
  return signedCookie(SESSION_COOKIE, id, secret, SESSION_MS);
}

export const clearSessionCookie = clearedCookie(SESSION_COOKIE);

export async function hasSession(request: Request, db: D1Database, secret: string, now = Date.now()): Promise<boolean> {
  const id = await readSignedCookie(request, SESSION_COOKIE, secret);
  if (!id) return false;
  const row = await db.prepare("SELECT 1 AS found FROM admin_sessions WHERE id_hash = ? AND expires_at > ?").bind(await sha256(id), now).first();
  return row !== null;
}

/** Signs this browser out. */
export async function endSession(request: Request, db: D1Database, secret: string): Promise<void> {
  const id = await readSignedCookie(request, SESSION_COOKIE, secret);
  if (id) await db.prepare("DELETE FROM admin_sessions WHERE id_hash = ?").bind(await sha256(id)).run();
}

/** Signs every browser out. */
export async function endAllSessions(db: D1Database): Promise<void> {
  await db.prepare("DELETE FROM admin_sessions").run();
}

export async function pruneSessions(db: D1Database, now = Date.now()): Promise<void> {
  await db.prepare("DELETE FROM admin_sessions WHERE expires_at <= ?").bind(now).run();
}
