// What Cloudflare gives the Worker: bindings from wrangler.jsonc, plus variables and secrets.
export type Env = {
  DB: D1Database;
  /** The built site in out/. */
  ASSETS: Fetcher;
  /** Caps how often one address can report a visit. */
  PULSE_LIMIT: RateLimit;
  /** Secret that keys the visitor hash. Set with `wrangler secret put`; locally it lives in .dev.vars. */
  HASH_SECRET: string;
  /** Comma-separated sites allowed to call the API, e.g. "https://vishuu.com,https://www.vishuu.com". */
  ALLOWED_ORIGINS: string;
};
