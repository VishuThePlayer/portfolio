import { Hono } from "hono";
import { z } from "zod";
import type { DraftResponse, DraftsResponse, InvalidResponse } from "../../../shared/admin";
import { contentKind } from "../../../shared/content/parse";
import { validateFile } from "../../../shared/content/validate";
import { deleteDraft, getDraft, listDrafts, recordAudit, saveDraft } from "../../lib/drafts";
import type { AdminApp } from "./index";

const BodySchema = z.object({
  path: z.string().max(200),
  content: z.string(),
  encoding: z.enum(["utf8", "base64"]).default("utf8"),
  deleted: z.boolean().default(false),
  baseSha: z
    .string()
    .regex(/^[0-9a-f]{40}$/)
    .nullable()
    .default(null),
  hold: z.boolean().default(false),
});

export const drafts = new Hono<AdminApp>();

// All drafts, or with ?path= the one draft of that file.
drafts.get("/", async (c) => {
  const path = c.req.query("path");
  if (path !== undefined) {
    const draft = await getDraft(c.env.DB, path);
    return draft ? c.json<DraftResponse>({ draft }) : c.json({ error: "No draft of that file" }, 404);
  }

  const all = await listDrafts(c.env.DB);
  // Image bytes are left out of the list; they are large and rarely needed.
  return c.json<DraftsResponse>({ drafts: all.map((draft) => (draft.encoding === "base64" ? { ...draft, content: null } : draft)) });
});

// Saves a file as a draft. Nothing invalid is stored, so whatever is here can be published.
drafts.put("/", async (c) => {
  const body = BodySchema.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return c.json({ error: "Expected { path, content } with optional encoding, deleted, baseSha and hold" }, 400);
  const input = body.data;

  const issues = input.deleted ? deletionIssues(input.path, input.baseSha) : validateFile(input.path, input.content, input.encoding);
  if (issues.length) return c.json<InvalidResponse>({ error: "The file was not saved", issues }, 422);

  const draft = await saveDraft(c.env.DB, input.deleted ? { ...input, content: "", encoding: "utf8" } : input);
  await recordAudit(c.env.DB, input.deleted ? "draft.delete-file" : "draft.save", input.path);
  return c.json<DraftResponse>({ draft });
});

// Throws the draft away; the published file, if there is one, stays as it is.
drafts.delete("/", async (c) => {
  const path = c.req.query("path") ?? "";
  if (!(await deleteDraft(c.env.DB, path))) return c.json({ error: "No draft of that file" }, 404);
  await recordAudit(c.env.DB, "draft.discard", path);
  return c.json({ ok: true });
});

function deletionIssues(path: string, baseSha: string | null): string[] {
  const kind = contentKind(path);
  if (kind !== "project" && kind !== "post" && kind !== "media") return ["Only projects, posts and images can be deleted."];
  if (!baseSha) return ["This file isn't published, so there is nothing to delete. Discard the draft instead."];
  return [];
}
