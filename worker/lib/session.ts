import { hmacSha256, randomToken, timingSafeEqual, toBase64Url } from "../../shared/password";

// Sessions for the password login. The browser holds a random id and its signature in a cookie
// that scripts can't read; the database holds a hash of the id and when it expires. A session
// is valid only while its row exists, so signing out (or deleting rows) ends it at once.

/** "__Host-" makes browsers accept the cookie only over HTTPS, for this exact host, with Path=/. */
export const SESSION_COOKIE = "__Host-session";
export const SESSION_MS = 4 * 60 * 60 * 1000;

const cookieAttributes = "Path=/; HttpOnly; Secure; SameSite=Strict";

async function sha256(text: string): Promise<string> {
  return toBase64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));
}

/** Starts a session and returns the Set-Cookie header that gives it to the browser. */
export async function createSession(db: D1Database, secret: string, now = Date.now()): Promise<string> {
  const id = randomToken(32);
  await db
    .prepare("INSERT INTO admin_sessions (id_hash, created_at, expires_at) VALUES (?, ?, ?)")
    .bind(await sha256(id), now, now + SESSION_MS)
    .run();
  const signature = toBase64Url(await hmacSha256(secret, id));
  return `${SESSION_COOKIE}=${id}.${signature}; Max-Age=${SESSION_MS / 1000}; ${cookieAttributes}`;
}

export const clearSessionCookie = `${SESSION_COOKIE}=; Max-Age=0; ${cookieAttributes}`;

/** The session id from the request's cookie, or null when there is none or its signature is wrong. */
async function signedSessionId(request: Request, secret: string): Promise<string | null> {
  const cookies = (request.headers.get("Cookie") ?? "").split(";").map((cookie) => cookie.trim());
  const value = cookies.find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
  const [id, signature, ...rest] = (value ?? "").split(".");
  if (!id || !signature || rest.length) return null;

  // Checked before the database is asked, so made-up cookies cost nothing.
  const expected = toBase64Url(await hmacSha256(secret, id));
  const encoder = new TextEncoder();
  return timingSafeEqual(encoder.encode(signature), encoder.encode(expected)) ? id : null;
}

export async function hasSession(request: Request, db: D1Database, secret: string, now = Date.now()): Promise<boolean> {
  const id = await signedSessionId(request, secret);
  if (!id) return false;
  const row = await db.prepare("SELECT 1 AS found FROM admin_sessions WHERE id_hash = ? AND expires_at > ?").bind(await sha256(id), now).first();
  return row !== null;
}

/** Signs this browser out. */
export async function endSession(request: Request, db: D1Database, secret: string): Promise<void> {
  const id = await signedSessionId(request, secret);
  if (id) await db.prepare("DELETE FROM admin_sessions WHERE id_hash = ?").bind(await sha256(id)).run();
}

/** Signs every browser out. */
export async function endAllSessions(db: D1Database): Promise<void> {
  await db.prepare("DELETE FROM admin_sessions").run();
}

export async function pruneSessions(db: D1Database, now = Date.now()): Promise<void> {
  await db.prepare("DELETE FROM admin_sessions WHERE expires_at <= ?").bind(now).run();
}
