import { randomToken } from "../../shared/password";
import { readSignedCookie, sha256, signedCookie } from "./cookies";

// A browser that has signed in before is remembered with a cookie, so its sign-in attempts can be
// counted apart from everyone else's (see login.ts). The cookie is no credential: it lets nobody
// in, and a browser only gets one by signing in with the password.

export const DEVICE_COOKIE = "__Host-device";
export const DEVICE_MS = 90 * 24 * 60 * 60 * 1000;
const PURPOSE = "device:";

/** The stored id of the remembered browser this request comes from, or null for any other browser. */
export async function knownDevice(request: Request, db: D1Database, secret: string, now = Date.now()): Promise<string | null> {
  const id = await readSignedCookie(request, DEVICE_COOKIE, secret, PURPOSE);
  if (!id) return null;
  const idHash = await sha256(id);
  const row = await db.prepare("SELECT 1 AS found FROM admin_devices WHERE id_hash = ? AND expires_at > ?").bind(idHash, now).first();
  return row ? idHash : null;
}

/** Remembers a browser that has just signed in, and returns the Set-Cookie header for it. */
export async function rememberDevice(db: D1Database, secret: string, now = Date.now()): Promise<string> {
  const id = randomToken(32);
  await db
    .prepare("INSERT INTO admin_devices (id_hash, created_at, expires_at) VALUES (?, ?, ?)")
    .bind(await sha256(id), now, now + DEVICE_MS)
    .run();
  return signedCookie(DEVICE_COOKIE, id, secret, DEVICE_MS, PURPOSE);
}

export async function pruneDevices(db: D1Database, now = Date.now()): Promise<void> {
  await db.prepare("DELETE FROM admin_devices WHERE expires_at <= ?").bind(now).run();
}
