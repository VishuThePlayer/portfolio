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

### The API (visit counts and the admin)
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

Add `"referrer":"github.com"` to the pulse body to see a source counted. Locally the country is whatever the
simulator reports for your own connection.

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

### What is stored
Daily totals, and nothing else that outlives two days. There is no row per visitor or per visit, so no
single visit can be looked up.

- Views and visitors per day, and views per page per day.
- Visitors per day by **country**, **device** (desktop, phone or tablet), **browser**, **operating system**
  and **source** (Direct, Google, GitHub, ... or "Other sites"). A visitor adds to these once a day, on their
  first page. These are public on `/insights`.
- For the owner only, in the admin: visitors per day by the **host name of the linking site** (never the full
  address) and by **city**. A city is shown only once `MIN_CITY_VISITORS` (3) visitors in the chosen range
  share it. Each day keeps at most 100 different host names and 300 cities and counts the rest as "(others)".

Where each comes from: country and city are Cloudflare's own lookup of the connection (`request.cf`); the
IP address is used only inside the two-day hash above. Device, browser and operating system are read from the
`User-Agent` header and reduced to one word each; the header is not kept. The linking site is the host name
of `document.referrer`, which the page sends with a visitor's first view. See `worker/lib/client.ts` and
`worker/migrations/0006_visit_breakdowns.sql`.

### The globe on `/insights`
The countries are drawn as a globe of dots with WebGL, with no 3D library (`src/lib/globe/`). It and its map
data are a separate download that only `/insights` fetches, when the section scrolls near. Visitors who ask
for reduced motion, and browsers without WebGL, get the ranked list on its own; the list is always there and is
what screen readers read. The globe stops drawing while it is off screen or the tab is hidden.

The map data (`src/lib/globe/land-dots.json`) is made from Natural Earth by `scripts/build-globe-data.mjs`;
the comment at the top of that script says how to regenerate it.

## System diagrams on project pages
A project page can carry one animated system-design diagram; Asterick's does. It is drawn as SVG by a small
renderer of the site's own (`src/lib/diagram/`), with no library.

- **A scene is data.** `src/lib/diagram/asterick.ts` lists the boxes (placed by hand, once for wide screens
  and once for phones), the lines between them, and the flows a visitor can follow, each step with a sentence.
  `layout.ts` turns that into paths, arrowheads and checkpoints. `npm test` checks that no boxes overlap,
  every step of a flow has a line to travel, and the sentences fit a phone.
- **The drawing is built into the page**, so it is complete without JavaScript, and CSS picks the wide or the
  narrow one. The flows are written out as text under it, which is what screen readers get.
- **The player is a separate download** (`player.ts` and `src/components/system-diagram-controls.tsx`) that
  only a page with a diagram fetches, when the diagram scrolls near. It lights the boxes and moves one dot
  along the lines, and stops while the diagram is off screen or the tab is hidden. Visitors who ask for
  reduced motion get a still diagram they can step through.
- **Placing one:** a line reading `<!-- diagram: asterick -->` in the project's Markdown. To add another,
  write its scene and name it in `src/lib/diagram/index.ts`.

## GitHub and coding stats
The "On GitHub" section draws the contribution calendar. The numbers are read from GitHub while the site
is being built and are part of the page, so a visitor's browser asks nobody for them. The deploy workflow
reads them with the token GitHub gives every workflow run (nothing to set up), and runs once a day as well
as on every push, so the calendar is at most a day old. If GitHub doesn't answer, the build goes on without
the calendar and the run shows a warning.

To see the calendar locally, put any GitHub token in the environment before `npm run dev` or
`npm run build`, for example `GITHUB_CALENDAR_TOKEN=$(gh auth token)`. Without one the section shows only
the link to the profile.

Two optional settings make the site's own API fetch numbers too, every six hours, into the `cache` table;
they arrive with the page's other live numbers.

- **GitHub**: create a token with no scopes or permissions at all (it only reads your own public
  contribution calendar) and store it with `npx wrangler secret put GITHUB_STATS_TOKEN`. Its copy is newer
  than the built one, and replaces it on the page when the token's account is the `handle` in
  `content/seed/site.json`.
- **Codeforces**: add `"CODEFORCES_HANDLE": "<your handle>"` to `vars` in `wrangler.jsonc`. Rating tiles
  appear under the calendar once the account has a rating.

If a refresh fails, the last copy is served for up to two days; after that the page shows the calendar it
was built with (and hides the Codeforces tiles). See `shared/github-calendar.ts`, `src/lib/contributions.ts`
and `worker/lib/github-stats.ts`. To fetch locally, put the settings in `.dev.vars` and run
`curl http://localhost:8795/cdn-cgi/handler/scheduled`.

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
The site has an admin for editing its content. It is off by default, and stays off until its
secrets are set: without them every address it could have answers 404 exactly like a page that
doesn't exist. Nothing on the site links to it or names it.

- **Where it is.** At `/api/<ADMIN_SLUG>/`, where `ADMIN_SLUG` is a secret. Its pages and scripts are not
  files on the site: the Worker writes the sign-in form itself, and hands the admin's script (kept in
  `out/_admin`, which is never served directly) only to a signed-in browser.
- **Signing in.** `ADMIN_AUTH=password`: a username and password. The password is stored only as a salted
  hash keyed with a second secret (the pepper). A sign-in gives a session cookie that scripts can't read
  (`HttpOnly`, `Secure`, `SameSite=Strict`), lasts four hours, and ends on the server when you sign out.
- **Guessing.** Five failures from one address in 15 minutes lock that address out; ten failures from
  anywhere in an hour, or thirty in a day, lock sign-in for everyone until the window passes. While
  locked, nothing is checked, so even the right password is refused. A wrong username and a wrong
  password get the same answer after the same work.
- **Your own browser.** A browser that has signed in is remembered for 90 days with a second cookie.
  The cookie lets nobody in. It only means that browser's attempts are counted on their own (five
  failures in 15 minutes, thirty in a day), so someone failing on purpose can lock out strangers but
  not you. A browser that has never signed in gets no such cookie and no extra guesses.
- **One-time codes (optional).** With `ADMIN_TOTP_SECRET` set, signing in also needs the six-digit code
  from an authenticator app, and each code works once.
- **Changes.** Every change must come from the admin page itself (same `Origin`, JSON, an `X-Admin`
  header) and is rate-limited.

The code is in `worker/lib/auth.ts`, `login.ts`, `session.ts` and `device.ts`, and `worker/routes/admin/`.

### Turning it on (once, by the owner)
```bash
npm run admin:credentials -- --set          # add --totp for one-time codes
```
It asks for a username and a password, makes up the address and the other secrets, stores them with
`wrangler secret put`, and prints your admin address. Without `--set` it only prints the values, for
you to store yourself. To change the password later: `npm run admin:credentials -- --set --keep-address`
(this also signs every browser out and forgets the remembered ones).

To turn the admin off again, delete any one of the secrets, e.g. `npx wrangler secret delete ADMIN_AUTH`.

If sign-in is locked on a browser that isn't remembered (a new one, or after clearing cookies) and you
can't wait, clear the count:
`npx wrangler d1 execute portfolio --remote --command "DELETE FROM login_attempts"`.
To sign every browser out: `... --command "DELETE FROM admin_sessions"`.
To forget every remembered browser: `... --command "DELETE FROM admin_devices"`.

### Publishing
Content stays in git. The admin keeps unpublished edits as drafts in D1, and **Publish** turns every
draft that isn't held back into one commit on `main` (through GitHub's API), which the deploy workflow
builds like any other push. If a file changed on GitHub after it was edited in the admin, or `main` moves
while publishing, nothing is committed and the admin says so. To undo a publish, revert its commit.

Publishing needs one more secret, a fine-grained GitHub token limited to this repository with
**Contents: read and write** and nothing else (`npx wrangler secret put GITHUB_TOKEN`). Without it the
Publish screen only shows what would be committed. The repository and branch are `GITHUB_REPO` and
`GITHUB_BRANCH` in `wrangler.jsonc`.

The site itself changes when the deploy finishes, a few minutes after a publish; the Publish screen
follows it. The admin doesn't wait: it goes on from what was just published, so you can keep editing
(and publish again) straight away. It reads the published content from a snapshot made at build time,
and the Worker keeps the files of a publish in the `published_files` table until a build contains them
(`worker/lib/baseline.ts`).

`ADMIN_AUTH=access` is an alternative to the password: Cloudflare Access guards `/api/<ADMIN_SLUG>*`
and the Worker verifies Access's signed token itself. It needs `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` and
`OWNER_EMAIL`.

### Locally
`.dev.vars.example` sets `ADMIN_AUTH=dev`: no login, and only honoured when the request's hostname is
`localhost` or `127.0.0.1` (`npm run api` keeps the real local hostname for this reason). To try the
real login locally, run `npm run admin:credentials -- --local`, which writes test secrets to `.dev.vars`.

The admin is not part of `npm run dev`. Build it and open it through the API:

```bash
npm run build        # the site, then the admin into out/_admin
npm run api          # then open http://localhost:8795/api/<ADMIN_SLUG>/
npm run admin:build  # after changing files in admin/, rebuilds only the admin
```

To check a round trip without GitHub, `npm run admin:apply-drafts` (with the API running) writes the
local drafts into `content/seed` and `public/media` as a publish would; then `npm run build`.

The admin's code is in `admin/`. It is bundled on its own by `scripts/build-admin.mjs`, apart from
the site, so that no public file contains or links to it.

## Build and deploy
`npm run build` writes the static site to `out/`.

### Which scripts may run
Each built page carries a Content-Security-Policy that lists the hashes of the inline scripts it was built
with (the theme, the intro, React's page data). A browser runs those and script files from the site itself,
and refuses anything else, such as a script injected into the page. `scripts/build-csp.mjs` writes the list
into a `<meta>` tag after `next build`; the other security headers are in `public/_headers`. Hashes of
inline scripts and scripts from other sites are not added by hand: a new inline script is picked up by the
next build, and a script from another origin needs that origin added to the policy in the script.

One thing to know: Cloudflare features that add a script to pages on the way out (Rocket Loader, Web
Analytics' automatic snippet, bot "JavaScript detections") would be refused by this policy. None is on
today. `npm run dev` has no policy.

Pushing to `main` runs `.github/workflows/deploy.yml`: lint, build, typecheck and tests, then the database
migrations and the deploy. The same run happens once a day by itself, to refresh the GitHub calendar.
Pull requests run the checks only.

### Database migrations
The deploy applies new files in `worker/migrations/` first and replaces the Worker second. A migration
therefore runs while the previous Worker is still serving, and it stays applied if the deploy after it
fails. Nothing rolls it back automatically. Two rules keep that safe:

- **A migration only adds**: new tables, new indexes, new columns that may be empty. The previous Worker
  never notices those.
- **Removing takes two deploys.** First ship code that no longer uses the table or column. Then, in a
  later push, add the migration that drops it, with a line starting `-- Safe to remove:` saying so.
  `npm test` fails a migration that drops, renames or rewrites without that line.

If a migration does go wrong, D1 can go back in time (7 days on the free plan, 30 on the paid one). Each deploy's summary on
GitHub prints the command with the time just before it ran:
`npx wrangler d1 time-travel restore portfolio --timestamp=<time>`. Everything written after that time is
lost, including visit counts and drafts, so fix forward with a new migration when you can.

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
The globe's map data is derived from [Natural Earth](https://www.naturalearthdata.com/) (public domain).

The cursor-chasing cat is [oneko.js](https://github.com/adryd325/oneko.js) by adryd (MIT, see `public/oneko/LICENSE`).
