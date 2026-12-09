# Portfolio

Personal site built with Next.js 16 (static export), React 19, Tailwind CSS v4 and Motion.

## Edit the content
Everything the site says lives in `src/content/profile.ts`: bio, links, stack, experience, projects.
Colours and fonts are at the top of `src/app/globals.css` and in `src/app/layout.tsx`.

## Run locally
```bash
npm install
npm run dev        # http://localhost:3000
```

## Build and deploy
`npm run build` writes a plain static site to `out/`. Any static host can serve it.

**Cloudflare (recommended, free, commercial use allowed, many sites per account):**
```bash
npx wrangler login   # once
npm run deploy       # builds and uploads out/ using wrangler.jsonc
```
Or connect the GitHub repo in the Cloudflare dashboard (Workers & Pages → Create → Import a repository),
with build command `npm run build` and output directory `out`. Every push to `main` then redeploys.

## Credits
The cursor-chasing cat is [oneko.js](https://github.com/adryd325/oneko.js) by adryd (MIT, see `public/oneko/LICENSE`).
