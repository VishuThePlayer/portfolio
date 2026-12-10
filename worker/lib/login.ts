import { hmacSha256, secretsMatch, toBase64Url, verifyPassword } from "../../shared/password";
import { matchTotp } from "../../shared/totp";

// Checking a username and password, and making guessing impractical. The password may be short,
// so what protects it is not the hash but how few guesses anyone gets:
//
//   - 5 failures from one address in 15 minutes locks that address out;
//   - 10 failures from anywhere in an hour, or 30 in a day, locks sign-in for everyone.
//
// At 30 guesses a day, trying even the thousand most common passwords takes over a month. The
// cost is that someone who knows the admin's address can keep the owner locked out by failing on
// purpose; the README says how the owner clears the lock.

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

export const LOGIN_LIMITS = {
  perClient: { max: 5, windowMs: 15 * MINUTE },
  perHour: { max: 10, windowMs: HOUR },
  perDay: { max: 30, windowMs: 24 * HOUR },
};
const KEEP_ATTEMPTS_MS = 48 * HOUR;
const MAX_INPUT_LENGTH = 200;

/** A keyed hash of the address, so attempts can be counted without storing who made them. */
export const clientKey = async (secret: string, ip: string): Promise<string> => toBase64Url(await hmacSha256(secret, `login:${ip}`));

/**
 * Counts an attempt before its password is checked, and returns false when the limits are
 * already reached. The check and the count are one SQL statement, so requests sent at the same
 * moment cannot all slip under the limit.
 */
export async function reserveAttempt(db: D1Database, client: string, now = Date.now()): Promise<boolean> {
  const { perClient, perHour, perDay } = LOGIN_LIMITS;
  const result = await db
    .prepare(
      `INSERT INTO login_attempts (at, client)
       SELECT ?1, ?2
       WHERE (SELECT COUNT(*) FROM login_attempts WHERE client = ?2 AND at > ?3) < ?4
         AND (SELECT COUNT(*) FROM login_attempts WHERE at > ?5) < ?6
         AND (SELECT COUNT(*) FROM login_attempts WHERE at > ?7) < ?8`,
    )
    .bind(now, client, now - perClient.windowMs, perClient.max, now - perHour.windowMs, perHour.max, now - perDay.windowMs, perDay.max)
    .run();
  return result.meta.changes === 1;
}

/** After a successful sign-in, this address's earlier slips no longer count against anyone. */
export async function forgetAttempts(db: D1Database, client: string): Promise<void> {
  await db.prepare("DELETE FROM login_attempts WHERE client = ?").bind(client).run();
}

export async function pruneAttempts(db: D1Database, now = Date.now()): Promise<void> {
  await db.prepare("DELETE FROM login_attempts WHERE at <= ?").bind(now - KEEP_ATTEMPTS_MS).run();
}

export type Credentials = { username: string; passwordHash: string; pepper: string; compareKey: string; totpSecret?: string };

/**
 * True when the username, the password and (if one-time codes are on) the code are all right.
 * Every part is always checked, so a wrong username takes as long as a wrong password and the
 * caller can give one answer for both.
 */
export async function checkCredentials(
  db: D1Database,
  expected: Credentials,
  given: { username: string; password: string; code: string },
  now = Date.now(),
): Promise<boolean> {
  const username = given.username.slice(0, MAX_INPUT_LENGTH);
  const password = given.password.slice(0, MAX_INPUT_LENGTH);

  const usernameRight = await secretsMatch(expected.compareKey, username, expected.username);
  const passwordRight = await verifyPassword(password, expected.pepper, expected.passwordHash);
  if (!expected.totpSecret) return usernameRight && passwordRight;

  const step = await matchTotp(expected.totpSecret, given.code.slice(0, 10), now);
  if (!usernameRight || !passwordRight || step === null) return false;
  return claimTotpStep(db, step);
}

// A one-time code works once: a code from the same or an earlier time step than the last one used is refused.
async function claimTotpStep(db: D1Database, step: number): Promise<boolean> {
  const result = await db
    .prepare(
      `INSERT INTO admin_state (key, value) VALUES ('totp_step', ?1)
       ON CONFLICT (key) DO UPDATE SET value = excluded.value WHERE CAST(admin_state.value AS INTEGER) < CAST(excluded.value AS INTEGER)`,
    )
    .bind(String(step))
    .run();
  return result.meta.changes === 1;
}
