import { hmacSha256, timingSafeEqual, toBase64Url } from "../../shared/password";

// Cookies that hold a random id and its signature, "<id>.<signature>". The database stores only a
// hash of the id, so reading a table gives nobody a cookie.

/** "__Host-" names are accepted by browsers only over HTTPS, for this exact host, with Path=/. */
const ATTRIBUTES = "Path=/; HttpOnly; Secure; SameSite=Strict";

const sign = async (secret: string, purpose: string, id: string) => toBase64Url(await hmacSha256(secret, purpose + id));

export async function sha256(text: string): Promise<string> {
  return toBase64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));
}

/** The Set-Cookie header for an id. `purpose` keeps one kind of cookie from passing as another. */
export async function signedCookie(name: string, id: string, secret: string, maxAgeMs: number, purpose = ""): Promise<string> {
  return `${name}=${id}.${await sign(secret, purpose, id)}; Max-Age=${maxAgeMs / 1000}; ${ATTRIBUTES}`;
}

export const clearedCookie = (name: string) => `${name}=; Max-Age=0; ${ATTRIBUTES}`;

/** The id from the request's cookie of that name, or null when there is none or its signature is wrong. */
export async function readSignedCookie(request: Request, name: string, secret: string, purpose = ""): Promise<string | null> {
  const cookies = (request.headers.get("Cookie") ?? "").split(";").map((cookie) => cookie.trim());
  const value = cookies.find((cookie) => cookie.startsWith(`${name}=`))?.slice(name.length + 1);
  const [id, signature, ...rest] = (value ?? "").split(".");
  if (!id || !signature || rest.length) return null;

  // Checked before the database is asked, so made-up cookies cost nothing.
  const encoder = new TextEncoder();
  return timingSafeEqual(encoder.encode(signature), encoder.encode(await sign(secret, purpose, id))) ? id : null;
}
