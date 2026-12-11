import { Hono } from "hono";
import { z } from "zod";
import type { DraftResponse, InvalidResponse } from "../../../shared/admin";
import { contentKind } from "../../../shared/content/parse";
import { validateFile } from "../../../shared/content/validate";
import { pendingImage } from "../../lib/baseline";
import { getDraft, recordAudit, saveDraft } from "../../lib/drafts";
import type { AdminApp } from "./index";

const UploadSchema = z.object({
  /** File name only, e.g. "diagram.png". It is published as /media/diagram.png. */
  name: z.string().max(100),
  /** The image's bytes as base64. */
  content: z.string(),
  /** Set when replacing an image that is already published. */
  baseSha: z
    .string()
    .regex(/^[0-9a-f]{40}$/)
    .nullable()
    .default(null),
});

const contentTypes: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
};

export const media = new Hono<AdminApp>();

// Uploads an image. It is kept as a draft of public/media/<name> and reaches the site, like any
// other draft, when it is published. Images live in git, hence the 1 MB cap.
media.post("/", async (c) => {
  const body = UploadSchema.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return c.json({ error: "Expected { name, content } with the image as base64" }, 400);

  const path = `public/media/${body.data.name}`;
  const issues = validateFile(path, body.data.content, "base64");
  if (issues.length) return c.json<InvalidResponse>({ error: "The image was not saved", issues }, 422);

  const draft = await saveDraft(c.env.DB, { path, content: body.data.content, encoding: "base64", deleted: false, baseSha: body.data.baseSha, hold: false });
  await recordAudit(c.env.DB, "media.upload", path);
  return c.json<DraftResponse>({ draft });
});

// The bytes of an uploaded image that isn't on the site yet, so the admin can show it: a draft, or
// one that was published and is still deploying.
media.get("/", async (c) => {
  const path = c.req.query("path") ?? "";
  if (contentKind(path) !== "media") return c.json({ error: "No such image" }, 404);
  const draft = await getDraft(c.env.DB, path);
  const base64 = draft ? (draft.deleted || draft.encoding !== "base64" ? null : draft.content) : await pendingImage(c.env.DB, path);
  if (base64 === null) return c.json({ error: "No such image" }, 404);

  const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  const extension = path.slice(path.lastIndexOf(".") + 1);
  return new Response(bytes, { headers: { "Content-Type": contentTypes[extension], "X-Content-Type-Options": "nosniff" } });
});
