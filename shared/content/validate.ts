import type { z } from "zod";
import { isSafeHref, markdownLinks } from "./links";
import { contentKind, parseMarkdownFile, type ContentKind } from "./parse";
import { EducationSchema, JobSchema, PostMetaSchema, ProjectMetaSchema, SiteSchema, SponsorsSchema, TestimonialSchema, UsesSchema } from "./schema";

// The one check every content file passes through: at build time, in the admin form before saving,
// and in the Worker before a draft is stored or published.

export type Encoding = "utf8" | "base64";

export const MAX_TEXT_BYTES = 200 * 1024;
export const MAX_MEDIA_BYTES = 1024 * 1024;

const schemas = {
  site: SiteSchema,
  experience: JobSchema.array(),
  education: EducationSchema,
  uses: UsesSchema,
  testimonials: TestimonialSchema.array(),
  sponsors: SponsorsSchema,
  project: ProjectMetaSchema,
  post: PostMetaSchema,
} satisfies Record<Exclude<ContentKind, "media">, z.ZodType>;

// Fields that end up in an href or src.
const LINK_FIELDS = new Set(["href", "siteUrl", "avatarUrl", "bannerSrc", "resumeUrl", "live", "source"]);

/** Returns what is wrong with a file, one message per problem. An empty list means it can be published. */
export function validateFile(path: string, content: string, encoding: Encoding = "utf8"): string[] {
  const kind = contentKind(path);
  if (!kind) {
    return [
      "This path can't be edited. Allowed: the JSON files in content/seed, projects/*.md and posts/*.md " +
        "(lowercase letters, digits and dashes), and images in public/media.",
    ];
  }

  if (kind === "media") return encoding === "base64" ? validateImage(path, content) : ["Images must be sent as base64."];
  if (encoding !== "utf8") return ["Text files must be sent as plain text."];
  if (new TextEncoder().encode(content).length > MAX_TEXT_BYTES) return [`The file is larger than ${MAX_TEXT_BYTES / 1024} KB.`];

  return kind === "project" || kind === "post" ? validateMarkdown(kind, content) : validateJson(kind, content);
}

function validateJson(kind: Exclude<ContentKind, "project" | "post" | "media">, text: string): string[] {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    return [`Not valid JSON: ${(error as Error).message}`];
  }

  const issues = [...schemaIssues(schemas[kind], value), ...linkFieldIssues(value)];
  if (kind === "site") issues.push(...duplicateSectionIssues(value));
  return issues;
}

function validateMarkdown(kind: "project" | "post", text: string): string[] {
  let file: { data: unknown; body: string };
  try {
    file = parseMarkdownFile(text);
  } catch (error) {
    return [`The frontmatter is not valid YAML: ${(error as Error).message}`];
  }

  const unsafeLinks = markdownLinks(file.body).filter((link) => !isSafeHref(link));
  return [
    ...schemaIssues(schemas[kind], file.data),
    ...linkFieldIssues(file.data),
    ...unsafeLinks.map((link) => `Link "${link}" must start with https://, mailto: or / (a page on this site).`),
  ];
}

function schemaIssues(schema: z.ZodType, value: unknown): string[] {
  const result = schema.safeParse(value);
  if (result.success) return [];
  return result.error.issues.map((issue) => (issue.path.length ? `${issue.path.join(".")}: ${issue.message}` : issue.message));
}

function linkFieldIssues(value: unknown, trail: string[] = []): string[] {
  if (Array.isArray(value)) return value.flatMap((item, index) => linkFieldIssues(item, [...trail, String(index)]));
  if (typeof value !== "object" || value === null) return [];

  return Object.entries(value).flatMap(([key, field]) => {
    const here = [...trail, key];
    if (typeof field === "string" && LINK_FIELDS.has(key)) {
      return isSafeHref(field) ? [] : [`${here.join(".")}: must start with https://, mailto: or / (a file on this site).`];
    }
    return linkFieldIssues(field, here);
  });
}

function duplicateSectionIssues(site: unknown): string[] {
  const parsed = SiteSchema.safeParse(site);
  if (!parsed.success) return [];
  const ids = parsed.data.sections.map((section) => section.id);
  const repeated = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
  return repeated.map((id) => `sections: "${id}" is listed more than once.`);
}

// The first bytes of each image format, so a renamed file of another kind is refused.
const imageSignatures: Record<string, (bytes: Uint8Array) => boolean> = {
  png: (bytes) => startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  jpg: (bytes) => startsWith(bytes, [0xff, 0xd8, 0xff]),
  jpeg: (bytes) => startsWith(bytes, [0xff, 0xd8, 0xff]),
  gif: (bytes) => ascii(bytes, 0, 6) === "GIF87a" || ascii(bytes, 0, 6) === "GIF89a",
  webp: (bytes) => ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP",
  avif: (bytes) => ascii(bytes, 4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(bytes, 8, 12)),
};

const startsWith = (bytes: Uint8Array, signature: number[]) => signature.every((byte, index) => bytes[index] === byte);
const ascii = (bytes: Uint8Array, from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));

function validateImage(path: string, base64: string): string[] {
  // Four base64 characters hold three bytes; checked first so a huge upload is never decoded.
  if (base64.length > Math.ceil(MAX_MEDIA_BYTES / 3) * 4) return [`The image is larger than ${MAX_MEDIA_BYTES / 1024 / 1024} MB.`];

  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  } catch {
    return ["The image is not valid base64."];
  }

  const extension = path.slice(path.lastIndexOf(".") + 1);
  return imageSignatures[extension](bytes) ? [] : [`The file's contents are not a .${extension} image.`];
}
