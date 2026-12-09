// Counting visitors without tracking them: a visitor is a keyed hash of their IP address and
// browser. The day is part of what's hashed, so the same person gets a different value every day
// and can't be followed across days. The IP itself is never stored.

const encoder = new TextEncoder();
const HASH_LENGTH = 32; // hex characters kept: 128 bits is plenty to tell visitors apart

export async function visitorHash(secret: string, day: string, ip: string, userAgent: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`${day}|${ip}|${userAgent}`));
  const hex = Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex.slice(0, HASH_LENGTH);
}

// Crawlers, link-preview fetchers and automated browsers aren't visitors.
const BOT_PATTERN = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python-requests|node-fetch/i;

export const isBot = (userAgent: string): boolean => userAgent === "" || BOT_PATTERN.test(userAgent);
