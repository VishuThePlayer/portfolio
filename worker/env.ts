// What Cloudflare gives the Worker: bindings from wrangler.jsonc, plus variables and secrets.
export type Env = {
  DB: D1Database;
  /** Secret that keys the visitor hash. Set with `wrangler secret put`; locally it lives in .dev.vars. */
  HASH_SECRET: string;
  /** Comma-separated sites allowed to call the API, e.g. "https://vishuu.com,https://www.vishuu.com". */
  ALLOWED_ORIGINS: string;
};
