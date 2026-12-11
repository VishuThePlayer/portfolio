# Site content

Everything the site says lives here. It's checked against `shared/content/schema.ts` at build time,
so a mistake fails the build with a message naming the file.

These files are the published content. The admin page edits them too: it keeps unpublished changes
as drafts in the database, and publishing writes them here in one commit.

| File | What it holds |
|---|---|
| `seed/site.json` | Profile, socials, stack, and which home sections show (in order) |
| `seed/experience.json` | Jobs |
| `seed/education.json` | School and achievements |
| `seed/uses.json` | Toolbox row on the home page and the /uses page |
| `seed/testimonials.json` | What people said about working with you. Empty (`[]`) hides the home section and keeps `/testimonials` out of the menus |
| `seed/sponsors.json` | Sponsor tiers (each with a link to its payment page) and the names of backers. With no tiers and no backers the home section and `/sponsor` stay hidden |
| `seed/projects/*.md` | One file per project: frontmatter for the card, body for the case study |
| `seed/posts/*.md` | Published blog posts |
| `drafts/*.md` | Your private drafts. Git ignores this folder, so it never reaches GitHub, and drafts only show while running `npm run dev` |

## Profile fields worth knowing

- `avatarUrl`: put a photo in `public/` and set this to e.g. `/avatar.jpg`. Empty shows your initials.
- `bannerSrc`: a GIF or video in `public/`, e.g. `/banner.webm`. Empty shows the animated pipeline.
- `resumeUrl`: put your resume at `public/resume.pdf` (without your phone number), then set `/resume.pdf`.
- `sections[].enabled`: turn a home section off without deleting anything.
- `about`: wrap a key word or phrase in double brackets, e.g. `[[paying customers]]`, to underline it and
  show a coloured selection box on hover. Keep it to a few per paragraph.

## A project's system diagram

A line of its own reading `<!-- diagram: asterick -->` in a project's Markdown puts that diagram there on
the project's page. The diagrams are code, in `src/lib/diagram/` (see the main README); the line only says
where one goes. Everywhere else, the admin's preview included, the line is not shown.

## Writing a post

1. Create a Markdown file in `content/drafts/`, e.g. `content/drafts/kafka-alerts.md`. It shows up
   on your local preview (`npm run dev`) with a "draft" label and nowhere else.
2. When it's ready, move it to `content/seed/posts/` and push. The file name becomes the address:
   `kafka-alerts.md` is published at `/blog/kafka-alerts`.

Start every post with this block:

```markdown
---
title: How we route critical patient alerts with Kafka
summary: One line for the post list, RSS and link previews.
date: 2026-12-20
tags: [kafka, node]
---
```

Below it, normal Markdown works: headings (`##` and `###` become the table of contents), **bold**,
links, lists, tables and fenced code blocks with a language, e.g. ` ```ts `. Raw HTML is removed.

