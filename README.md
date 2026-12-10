# Portfolio

Personal site built with Next.js 16 (static export), React 19, Tailwind CSS v4 and Motion, with a small
API on a Cloudflare Worker (Hono + D1) for the live parts.

## Edit the content
Everything the site says lives in `content/`. See [`content/README.md`](content/README.md) for the files
and for how to write a blog post. Colours, fonts and the page width are in `src/app/globals.css` and
`src/app/layout.tsx`.

## Run locally

```bash
npm install
npm run dev          # the site, http://localhost:3000
```

### The API (visit counts and, later, the contact form)
The API runs in Cloudflare's local simulator, so nothing is deployed and no account or login is needed.

```bash
cp .dev.vars.example .dev.vars   # once; put any random string as HASH_SECRET
npm run db:migrate               # once, and again after adding a file to worker/migrations/
npm run api                      # http://localhost:8795
```

Try it:

```bash
curl http://localhost:8795/api/health
curl -X POST http://localhost:8795/api/pulse -H 'content-type: application/json' \
  -H 'User-Agent: Mozilla/5.0 Chrome/120' -H 'Origin: http://localhost:3000' -d '{"path":"/"}'
curl 'http://localhost:8795/api/insights?days=30'     # 7, 30 or 90
```

With `npm run dev` and `npm run api` both running, the home page's Insights section and `/insights` show
the numbers. Without the API they say the live numbers are unavailable.

The local database lives in `.wrangler/` (git-ignored). Delete that folder to start from empty.

Port 8795 is arbitrary; change it in the `api` script and `.dev.vars` if something else uses it.

### Checks
```bash
npm run typecheck    # the site and the Worker, which need different TypeScript settings
npm run lint
npm test
```

## How visits are counted
No cookies, and no IP address is stored. A visitor is a keyed hash of their IP and browser that includes
the day, so the same person looks different tomorrow and can't be followed. Hashes are deleted after two
days; only daily totals stay. Crawlers are ignored, and so are visitors who send Do Not Track or Global
Privacy Control. See `worker/lib/visitor.ts` and `worker/lib/analytics.ts`.

## The opening intro
The home page opens with a short sequence: one very large hello after another, in nine languages and seven
scripts, led by the green status dot. Each greeting dissolves behind the next; the last gives way to the name,
and the name and the dot glide into place on the page, which has been loaded underneath the whole time.

- The greetings live in `src/lib/greetings.ts`, one line each: the text, the language and its code. Scripts the
  site's fonts don't cover are set in fonts already on the visitor's device, so they cost no download. The pace
  is in `src/lib/intro-schedule.ts`.
- Plays on the home page only, once per browser tab. Refreshing the same tab doesn't replay it; a new tab does.
- The first visit from a browser gets the full version (every greeting, about 3.4 s before the name starts to
  glide); later visits get a short one (four hand-picked greetings that all read left to right, about 1.3 s; mark a
  greeting `short: true` to include it).
- Any key press, click, scroll or touch skips it. Visitors who ask for reduced motion never see it.
- **Replay intro** in the footer and in the Ctrl+K menu plays the full version again.
- It's decided by a tiny inline script before the first paint (`src/lib/intro-boot.ts`), so the page never
  flashes first. If the page's JavaScript never arrives, CSS hides the overlay after 5 seconds.
- To study the animation in slow motion, raise `TIME_SCALE` at the top of `src/components/intro.tsx` (and the
  5 s failsafe in `globals.css`), then put them back.

## Sounds
Every click ticks (buttons and links get the full tick, empty page a softer one), and moving the mouse onto
anything that changes the cursor plays a quieter, different sound: a short rising pip for links, buttons and
dock icons, two rising notes for links that leave the site, and a lower falling note for cards. All of it is
synthesised in the browser (`src/lib/sound.ts`), with no audio files.

- The speaker button in the dock mutes everything and remembers the choice. Visitors who ask for reduced
  motion start muted.
- Hover sounds stay silent until the visitor has clicked or pressed a key once, because browsers don't allow
  sound before that, and they're ignored on touch screens.
- Which sound an element makes follows its cursor kind (`src/lib/cursor.ts`), so adding
  `data-cursor-label="View"` to a card gives it both the label cursor and the card sound.

## When there's little traffic
Early on most visits are your own, and a chart of a few dots helps nobody. The home page's Insights section
shows its chart only once the last 7 days have at least `insights.minVisitors` visitors (30 in
`content/seed/site.json`; 0 always shows it). Below that it says the site is just getting started.
Everything is still counted, and `/insights` always shows the real numbers.

## The admin page
The admin API lives under `/api/admin` and is off until `ADMIN_AUTH` is set: unset, every admin route
answers 404, which is how production runs until the owner turns it on.

- `ADMIN_AUTH=dev` (in `.dev.vars`, see `.dev.vars.example`) lets anyone in, and is honoured only when
  the request's hostname is `localhost` or `127.0.0.1`. `npm run api` keeps the real local hostname for
  this reason.
- `ADMIN_AUTH=access` is for production. A Cloudflare Access application must cover `/admin*` and
  `/api/admin*` on both hostnames, with a policy that allows only the owner's email. The Worker checks
  Access's signed token again itself (signature, issuer, audience, expiry and email), so it needs
  `ACCESS_TEAM_DOMAIN` (e.g. `myteam.cloudflareaccess.com`), `ACCESS_AUD` (the application's audience
  tag) and `OWNER_EMAIL`. If any of the three is missing the admin stays off.

Every change must also carry an allowed `Origin`, `Content-Type: application/json` and `X-Admin: 1`,
and is rate-limited. See `worker/lib/auth.ts` and `worker/routes/admin/index.ts`.

## Build and deploy
`npm run build` writes the static site to `out/`.

Pushing to `main` runs `.github/workflows/deploy.yml`: lint, build, typecheck and tests, then the database
migrations and the deploy. Pull requests run the checks only.

### First-time setup
1. Add `vishuu.com` to Cloudflare and point the domain's nameservers (at GoDaddy) to the two Cloudflare gives.
2. Create the database and put the printed id in `wrangler.jsonc`:
   ```bash
   npx wrangler login
   npx wrangler d1 create portfolio
   npx wrangler secret put HASH_SECRET   # any long random string
   ```
3. Create a Cloudflare API token from the "Edit Cloudflare Workers" template, with D1 edit permission added.
4. In GitHub (Settings, Secrets and variables, Actions) add the secrets `CLOUDFLARE_API_TOKEN` and
   `CLOUDFLARE_ACCOUNT_ID`, and the variable `DEPLOY_ENABLED` set to `true`.

## Credits
The cursor-chasing cat is [oneko.js](https://github.com/adryd325/oneko.js) by adryd (MIT, see `public/oneko/LICENSE`).
