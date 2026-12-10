import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import type { Env } from "../env";

export type AdminMode = "access" | "dev";
export type Owner = { email: string };

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);
const ONE_HOUR = 60 * 60 * 1000;

/**
 * How this request may sign in, or null when there is no admin for it: ADMIN_AUTH is unset or
 * unknown, "access" is missing one of its settings, or "dev" is asked for on a real hostname.
 * With null, every admin route answers 404.
 */
export function adminMode(env: Env, requestUrl: string): AdminMode | null {
  if (env.ADMIN_AUTH === "access") return env.ACCESS_TEAM_DOMAIN && env.ACCESS_AUD && env.OWNER_EMAIL ? "access" : null;
  if (env.ADMIN_AUTH === "dev") return LOCAL_HOSTS.has(new URL(requestUrl).hostname) ? "dev" : null;
  return null;
}

/** Returns the signed-in owner, or null. `getKey` exists so tests can supply their own signing keys. */
export async function authenticate(request: Request, env: Env, getKey?: JWTVerifyGetKey): Promise<Owner | null> {
  const mode = adminMode(env, request.url);
  if (mode === "dev") return { email: "dev@localhost" };
  if (mode !== "access") return null;

  // Cloudflare Access adds this header after its own login. It is checked again here, so a
  // mistake in the Access policy, or a request that reaches the Worker another way, still fails.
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
    return email && email === env.OWNER_EMAIL!.trim().toLowerCase() ? { email } : null;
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
