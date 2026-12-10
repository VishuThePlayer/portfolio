// What Cloudflare gives the Worker: bindings from wrangler.jsonc, plus variables and secrets.
export type Env = {
  DB: D1Database;
  /** The built site in out/. */
  ASSETS: Fetcher;
  /** Caps how often one address can report a visit. */
  PULSE_LIMIT: RateLimit;
  /** Caps how often the admin can save or publish. */
  ADMIN_LIMIT: RateLimit;
  /** Caps how often one address can send a message through the contact form. */
  CONTACT_LIMIT: RateLimit;
  /** Secret that keys the visitor hash. Set with `wrangler secret put`; locally it lives in .dev.vars. */
  HASH_SECRET: string;
  /** Comma-separated sites allowed to call the API, e.g. "https://vishuu.com,https://www.vishuu.com". */
  ALLOWED_ORIGINS: string;

  // The contact form. All optional: without them messages are stored for the admin's inbox, with no challenge and no email.

  /** Cloudflare Turnstile. The challenge is shown and checked only when both keys are set. */
  TURNSTILE_SITE_KEY?: string;
  /** Secret. */
  TURNSTILE_SECRET_KEY?: string;
  /** Secret. A Resend API key. Messages are also emailed when this, CONTACT_FROM and CONTACT_TO are all set. */
  RESEND_API_KEY?: string;
  /** The sender, on a domain verified with Resend, e.g. "Portfolio <contact@vishuu.com>". */
  CONTACT_FROM?: string;
  /** Where messages are emailed to. */
  CONTACT_TO?: string;

  // Coding stats. Both optional: unset, the site reads the GitHub calendar from a public proxy and shows no Codeforces tiles.

  /** Secret. A GitHub token with no scopes or permissions; it only reads its owner's public contribution calendar. */
  GITHUB_STATS_TOKEN?: string;
  /** A Codeforces handle. Its rating is read from Codeforces' public API. */
  CODEFORCES_HANDLE?: string;

  // The admin. All optional: until they are set there is no admin, only 404s. See "The admin page" in the README.

  /** How the owner signs in: "password", "access" (Cloudflare Access) or "dev" (localhost only). */
  ADMIN_AUTH?: string;
  /** Secret. The admin is at /api/<ADMIN_SLUG>/. 16 to 64 lowercase letters, digits and dashes. */
  ADMIN_SLUG?: string;
  /** Secrets for "password", all written by scripts/admin-credentials.mjs. */
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD_HASH?: string;
  ADMIN_PEPPER?: string;
  /** Signs session cookies. Changing it signs everyone out. */
  SESSION_SECRET?: string;
  /** Optional: turns on one-time codes from an authenticator app as a second step. */
  ADMIN_TOTP_SECRET?: string;

  /** Secret. A fine-grained GitHub token for this repository only, with Contents read and write. Without it, publishing only does dry runs. */
  GITHUB_TOKEN?: string;
  /** The repository publishes are committed to, as "owner/name". */
  GITHUB_REPO?: string;
  /** The branch that deploys. Defaults to "main". */
  GITHUB_BRANCH?: string;
  /** The Zero Trust team's address, e.g. "myteam.cloudflareaccess.com". */
  ACCESS_TEAM_DOMAIN?: string;
  /** The Access application's audience tag. */
  ACCESS_AUD?: string;
  /** The only email address allowed into the admin. */
  OWNER_EMAIL?: string;
};
