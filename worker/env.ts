// What Cloudflare gives the Worker: bindings from wrangler.jsonc, plus variables and secrets.
export type Env = {
  DB: D1Database;
  /** The built site in out/. */
  ASSETS: Fetcher;
  /** Caps how often one address can report a visit. */
  PULSE_LIMIT: RateLimit;
  /** Caps how often the admin can save or publish. */
  ADMIN_LIMIT: RateLimit;
  /** Secret that keys the visitor hash. Set with `wrangler secret put`; locally it lives in .dev.vars. */
  HASH_SECRET: string;
  /** Comma-separated sites allowed to call the API, e.g. "https://vishuu.com,https://www.vishuu.com". */
  ALLOWED_ORIGINS: string;

  /** How the admin signs in: "access" (Cloudflare Access) or "dev" (localhost only). Unset: there is no admin API. */
  ADMIN_AUTH?: string;
  /** The Zero Trust team's address, e.g. "myteam.cloudflareaccess.com". */
  ACCESS_TEAM_DOMAIN?: string;
  /** The Access application's audience tag. */
  ACCESS_AUD?: string;
  /** The only email address allowed into the admin. */
  OWNER_EMAIL?: string;
};
