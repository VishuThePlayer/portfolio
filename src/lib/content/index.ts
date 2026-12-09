import "server-only";

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import type { z } from "zod";
import {
  EducationSchema,
  JobSchema,
  PostMetaSchema,
  ProjectMetaSchema,
  SiteSchema,
  UsesSchema,
  type Post,
  type Project,
} from "./schema";

// The only module that reads site content. Components call these functions and never touch the
// files directly, so the source can later move from content/seed/ to the database without
// changing any component. Everything here runs at build time.

const CONTENT_DIR = path.join(process.cwd(), "content", "seed");
const WORDS_PER_MINUTE = 220;

function readJson<T extends z.ZodType>(file: string, schema: T): z.infer<T> {
  const raw: unknown = JSON.parse(readFileSync(path.join(CONTENT_DIR, file), "utf8"));
  const result = schema.safeParse(raw);
  if (!result.success) throw new Error(`content/seed/${file} is invalid:\n${result.error.message}`);
  return result.data;
}

function readMarkdownDir<T extends z.ZodType>(dir: string, schema: T) {
  const folder = path.join(CONTENT_DIR, dir);
  // Git doesn't keep empty folders, so a missing folder just means "nothing written yet".
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((file) => file.endsWith(".md"))
    .map((file) => {
      const { data, content } = matter(readFileSync(path.join(folder, file), "utf8"));
      const result = schema.safeParse(data);
      if (!result.success) throw new Error(`content/seed/${dir}/${file} has invalid frontmatter:\n${result.error.message}`);
      return { slug: file.replace(/\.md$/, ""), meta: result.data as z.infer<T>, body: content.trim() };
    });
}

export const getSite = () => readJson("site.json", SiteSchema);
export const getExperience = () => readJson("experience.json", JobSchema.array());
export const getEducation = () => readJson("education.json", EducationSchema);
export const getUses = () => readJson("uses.json", UsesSchema);

export function getProjects(): Project[] {
  return readMarkdownDir("projects", ProjectMetaSchema)
    .map(({ slug, meta, body }) => ({ ...meta, slug, body }))
    .sort((a, b) => a.order - b.order);
}

export function getProject(slug: string): Project | undefined {
  return getProjects().find((project) => project.slug === slug);
}

// Newest first. Drafts are visible while developing and left out of production builds.
export function getPosts(): Post[] {
  const showDrafts = process.env.NODE_ENV === "development";
  return readMarkdownDir("posts", PostMetaSchema)
    .filter(({ meta }) => showDrafts || !meta.draft)
    .map(({ slug, meta, body }) => ({
      ...meta,
      slug,
      body,
      readingMinutes: Math.max(1, Math.round(body.split(/\s+/).length / WORDS_PER_MINUTE)),
    }))
    .sort((a, b) => b.date.getTime() - a.date.getTime());
}

export function getPost(slug: string): Post | undefined {
  return getPosts().find((post) => post.slug === slug);
}
