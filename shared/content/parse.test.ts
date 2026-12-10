import { describe, expect, it } from "vitest";
import { contentKind, formatMarkdownFile, parseMarkdownFile, slugOf } from "./parse";

describe("contentKind", () => {
  it("recognises the files the admin may write", () => {
    expect(contentKind("content/seed/site.json")).toBe("site");
    expect(contentKind("content/seed/projects/jarvis.md")).toBe("project");
    expect(contentKind("content/seed/posts/kafka-alerts.md")).toBe("post");
    expect(contentKind("public/media/diagram-1.png")).toBe("media");
  });

  it.each([
    "package.json",
    ".github/workflows/deploy.yml",
    "content/seed/../../package.json",
    "content/seed/posts/../site.json",
    "content/seed/posts/Has_Capitals.md",
    "content/seed/posts/nested/post.md",
    "content/seed/other.json",
    "content/drafts/post.md",
    "public/media/logo.svg",
    "public/media/../_headers",
    "public/oneko/oneko.js",
    "/content/seed/site.json",
  ])("refuses %s", (path) => {
    expect(contentKind(path)).toBeNull();
  });
});

describe("parseMarkdownFile", () => {
  it("splits frontmatter from the body", () => {
    const { data, body } = parseMarkdownFile("---\ntitle: Hello\ntags: [a, b]\n---\n\n## Heading\n\nText\n");
    expect(data).toEqual({ title: "Hello", tags: ["a", "b"] });
    expect(body).toBe("## Heading\n\nText");
  });

  it("handles Windows line endings and a missing or empty frontmatter", () => {
    expect(parseMarkdownFile("---\r\ntitle: Hi\r\n---\r\nBody")).toEqual({ data: { title: "Hi" }, body: "Body" });
    expect(parseMarkdownFile("Just text")).toEqual({ data: {}, body: "Just text" });
    expect(parseMarkdownFile("---\n---\nBody")).toEqual({ data: {}, body: "Body" });
  });

  it("throws on broken YAML", () => {
    expect(() => parseMarkdownFile("---\ntitle: [unclosed\n---\nBody")).toThrow();
  });

  it("reads back what formatMarkdownFile writes", () => {
    const data = { title: "A long title: with a colon", summary: "x".repeat(200), date: "2026-12-20", tags: ["kafka"] };
    expect(parseMarkdownFile(formatMarkdownFile(data, "Body text"))).toEqual({ data, body: "Body text" });
  });
});

describe("slugOf", () => {
  it("is the file name without .md", () => {
    expect(slugOf("content/seed/posts/kafka-alerts.md")).toBe("kafka-alerts");
  });
});
