---
title: How posts work on this site
summary: A draft that shows the format. It only appears while running npm run dev.
date: 2026-12-09
tags: [meta]
draft: true
---

Every post is a Markdown file in `content/seed/posts/`. The file name becomes the address, so
`my-first-post.md` is published at `/blog/my-first-post`.

## Frontmatter

The block between the `---` lines at the top describes the post:

| Field | Meaning |
|---|---|
| `title` | Shown as the heading and in search results |
| `summary` | One line for the post list, RSS and link previews |
| `date` | Publish date, `YYYY-MM-DD` |
| `tags` | Optional list, e.g. `[kafka, node]` |
| `draft` | `true` keeps it out of the live site |

## Writing

Normal Markdown works: **bold**, [links](https://vishuu.com), lists, tables and code.

```ts
const limit = await redis.incr(`rate:${customerId}:${today}`);
if (limit > dailyBudget) throw new TooManyRequests();
```

### Headings

Use `##` and `###`. They become the table of contents for the post.
