// What the admin API sends and accepts. Imported by both the Worker and the admin page.

import type { Encoding } from "./content/validate";
import type { Count, InsightsResponse } from "./pulse";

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

/**
 * The Insights numbers with the two lists only the owner sees: the sites that linked here by host
 * name, and cities, written "IN|Maharashtra|Pune", with at least `minCityVisitors` visitors in the range.
 */
export type AdminInsightsResponse = InsightsResponse & { referrers: Count[]; cities: Count[]; minCityVisitors: number };

export type MeResponse = { name: string; mode: "password" | "access" | "dev" };
export type DraftsResponse = { drafts: DraftSummary[] };
export type DraftResponse = { draft: Draft };
/** Sent with status 422 when a file can't be saved or published as it is. */
export type InvalidResponse = { error: string; issues: string[] };

/**
 * The published content: every file in content/seed with its text and git blob id, and the names
 * of the images in public/media. Written at build time to the admin's private files; the Worker
 * lays anything published since then over it before the admin reads it.
 */
export type Baseline = {
  /** The commit the site was built from, when known. */
  commit: string | null;
  /** When the site was built, ISO 8601. */
  builtAt: string;
  files: Record<string, { text: string; sha: string }>;
  media: Record<string, { sha: string }>;
  /** Files that were published but are not in the build yet: the live site still shows their old version. */
  pending: string[];
};

export type PublishFile = { path: string; action: "add" | "update" | "delete" };

/** What publishing would do now. Also the answer to a dry run. */
export type PublishPlan = {
  files: PublishFile[];
  /** Drafts that are held back and would be left alone. */
  held: string[];
  /** The commit message. */
  message: string;
};

export type PublishResponse = { commitSha: string; repo: string; files: PublishFile[] };

export type PublishHistoryResponse = {
  /** False until GITHUB_TOKEN is set; then only dry runs work. */
  canPublish: boolean;
  /** "owner/name" on GitHub, for links to commits and build status. */
  repo: string | null;
  publishes: { id: number; commitSha: string; paths: string[]; createdAt: string }[];
};
