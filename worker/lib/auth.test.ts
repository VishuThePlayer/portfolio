import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWTVerifyGetKey } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import type { Env } from "../env";
import { adminMode, authenticate } from "./auth";

const TEAM = "team.cloudflareaccess.com";
const AUD = "audience-tag";
const OWNER = "owner@example.com";

const SLUG = "test-slug-0123456789";
const accessEnv = { ADMIN_SLUG: SLUG, ADMIN_AUTH: "access", ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD, OWNER_EMAIL: OWNER } as Env;

let sign: (claims?: Record<string, unknown>, options?: { expiresAt?: number; key?: CryptoKey; alg?: string }) => Promise<string>;
let getKey: JWTVerifyGetKey;
let strangersKey: CryptoKey;

beforeAll(async () => {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  strangersKey = (await generateKeyPair("RS256")).privateKey;
  getKey = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), kid: "test-key", alg: "RS256" }] });

  sign = (claims = {}, { expiresAt, key = privateKey } = {}) => {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({ email: OWNER, ...claims })
      .setProtectedHeader({ alg: "RS256", kid: "test-key" })
      .setIssuer((claims.iss as string) ?? `https://${TEAM}`)
      .setAudience((claims.aud as string) ?? AUD)
      .setIssuedAt(now - 60)
      .setExpirationTime(expiresAt ?? now + 300)
      .sign(key);
  };
});

const request = (token?: string, url = "https://vishuu.com/api/admin/me") =>
  new Request(url, { headers: token ? { "Cf-Access-Jwt-Assertion": token } : {} });

describe("authenticate with Cloudflare Access", () => {
  it("accepts the owner's token", async () => {
    expect(await authenticate(request(await sign()), accessEnv, getKey)).toEqual({ name: OWNER });
  });

  it("ignores letter case in the email", async () => {
    expect(await authenticate(request(await sign({ email: "Owner@Example.com" })), accessEnv, getKey)).toEqual({ name: OWNER });
  });

  it("refuses a request without a token", async () => {
    expect(await authenticate(request(), accessEnv, getKey)).toBeNull();
  });

  it("refuses another person's email", async () => {
    expect(await authenticate(request(await sign({ email: "stranger@example.com" })), accessEnv, getKey)).toBeNull();
  });

  it("refuses a token without an email", async () => {
    expect(await authenticate(request(await sign({ email: undefined })), accessEnv, getKey)).toBeNull();
  });

  it("refuses a token for another application", async () => {
    expect(await authenticate(request(await sign({ aud: "another-app" })), accessEnv, getKey)).toBeNull();
  });

  it("refuses a token from another team", async () => {
    expect(await authenticate(request(await sign({ iss: "https://other.cloudflareaccess.com" })), accessEnv, getKey)).toBeNull();
  });

  it("refuses an expired token", async () => {
    const anHourAgo = Math.floor(Date.now() / 1000) - 3600;
    expect(await authenticate(request(await sign({}, { expiresAt: anHourAgo })), accessEnv, getKey)).toBeNull();
  });

  it("refuses a token signed with someone else's key", async () => {
    expect(await authenticate(request(await sign({}, { key: strangersKey })), accessEnv, getKey)).toBeNull();
  });

  it("refuses an unsigned token", async () => {
    const encode = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, "");
    const now = Math.floor(Date.now() / 1000);
    const unsigned = `${encode({ alg: "none" })}.${encode({ email: OWNER, iss: `https://${TEAM}`, aud: AUD, exp: now + 300 })}.`;
    expect(await authenticate(request(unsigned), accessEnv, getKey)).toBeNull();
  });

  it("is off when a setting is missing", async () => {
    for (const missing of ["ACCESS_TEAM_DOMAIN", "ACCESS_AUD", "OWNER_EMAIL"] as const) {
      const env = { ...accessEnv, [missing]: undefined };
      expect(adminMode(env, "https://vishuu.com/api/admin/me")).toBeNull();
      expect(await authenticate(request(await sign()), env, getKey)).toBeNull();
    }
  });
});

describe("dev mode", () => {
  const devEnv = { ADMIN_SLUG: SLUG, ADMIN_AUTH: "dev" } as Env;

  it.each(["http://localhost:8795/api/admin/me", "http://127.0.0.1:8795/api/admin/me"])("lets %s in", async (url) => {
    expect(await authenticate(request(undefined, url), devEnv)).toEqual({ name: "dev@localhost" });
  });

  it.each([
    "https://vishuu.com/api/admin/me",
    "https://www.vishuu.com/api/admin/me",
    "https://localhost.example.com/api/admin/me",
    "https://portfolio.example.workers.dev/api/admin/me",
    "http://192.168.1.5:8795/api/admin/me",
  ])("is refused on %s", async (url) => {
    expect(adminMode(devEnv, url)).toBeNull();
    expect(await authenticate(request(undefined, url), devEnv)).toBeNull();
  });
});

describe("no admin configured", () => {
  it.each([undefined, "", "github", "true"])("ADMIN_AUTH=%s lets nobody in", async (value) => {
    const env = { ...accessEnv, ADMIN_AUTH: value } as Env;
    expect(adminMode(env, "http://localhost:8795/api/admin/me")).toBeNull();
    expect(await authenticate(request(await sign(), "http://localhost:8795/api/admin/me"), env, getKey)).toBeNull();
  });
});

describe("the secret slug", () => {
  it.each([undefined, "", "admin", "short-slug", "Has-Capitals-0123456789", "has/slash-0123456789", "x".repeat(65)])("ADMIN_SLUG=%s turns the admin off", (slug) => {
    expect(adminMode({ ADMIN_AUTH: "dev", ADMIN_SLUG: slug } as Env, "http://localhost:8795/")).toBeNull();
  });
});
