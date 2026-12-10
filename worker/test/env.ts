import type { Env } from "../env";
import worker from "../index";

const unlimited = { limit: async () => ({ success: true }) } as unknown as RateLimit;

/** A stand-in for what Cloudflare hands the Worker, for tests that call routes directly. */
export function testEnv(overrides: Partial<Env> = {}): Env {
  return {
    DB: undefined as unknown as D1Database,
    ASSETS: undefined as unknown as Fetcher,
    PULSE_LIMIT: unlimited,
    ADMIN_LIMIT: unlimited,
    CONTACT_LIMIT: unlimited,
    HASH_SECRET: "test",
    ALLOWED_ORIGINS: "http://localhost:3000",
    ADMIN_SLUG: SLUG,
    ...overrides,
  };
}

export const LOCAL_API = "http://localhost:8795";
/** Where the tests' admin lives: /api/<SLUG>/. */
export const SLUG = "test-slug-0123456789";
export const ADMIN = `/api/${SLUG}`;

/** Sends a request through the whole Worker, middleware included. */
export function call(env: Env, path: string, init?: RequestInit, base = LOCAL_API): Promise<Response> {
  return worker.fetch(new Request(`${base}${path}`, init), env, {} as ExecutionContext) as Promise<Response>;
}

/** The headers the admin page sends with every change. */
export const writeHeaders = { Origin: LOCAL_API, "Content-Type": "application/json", "X-Admin": "1" };
