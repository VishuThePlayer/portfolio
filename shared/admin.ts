// What the admin API sends and accepts. Imported by both the Worker and the admin page.

import type { Encoding } from "./content/validate";

export type Draft = {
  /** The file's path in the repository, e.g. "content/seed/site.json". */
  path: string;
  /** The whole file: text, or base64 for an image. Empty when the draft deletes the file. */
  content: string;
  encoding: Encoding;
  /** Publishing removes the file instead of writing it. */
  deleted: boolean;
  /** The git blob the edit started from, or null for a file that isn't published yet. */
  baseSha: string | null;
  /** Not ready: Publish leaves it alone. */
  hold: boolean;
  updatedAt: string;
};

/** A draft in the list. Images come without their bytes; ask for the single draft to get them. */
export type DraftSummary = Omit<Draft, "content"> & { content: string | null };

export type DraftInput = Pick<Draft, "path" | "content"> & Partial<Pick<Draft, "encoding" | "deleted" | "baseSha" | "hold">>;

export type MeResponse = { name: string; mode: "password" | "access" | "dev" };
export type DraftsResponse = { drafts: DraftSummary[] };
export type DraftResponse = { draft: Draft };
/** Sent with status 422 when a file can't be saved or published as it is. */
export type InvalidResponse = { error: string; issues: string[] };

/**
 * The published content, written at build time to the admin's private files: every file in
 * content/seed with its text and git blob id, and the names of the images in public/media.
 */
export type Baseline = {
  /** The commit the site was built from, when known. */
  commit: string | null;
  files: Record<string, { text: string; sha: string }>;
  media: Record<string, { sha: string }>;
};
