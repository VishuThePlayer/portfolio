// Password hashing for the admin login, with the Web Crypto API only, so the same code runs in
// the Worker and in scripts/admin-credentials.mjs under Node.
//
// A stored hash looks like "pbkdf2-sha256$20000$<salt>$<hash>". The password is first keyed
// with a pepper (a separate secret), so the hash alone is not enough to test guesses offline.

/**
 * A few milliseconds of CPU, to stay inside the 10 ms a request gets on the Workers free plan.
 * That is low for a password hash on its own, which is why guessing is stopped by the attempt
 * limits in worker/lib/login.ts and the pepper instead. Workers allow at most 100,000.
 */
export const DEFAULT_ITERATIONS = 20_000;
const HASH_FORMAT = /^pbkdf2-sha256\$(\d{4,7})\$([A-Za-z0-9_-]{16,})\$([A-Za-z0-9_-]{43})$/;

type Bytes = Uint8Array<ArrayBuffer>;

const encoder = new TextEncoder();

export const toBase64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

export const fromBase64Url = (text: string): Bytes =>
  Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (character) => character.charCodeAt(0));

export const randomToken = (bytes: number): string => toBase64Url(crypto.getRandomValues(new Uint8Array(bytes)));

export async function hmacSha256(secret: string, message: string): Promise<Bytes> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
}

/** Compares without stopping at the first difference, so timing says nothing about where they differ. */
export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  let difference = a.length ^ b.length;
  for (let index = 0; index < a.length; index++) difference |= a[index] ^ (b[index] ?? 0);
  return difference === 0;
}

/** Compares two secrets of any length by their keyed digests, so not even their lengths leak. */
export async function secretsMatch(key: string, a: string, b: string): Promise<boolean> {
  return timingSafeEqual(await hmacSha256(key, a), await hmacSha256(key, b));
}

async function derive(password: string, pepper: string, salt: Bytes, iterations: number): Promise<Bytes> {
  const peppered = await hmacSha256(pepper, password);
  const key = await crypto.subtle.importKey("raw", peppered, "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256));
}

export async function hashPassword(password: string, pepper: string, iterations = DEFAULT_ITERATIONS): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, pepper, salt, iterations);
  return ["pbkdf2-sha256", iterations, toBase64Url(salt), toBase64Url(hash)].join("$");
}

export const isPasswordHash = (stored: string): boolean => HASH_FORMAT.test(stored);

/** Always does the full derivation, so a wrong password takes as long as a right one. */
export async function verifyPassword(password: string, pepper: string, stored: string): Promise<boolean> {
  const match = HASH_FORMAT.exec(stored);
  if (!match) return false;
  const [, iterations, salt, hash] = match;
  return timingSafeEqual(await derive(password, pepper, fromBase64Url(salt), Number(iterations)), fromBase64Url(hash));
}
