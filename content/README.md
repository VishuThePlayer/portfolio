# Site content

Everything the site says lives here. It's checked against `src/lib/content/schema.ts` at build time,
so a mistake fails the build with a message naming the file.

Later the admin page will keep this content in the database. These files then become the starting
data that gets imported once.

| File | What it holds |
|---|---|
| `seed/site.json` | Profile, socials, stack, and which home sections show (in order) |
| `seed/experience.json` | Jobs |
| `seed/education.json` | School and achievements |
| `seed/uses.json` | Toolbox row on the home page and the /uses page |
| `seed/projects/*.md` | One file per project: frontmatter for the card, body for the case study |
| `seed/posts/*.md` | Blog posts. `draft: true` shows a post only while running `npm run dev` |

## Profile fields worth knowing

- `avatarUrl`: put a photo in `public/` and set this to e.g. `/avatar.jpg`. Empty shows your initials.
- `bannerSrc`: a GIF or video in `public/`, e.g. `/banner.webm`. Empty shows the animated pipeline.
- `resumeUrl`: put your resume at `public/resume.pdf` (without your phone number), then set `/resume.pdf`.
- `sections[].enabled`: turn a home section off without deleting anything.
- `about`: wrap a key word or phrase in double brackets, e.g. `[[paying customers]]`, to underline it and
  show a coloured selection box on hover. Keep it to a few per paragraph.
