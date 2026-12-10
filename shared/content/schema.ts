import { z } from "zod";

// The shape of every piece of site content. Loaders validate against these at build time, so a
// typo in a content file fails the build with a clear message instead of breaking a page.
// Types only from this file are safe to import into client components.

export const socialNames = ["github", "linkedin", "x", "leetcode", "codeforces", "email"] as const;
export type SocialName = (typeof socialNames)[number];

export const sectionIds = [
  "stack",
  "experience",
  "projects",
  "activity",
  "insights",
  "writing",
  "toolbox",
  "education",
  "testimonials",
  "sponsors",
  "contact",
] as const;
export type SectionId = (typeof sectionIds)[number];

export const coverNames = ["gateway", "terminal", "jobs"] as const;
export type CoverName = (typeof coverNames)[number];

export const ProfileSchema = z.object({
  name: z.string(),
  handle: z.string(),
  role: z.string(),
  location: z.string(),
  email: z.email(),
  siteUrl: z.url(),
  available: z.boolean(),
  headline: z.string(),
  roles: z.array(z.string()).min(1),
  avatarUrl: z.string(),
  bannerSrc: z.string(),
  about: z.array(z.string()),
  resumeUrl: z.string(),
});

export const SiteSchema = z.object({
  profile: ProfileSchema,
  socials: z.array(z.object({ name: z.enum(socialNames), label: z.string(), href: z.string() })),
  stack: z.array(z.string()),
  sections: z.array(z.object({ id: z.enum(sectionIds), title: z.string(), enabled: z.boolean() })),
  insights: z.object({
    /** Visitors needed in the last 7 days before the home page shows the chart. 0 always shows it. */
    minVisitors: z.number().int().min(0),
  }),
});

export const JobSchema = z.object({
  company: z.string(),
  role: z.string(),
  period: z.string(),
  place: z.string(),
  points: z.array(z.string()),
});

export const EducationSchema = z.object({
  school: z.string(),
  degree: z.string(),
  period: z.string(),
  note: z.string(),
  achievements: z.array(z.string()),
});

export const UsesSchema = z.object({
  toolbox: z.array(z.string()),
  groups: z.array(
    z.object({
      title: z.string(),
      items: z.array(z.object({ name: z.string(), note: z.string(), href: z.url().optional() })),
    }),
  ),
});

// Something a real person said about working with the owner, quoted with their permission.
export const TestimonialSchema = z.object({
  name: z.string().min(1),
  /** Who they are, e.g. "Engineering Manager, Acme". */
  role: z.string(),
  quote: z.string().min(1),
  /** Their profile, or where they said it. */
  href: z.url().optional(),
});

// Ways to support the owner's work, and the people who have. Payments happen on the linked
// service; this site only shows the links and the names entered here.
export const SponsorsSchema = z.object({
  /** A line or two above the tiers on /sponsor. */
  intro: z.string(),
  tiers: z.array(
    z.object({
      name: z.string().min(1),
      /** As it should read, e.g. "₹500 a month". */
      price: z.string().min(1),
      description: z.string(),
      /** The payment page for this tier, on GitHub Sponsors, Razorpay or similar. */
      href: z.url(),
    }),
  ),
  backers: z.array(z.object({ name: z.string().min(1), href: z.url().optional() })),
});

// Frontmatter of a project Markdown file. The body below the frontmatter is the case study.
export const ProjectMetaSchema = z.object({
  name: z.string().min(1),
  order: z.number(),
  cover: z.enum(coverNames),
  summary: z.string().min(1),
  tags: z.array(z.string()),
  live: z.url().optional(),
  source: z.url().optional(),
  status: z.string().optional(),
});

// Frontmatter of a blog post. Whether it's a draft depends on its folder, not on a field.
export const PostMetaSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  date: z.coerce.date(),
  tags: z.array(z.string()).default([]),
});

export type Site = z.infer<typeof SiteSchema>;
export type Profile = Site["profile"];
export type Social = Site["socials"][number];
export type Job = z.infer<typeof JobSchema>;
export type Education = z.infer<typeof EducationSchema>;
export type Uses = z.infer<typeof UsesSchema>;
export type Testimonial = z.infer<typeof TestimonialSchema>;
export type Sponsors = z.infer<typeof SponsorsSchema>;
export type Project = z.infer<typeof ProjectMetaSchema> & { slug: string; body: string };
export type Post = z.infer<typeof PostMetaSchema> & { slug: string; body: string; draft: boolean; readingMinutes: number };
