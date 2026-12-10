import { describe, expect, it } from "vitest";
import { isSafeHref } from "./links";
import { MAX_MEDIA_BYTES, MAX_TEXT_BYTES, validateFile } from "./validate";

const site = {
  profile: {
    name: "A Person",
    handle: "person",
    role: "Engineer",
    location: "Somewhere",
    email: "person@example.com",
    siteUrl: "https://example.com",
    available: true,
    headline: "Hello",
    roles: ["things"],
    avatarUrl: "",
    bannerSrc: "/media/banner.png",
    about: ["About me"],
    resumeUrl: "",
  },
  socials: [{ name: "github", label: "GitHub", href: "https://github.com/person" }],
  stack: ["TypeScript"],
  sections: [
    { id: "stack", title: "Stack", enabled: true },
    { id: "projects", title: "Projects", enabled: false },
  ],
  insights: { minVisitors: 30 },
};

const SITE_PATH = "content/seed/site.json";
const POST_PATH = "content/seed/posts/first-post.md";
const post = (body: string) => `---\ntitle: First\nsummary: A post\ndate: 2026-12-20\n---\n\n${body}\n`;

const PNG = btoa(String.fromCharCode(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0));

describe("validateFile", () => {
  it("accepts a valid site.json", () => {
    expect(validateFile(SITE_PATH, JSON.stringify(site))).toEqual([]);
  });

  it("refuses paths outside the allowlist", () => {
    expect(validateFile("wrangler.jsonc", "{}")).toHaveLength(1);
    expect(validateFile("content/seed/posts/../../../package.json", "{}")).toHaveLength(1);
  });

  it("reports broken JSON and schema mistakes by field", () => {
    expect(validateFile(SITE_PATH, "{ nope")[0]).toMatch(/^Not valid JSON/);
    const issues = validateFile(SITE_PATH, JSON.stringify({ ...site, profile: { ...site.profile, email: "nope" } }));
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatch(/^profile\.email: /);
  });

  it("refuses a section listed twice", () => {
    const sections = [...site.sections, { id: "stack", title: "Again", enabled: true }];
    expect(validateFile(SITE_PATH, JSON.stringify({ ...site, sections }))).toEqual(['sections: "stack" is listed more than once.']);
  });

  it("refuses script and http links in link fields", () => {
    const socials = [{ name: "github", label: "GitHub", href: "javascript:alert(1)" }];
    expect(validateFile(SITE_PATH, JSON.stringify({ ...site, socials }))[0]).toMatch(/^socials\.0\.href: /);
    const profile = { ...site.profile, resumeUrl: "http://example.com/resume.pdf" };
    expect(validateFile(SITE_PATH, JSON.stringify({ ...site, profile }))[0]).toMatch(/^profile\.resumeUrl: /);
  });

  it("checks testimonials, and accepts none at all", () => {
    const path = "content/seed/testimonials.json";
    const testimonial = { name: "A Colleague", role: "Manager, Somewhere", quote: "Good to work with.", href: "https://example.com/them" };
    expect(validateFile(path, "[]")).toEqual([]);
    expect(validateFile(path, JSON.stringify([testimonial]))).toEqual([]);
    expect(validateFile(path, JSON.stringify([{ ...testimonial, quote: "" }]))[0]).toMatch(/^0\.quote: /);
    expect(validateFile(path, JSON.stringify([{ ...testimonial, href: "javascript:alert(1)" }]))[0]).toMatch(/^0\.href: /);
  });

  it("checks sponsors, and accepts none at all", () => {
    const path = "content/seed/sponsors.json";
    const tier = { name: "Coffee", price: "₹200 once", description: "Thanks!", href: "https://example.com/pay" };
    const file = (tiers: unknown[], backers: unknown[] = []) => JSON.stringify({ intro: "", tiers, backers });
    expect(validateFile(path, file([]))).toEqual([]);
    expect(validateFile(path, file([tier], [{ name: "A Backer" }]))).toEqual([]);
    expect(validateFile(path, file([{ ...tier, href: "upi://pay?pa=someone" }]))[0]).toMatch(/^tiers\.0\.href: /);
    expect(validateFile(path, file([{ ...tier, price: "" }]))[0]).toMatch(/^tiers\.0\.price: /);
    expect(validateFile(path, file([], [{ name: "" }]))[0]).toMatch(/^backers\.0\.name: /);
  });

  it("refuses text over the size cap", () => {
    expect(validateFile(POST_PATH, post("x".repeat(MAX_TEXT_BYTES)))).toEqual(["The file is larger than 200 KB."]);
  });

  it("accepts a valid post and checks its frontmatter", () => {
    expect(validateFile(POST_PATH, post("Some [link](https://example.com) and [a page](/work)."))).toEqual([]);
    expect(validateFile(POST_PATH, "---\ntitle: No summary\ndate: 2026-12-20\n---\nBody")[0]).toMatch(/^summary: /);
    expect(validateFile(POST_PATH, "---\ntitle: [broken\n---\nBody")[0]).toMatch(/not valid YAML/);
  });

  it.each([
    "[click](javascript:alert(1))",
    "[click](JaVaScRiPt:alert(1))",
    "[click](&#106;avascript:alert(1))",
    "[click](data:text/html;base64,PHNjcmlwdD4=)",
    "![image](http://example.com/a.png)",
    "[click][ref]\n\n[ref]: javascript:alert(1)",
    "<vbscript:msgbox(1)>",
    "[click](//evil.example/path)",
  ])("refuses the unsafe link in %s", (body) => {
    const issues = validateFile(POST_PATH, post(body));
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatch(/^Link /);
  });

  it("checks project frontmatter links too", () => {
    const project = "---\nname: X\norder: 1\ncover: jobs\nsummary: S\ntags: []\nlive: http://example.com\n---\nBody";
    expect(validateFile("content/seed/projects/x.md", project).some((issue) => issue.startsWith("live: "))).toBe(true);
  });

  it("accepts an image whose bytes match its extension", () => {
    expect(validateFile("public/media/shot.png", PNG, "base64")).toEqual([]);
  });

  it("refuses images that are mislabelled, not base64, too large or sent as text", () => {
    expect(validateFile("public/media/shot.jpg", PNG, "base64")).toEqual(["The file's contents are not a .jpg image."]);
    expect(validateFile("public/media/shot.png", btoa("<script>alert(1)</script>"), "base64")).toHaveLength(1);
    expect(validateFile("public/media/shot.png", "not base64!", "base64")).toEqual(["The image is not valid base64."]);
    expect(validateFile("public/media/shot.png", "A".repeat(MAX_MEDIA_BYTES * 2), "base64")).toEqual(["The image is larger than 1 MB."]);
    expect(validateFile("public/media/shot.png", PNG)).toEqual(["Images must be sent as base64."]);
    expect(validateFile(SITE_PATH, btoa(JSON.stringify(site)), "base64")).toEqual(["Text files must be sent as plain text."]);
  });
});

describe("isSafeHref", () => {
  it.each(["https://example.com", "mailto:me@example.com", "/work", "#setup", "notes/page", "", "/media/a.png"])("allows %s", (href) => {
    expect(isSafeHref(href)).toBe(true);
  });

  it.each(["javascript:alert(1)", " javascript:alert(1)", "java\tscript:alert(1)", "http://example.com", "//example.com", "/\\example.com", "data:text/html,x", "ftp://example.com"])(
    "refuses %s",
    (href) => {
      expect(isSafeHref(href)).toBe(false);
    },
  );
});
