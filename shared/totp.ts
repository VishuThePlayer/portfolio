// Time-based one-time codes (RFC 6238, the kind authenticator apps show): six digits that change
// every 30 seconds, from a secret shared once as a QR code or a base32 string.

const STEP_SECONDS = 30;
const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export const isTotpSecret = (secret: string): boolean => /^[A-Z2-7]{16,}$/.test(secret);

export function randomTotpSecret(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => BASE32[byte % 32]).join("");
}

function base32Decode(text: string): Uint8Array<ArrayBuffer> {
  let bits = "";
  for (const character of text) bits += BASE32.indexOf(character).toString(2).padStart(5, "0");
  return Uint8Array.from(bits.match(/.{8}/g) ?? [], (byte) => parseInt(byte, 2));
}

export const totpStep = (now: number): number => Math.floor(now / 1000 / STEP_SECONDS);

export async function totpCode(secret: string, step: number): Promise<string> {
  const counter = new Uint8Array(8);
  new DataView(counter.buffer).setBigUint64(0, BigInt(step));
  const key = await crypto.subtle.importKey("raw", base32Decode(secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, counter));
  const offset = mac[mac.length - 1] & 0x0f;
  const number = (new DataView(mac.buffer).getUint32(offset) & 0x7fffffff) % 1_000_000;
  return String(number).padStart(6, "0");
}

/**
 * Returns the time step the code belongs to, or null when it is wrong. The steps just before and
 * after now are accepted, for clocks that are a little off. Every candidate is checked, so the
 * time taken does not depend on which one matched.
 */
export async function matchTotp(secret: string, code: string, now: number): Promise<number | null> {
  const current = totpStep(now);
  let matched: number | null = null;
  for (const step of [current - 1, current, current + 1]) {
    if ((await totpCode(secret, step)) === code.trim()) matched = step;
  }
  return matched;
}

/** What an authenticator app scans or imports. */
export function totpUri(secret: string, account: string, issuer: string): string {
  const label = encodeURIComponent(issuer) + ":" + encodeURIComponent(account);
  return "otpauth://totp/" + label + "?secret=" + secret + "&issuer=" + encodeURIComponent(issuer);
}
