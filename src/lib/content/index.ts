import "server-only";

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { z } from "zod";
import { parseMarkdownFile } from "../../../shared/content/parse";
import { validateFile } from "../../../shared/content/validate";
import {
  EducationSchema,
  JobSchema,
  PostMetaSchema,
  ProjectMetaSchema,
  SiteSchema,
  SponsorsSchema,
  TestimonialSchema,
  UsesSchema,
  type Post,
  type Project,
} from "./schema";

// The only module that reads site content. Components call these functions and never touch the
// files directly. Everything here runs at build time.

const SEED = "content/seed";
// Private drafts: git-ignored, never pushed, and only read while running `npm run dev`.
const DRAFTS = "content/drafts";
const WORDS_PER_MINUTE = 220;

// Reads a file by its repo path and stops the build, naming the file, if it has a mistake.
// `checkedAs` lets a private draft be held to the rules of the published folder it will move to.
function readValid(repoPath: string, checkedAs = repoPath): string {
  const text = readFileSync(path.join(process.cwd(), repoPath), "utf8");
  const issues = validateFile(checkedAs, text);
  if (issues.length) throw new Error(`${repoPath} is invalid:\n${issues.map((issue) => `- ${issue}`).join("\n")}`);
  return text;
}

function readJson<T extends z.ZodType>(file: string, schema: T): z.infer<T> {
  return schema.parse(JSON.parse(readValid(`${SEED}/${file}`)));
}

function readMarkdownDir<T extends z.ZodType>(folder: string, checkedAs: string, schema: T) {
  // Git doesn't keep empty folders, so a missing folder just means "nothing written yet".
  if (!existsSync(path.join(process.cwd(), folder))) return [];
  return readdirSync(path.join(process.cwd(), folder))
    .filter((file) => file.endsWith(".md"))
    .map((file) => {
      const { data, body } = parseMarkdownFile(readValid(`${folder}/${file}`, `${checkedAs}/${file}`));
      return { slug: file.replace(/\.md$/, ""), meta: schema.parse(data) as z.infer<T>, body };
    });
}

export const getSite = () => readJson("site.json", SiteSchema);
export const getExperience = () => readJson("experience.json", JobSchema.array());
export const getEducation = () => readJson("education.json", EducationSchema);
export const getUses = () => readJson("uses.json", UsesSchema);
export const getSponsors = () => readJson("sponsors.json", SponsorsSchema);
export const getTestimonials = () => readJson("testimonials.json", TestimonialSchema.array());

export function getProjects(): Project[] {
  return readMarkdownDir(`${SEED}/projects`, `${SEED}/projects`, ProjectMetaSchema)
    .map(({ slug, meta, body }) => ({ ...meta, slug, body }))
    .sort((a, b) => a.order - b.order);
}

export function getProject(slug: string): Project | undefined {
  return getProjects().find((project) => project.slug === slug);
}

function readPosts(folder: string, draft: boolean): Post[] {
  return readMarkdownDir(folder, `${SEED}/posts`, PostMetaSchema).map(({ slug, meta, body }) => ({
    ...meta,
    slug,
    body,
    draft,
    readingMinutes: Math.max(1, Math.round(body.split(/\s+/).length / WORDS_PER_MINUTE)),
  }));
}

// Newest first. Published posts come from content/seed/posts; while developing, private drafts
// from content/drafts are mixed in and marked as drafts. Production builds never read drafts.
export function getPosts(): Post[] {
  const published = readPosts(`${SEED}/posts`, false);
  const drafts = process.env.NODE_ENV === "development" ? readPosts(DRAFTS, true) : [];
  return [...published, ...drafts].sort((a, b) => b.date.getTime() - a.date.getTime());
}

export function getPost(slug: string): Post | undefined {
  return getPosts().find((post) => post.slug === slug);
}
