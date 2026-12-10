import { Hono } from "hono";
import { z } from "zod";
import type { MessagesResponse } from "../../../shared/contact";
import { deleteMessage, listMessages, markMessage } from "../../lib/messages";
import type { AdminApp } from "./index";

const ReadSchema = z.object({ read: z.boolean() });
const idOf = (text: string): number | null => (/^[1-9][0-9]{0,14}$/.test(text) ? Number(text) : null);

/** The inbox: what people sent through the contact form. */
export const messages = new Hono<AdminApp>();

messages.get("/", async (c) => c.json<MessagesResponse>({ messages: await listMessages(c.env.DB) }));

messages.put("/:id", async (c) => {
  const id = idOf(c.req.param("id"));
  const body = ReadSchema.safeParse(await c.req.json().catch(() => null));
  if (id === null || !body.success) return c.json({ error: "Expected { read: true or false }" }, 400);
  if (!(await markMessage(c.env.DB, id, body.data.read))) return c.json({ error: "No such message" }, 404);
  return c.json({ ok: true });
});

messages.delete("/:id", async (c) => {
  const id = idOf(c.req.param("id"));
  if (id === null || !(await deleteMessage(c.env.DB, id))) return c.json({ error: "No such message" }, 404);
  return c.json({ ok: true });
});
