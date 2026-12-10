import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ContactConfig, MessagesResponse } from "../../shared/contact";
import type { Env } from "../env";
import { MAX_MESSAGES_PER_DAY, pruneMessages, saveMessage } from "../lib/messages";
import { ADMIN, call, testEnv, writeHeaders } from "../test/env";
import { createTestDb } from "../test/node.mjs";

const SITE = "http://localhost:3000";
const hello = { name: "Asha Rao", email: "asha@example.com", message: "Hello, I have a role you might like." };

let env: Env;
let fetched: { url: string; body: Record<string, unknown>; headers: Headers }[];
let turnstilePasses: boolean;

beforeEach(() => {
  env = testEnv({ DB: createTestDb(), ADMIN_AUTH: "dev" });
  fetched = [];
  turnstilePasses = true;
  // Stands in for Turnstile and Resend; the Worker calls nothing else.
  vi.stubGlobal("fetch", async (input: string | URL, init: RequestInit = {}) => {
    const url = String(input);
    fetched.push({ url, body: JSON.parse(String(init.body)), headers: new Headers(init.headers) });
    return Response.json(url.includes("turnstile") ? { success: turnstilePasses } : { id: "email-1" });
  });
});
afterEach(() => vi.unstubAllGlobals());

const send = (body: unknown, on = env, origin = SITE) =>
  call(on, "/api/contact", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body) });
const inbox = async (on = env) => ((await (await call(on, `${ADMIN}/messages`)).json()) as MessagesResponse).messages;

describe("contact form", () => {
  it("stores a message with nothing but the database set up", async () => {
    const response = await send(hello);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });

    expect(await inbox()).toMatchObject([{ ...hello, readAt: null }]);
    expect(fetched).toEqual([]);
  });

  it("trims the text and keeps it as plain text", async () => {
    await send({ ...hello, name: "  Asha  ", message: "  <b>Hi</b> there, this is a message.  " });
    expect(await inbox()).toMatchObject([{ name: "Asha", message: "<b>Hi</b> there, this is a message." }]);
  });

  it("accepts a filled honeypot without storing anything", async () => {
    const response = await send({ ...hello, website: "https://spam.example" });
    expect(response.status).toBe(200);
    expect(await inbox()).toEqual([]);
  });

  it.each([
    ["no name", { ...hello, name: " " }],
    ["a name with a line break", { ...hello, name: "Asha\nBcc: someone@example.com" }],
    ["a bad email", { ...hello, email: "not-an-email" }],
    ["a message that is too short", { ...hello, message: "Hi" }],
    ["a message that is too long", { ...hello, message: "x".repeat(4001) }],
    ["no body", null],
  ])("refuses %s", async (_what, body) => {
    const response = await send(body);
    expect(response.status).toBe(400);
    expect(((await response.json()) as { error: string }).error).toBeTruthy();
    expect(await inbox()).toEqual([]);
  });

  it("refuses other origins and requests with none", async () => {
    expect((await send(hello, env, "https://elsewhere.example")).status).toBe(403);
    expect((await call(env, "/api/contact", { method: "POST", body: JSON.stringify(hello) })).status).toBe(403);
    expect(await inbox()).toEqual([]);
  });

  it("refuses when the rate limit is reached", async () => {
    const limited = { ...env, CONTACT_LIMIT: { limit: async () => ({ success: false }) } as unknown as RateLimit };
    expect((await send(hello, limited)).status).toBe(429);
    expect(await inbox()).toEqual([]);
  });

  it("stops storing once the day's cap is reached", async () => {
    for (let count = 0; count < MAX_MESSAGES_PER_DAY; count++) await saveMessage(env.DB, hello);
    expect((await send(hello)).status).toBe(429);
    expect(await saveMessage(env.DB, hello, new Date(Date.now() + 25 * 60 * 60 * 1000))).toBe(true);
  });

  it("deletes messages after 180 days", async () => {
    const now = new Date("2026-12-10T00:00:00Z");
    await saveMessage(env.DB, { ...hello, name: "Old" }, new Date("2026-06-12T00:00:00Z"));
    await saveMessage(env.DB, { ...hello, name: "Recent" }, new Date("2026-06-14T00:00:00Z"));
    await pruneMessages(env.DB, now);
    expect((await inbox()).map((message) => message.name)).toEqual(["Recent"]);
  });
});

describe("contact form with Turnstile", () => {
  const keys = { TURNSTILE_SITE_KEY: "site-key", TURNSTILE_SECRET_KEY: "secret-key" };
  const config = async (on: Env) => (await (await call(on, "/api/contact")).json()) as ContactConfig;

  it("tells the form the site key only when both keys are set", async () => {
    expect(await config(env)).toEqual({ turnstileSiteKey: null });
    expect(await config({ ...env, TURNSTILE_SITE_KEY: "site-key" })).toEqual({ turnstileSiteKey: null });
    expect(await config({ ...env, ...keys })).toEqual({ turnstileSiteKey: "site-key" });
  });

  it("stores a message whose token Cloudflare accepts", async () => {
    expect((await send({ ...hello, turnstileToken: "token" }, { ...env, ...keys })).status).toBe(200);
    expect(fetched[0].body).toMatchObject({ secret: "secret-key", response: "token" });
    expect(await inbox()).toHaveLength(1);
  });

  it("refuses a missing or rejected token", async () => {
    expect((await send(hello, { ...env, ...keys })).status).toBe(403);
    turnstilePasses = false;
    expect((await send({ ...hello, turnstileToken: "token" }, { ...env, ...keys })).status).toBe(403);
    expect(await inbox()).toEqual([]);
  });
});

describe("contact form email", () => {
  const email = { RESEND_API_KEY: "resend-key", CONTACT_FROM: "Site <contact@example.com>", CONTACT_TO: "owner@example.com" };

  it("emails the owner when Resend is set up", async () => {
    await send(hello, { ...env, ...email });
    expect(fetched).toHaveLength(1);
    expect(fetched[0].url).toBe("https://api.resend.com/emails");
    expect(fetched[0].headers.get("Authorization")).toBe("Bearer resend-key");
    expect(fetched[0].body).toMatchObject({ from: email.CONTACT_FROM, to: [email.CONTACT_TO], reply_to: hello.email, subject: "Message from Asha Rao" });
    expect(fetched[0].body).not.toHaveProperty("html");
  });

  it("sends nothing when a setting is missing, and still stores the message when sending fails", async () => {
    await send(hello, { ...env, ...email, CONTACT_TO: undefined });
    expect(fetched).toEqual([]);

    vi.stubGlobal("fetch", async () => {
      throw new Error("network down");
    });
    expect((await send(hello, { ...env, ...email })).status).toBe(200);
    expect(await inbox()).toHaveLength(2);
  });
});

describe("admin inbox", () => {
  const change = (path: string, method: string, body: unknown = {}) => call(env, `${ADMIN}/messages/${path}`, { method, headers: writeHeaders, body: JSON.stringify(body) });

  it("is closed to anyone who isn't the owner", async () => {
    await send(hello);
    const signedOut = { ...env, ADMIN_AUTH: undefined };
    expect((await call(signedOut, `${ADMIN}/messages`)).status).toBe(404);
    expect((await call(env, "/api/messages")).status).toBe(404);
  });

  it("marks a message read and unread", async () => {
    await send(hello);
    const [{ id }] = await inbox();
    expect((await change(String(id), "PUT", { read: true })).status).toBe(200);
    expect((await inbox())[0].readAt).not.toBeNull();
    expect((await change(String(id), "PUT", { read: false })).status).toBe(200);
    expect((await inbox())[0].readAt).toBeNull();
    expect((await change("999", "PUT", { read: true })).status).toBe(404);
    expect((await change(String(id), "PUT", {})).status).toBe(400);
  });

  it("deletes a message", async () => {
    await send(hello);
    const [{ id }] = await inbox();
    expect((await change(String(id), "DELETE")).status).toBe(200);
    expect(await inbox()).toEqual([]);
    expect((await change(String(id), "DELETE")).status).toBe(404);
    expect((await change("abc", "DELETE")).status).toBe(404);
  });
});
