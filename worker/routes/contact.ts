import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { ContactSchema, type ContactConfig, type ContactResponse } from "../../shared/contact";
import type { Env } from "../env";
import { canEmail, emailMessage } from "../lib/email";
import { saveMessage } from "../lib/messages";
import { verifyTurnstile } from "../lib/turnstile";

export const contact = new Hono<{ Bindings: Env }>();

// Turnstile is used only when both of its keys exist. Until then the honeypot, the rate limit and
// the daily cap are the form's protection.
const turnstileKeys = (env: Env) => (env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY ? { site: env.TURNSTILE_SITE_KEY, secret: env.TURNSTILE_SECRET_KEY } : null);

contact.get("/", (c) => {
  c.header("Cache-Control", "public, max-age=300");
  return c.json<ContactConfig>({ turnstileSiteKey: turnstileKeys(c.env)?.site ?? null });
});

contact.post("/", bodyLimit({ maxSize: 16 * 1024 }), async (c) => {
  const origin = c.req.header("Origin");
  const allowed = c.env.ALLOWED_ORIGINS.split(",").map((item) => item.trim());
  if (!origin || !allowed.includes(origin)) return c.json<ContactResponse>({ error: "Origin not allowed" }, 403);

  const ip = c.req.header("CF-Connecting-IP");
  const { success } = await c.env.CONTACT_LIMIT.limit({ key: ip ?? "unknown" });
  if (!success) return c.json<ContactResponse>({ error: "Too many messages. Please try again in a minute." }, 429);

  const body = ContactSchema.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return c.json<ContactResponse>({ error: body.error.issues[0].message }, 400);
  const { name, email, message, website, turnstileToken } = body.data;

  // A filled honeypot gets the same answer as a real message, so a bot learns nothing.
  if (website) return c.json<ContactResponse>({ ok: true });

  const turnstile = turnstileKeys(c.env);
  if (turnstile && !(await verifyTurnstile(turnstile.secret, turnstileToken, ip))) {
    return c.json<ContactResponse>({ error: "The check that you're a person didn't pass. Please try again." }, 403);
  }

  if (!(await saveMessage(c.env.DB, { name, email, message }))) {
    return c.json<ContactResponse>({ error: "The inbox is full for today. Please use the email address instead." }, 429);
  }
  if (canEmail(c.env)) await emailMessage(c.env, { name, email, message });

  return c.json<ContactResponse>({ ok: true });
});
