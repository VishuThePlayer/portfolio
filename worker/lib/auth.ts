import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { isPasswordHash } from "../../shared/password";
import { isTotpSecret } from "../../shared/totp";
import type { Env } from "../env";
import { hasSession } from "./session";

export type AdminMode = "password" | "access" | "dev";
export type Owner = { name: string };

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);
const ONE_HOUR = 60 * 60 * 1000;
// Long enough that the address can't be found by trying names.
const SLUG_FORMAT = /^[a-z0-9-]{16,64}$/;
const MIN_SECRET_LENGTH = 32;

/**
 * How this request may sign in, or null when there is no admin for it. With null nothing
 * about the admin exists: its address answers 404 like any other unknown address.
 *
 * It is null unless ADMIN_SLUG (the secret part of the admin's address) is set and ADMIN_AUTH is:
 *   - "password", with every login secret present and well-formed;
 *   - "access", with the three Cloudflare Access settings present;
 *   - "dev", on localhost only.
 */
export function adminMode(env: Env, requestUrl: string): AdminMode | null {
  if (!env.ADMIN_SLUG || !SLUG_FORMAT.test(env.ADMIN_SLUG)) return null;

  switch (env.ADMIN_AUTH) {
    case "password": {
      const complete =
        Boolean(env.ADMIN_USERNAME) &&
        isPasswordHash(env.ADMIN_PASSWORD_HASH ?? "") &&
        (env.ADMIN_PEPPER ?? "").length >= MIN_SECRET_LENGTH &&
        (env.SESSION_SECRET ?? "").length >= MIN_SECRET_LENGTH &&
        // A one-time code secret is optional, but a broken one must not quietly turn the second factor off.
        (env.ADMIN_TOTP_SECRET === undefined || env.ADMIN_TOTP_SECRET === "" || isTotpSecret(env.ADMIN_TOTP_SECRET));
      return complete ? "password" : null;
    }
    case "access":
      return env.ACCESS_TEAM_DOMAIN && env.ACCESS_AUD && env.OWNER_EMAIL ? "access" : null;
    case "dev":
      return LOCAL_HOSTS.has(new URL(requestUrl).hostname) ? "dev" : null;
    default:
      return null;
  }
}

/** Returns the signed-in owner, or null. `getKey` exists so tests can supply their own signing keys. */
export async function authenticate(request: Request, env: Env, getKey?: JWTVerifyGetKey): Promise<Owner | null> {
  switch (adminMode(env, request.url)) {
    case "password":
      return (await hasSession(request, env.DB, env.SESSION_SECRET!)) ? { name: "owner" } : null;
    case "access":
      return verifyAccessToken(request, env, getKey);
    case "dev":
      return { name: "dev@localhost" };
    default:
      return null;
  }
}

// Cloudflare Access adds a signed header after its own login. It is checked again here, so a
// mistake in the Access policy, or a request that reaches the Worker another way, still fails.
async function verifyAccessToken(request: Request, env: Env, getKey?: JWTVerifyGetKey): Promise<Owner | null> {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return null;

  const issuer = `https://${env.ACCESS_TEAM_DOMAIN!.replace(/^https:\/\//, "").replace(/\/$/, "")}`;
  try {
    const { payload } = await jwtVerify(token, getKey ?? accessKeys(issuer), {
      issuer,
      audience: env.ACCESS_AUD,
      algorithms: ["RS256"],
    });
    const email = typeof payload.email === "string" ? payload.email.toLowerCase() : "";
    return email && email === env.OWNER_EMAIL!.trim().toLowerCase() ? { name: email } : null;
  } catch {
    return null;
  }
}

const keySets = new Map<string, JWTVerifyGetKey>();

// Access publishes its signing keys at a fixed address; they are fetched once and kept for an hour.
function accessKeys(issuer: string): JWTVerifyGetKey {
  let keys = keySets.get(issuer);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`), { cacheMaxAge: ONE_HOUR });
    keySets.set(issuer, keys);
  }
  return keys;
}
