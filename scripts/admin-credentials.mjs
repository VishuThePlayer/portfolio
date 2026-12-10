// Creates the admin's login secrets. Asks for a username and password, makes up the rest (the
// secret address, the pepper, the cookie-signing key and, if wanted, a one-time code secret), and
// then does one of three things with them:
//
//   node scripts/admin-credentials.mjs            prints them, to copy into `wrangler secret put`
//   node scripts/admin-credentials.mjs --set      stores them on Cloudflare with `wrangler secret put`
//   node scripts/admin-credentials.mjs --local    writes them to .dev.vars, to try the login locally
//
// Options: --totp also turns on one-time codes; --keep-address leaves ADMIN_SLUG as it is (for
// changing only the password); --iterations N sets the hash's work (default in shared/password.ts).
//
// The password itself is never printed or stored anywhere, only its hash.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { DEFAULT_ITERATIONS, hashPassword, randomToken } from "../shared/password.ts";
import { randomTotpSecret, totpUri } from "../shared/totp.ts";

const flags = new Set(process.argv.slice(2).filter((argument) => argument.startsWith("--")));
const iterationsAt = process.argv.indexOf("--iterations");
const iterations = iterationsAt === -1 ? DEFAULT_ITERATIONS : Number(process.argv[iterationsAt + 1]);
if (!Number.isInteger(iterations) || iterations < 1000 || iterations > 100_000) {
  fail("--iterations must be a whole number from 1000 to 100000 (the most Cloudflare Workers allow).");
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

// Typed characters are hidden while `hidden` is on. When input is piped in, lines are read as they come.
let hidden = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});
const terminal = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
const lines = terminal[Symbol.asyncIterator]();

async function ask(question, { secret = false } = {}) {
  process.stdout.write(question);
  hidden = secret;
  const { value, done } = await lines.next();
  hidden = false;
  if (secret && process.stdin.isTTY) process.stdout.write("\n");
  if (done) fail("\nNo answer given.");
  return value;
}

// 24 lowercase letters and digits: 120 random bits, far too many to find by trying addresses.
function randomSlug() {
  const alphabet = "abcdefghijklmnopqrstuvwxyz234567";
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), (byte) => alphabet[byte % 32]).join("");
}

const username = (await ask("Username: ")).trim();
if (!username) fail("The username can't be empty.");

const password = await ask("Password (hidden): ", { secret: true });
if (password.length < 8) fail("Use at least 8 characters. Longer is better, though the attempt limits do most of the protecting.");
if ((await ask("Password again: ", { secret: true })) !== password) fail("The two passwords differ.");
terminal.close();

const pepper = randomToken(32);
const secrets = {
  ADMIN_AUTH: "password",
  ...(flags.has("--keep-address") ? {} : { ADMIN_SLUG: randomSlug() }),
  ADMIN_USERNAME: username,
  ADMIN_PASSWORD_HASH: await hashPassword(password, pepper, iterations),
  ADMIN_PEPPER: pepper,
  SESSION_SECRET: randomToken(32),
  ...(flags.has("--totp") ? { ADMIN_TOTP_SECRET: randomTotpSecret() } : {}),
};

if (flags.has("--local")) {
  // Replace these keys in .dev.vars and keep every other line.
  const file = ".dev.vars";
  const kept = existsSync(file)
    ? readFileSync(file, "utf8")
        .split(/\r?\n/)
        .filter((line) => !Object.keys(secrets).some((name) => line.startsWith(`${name}=`)) && !line.startsWith("ADMIN_TOTP_SECRET="))
    : [];
  while (kept.length && kept.at(-1) === "") kept.pop();
  const added = Object.entries(secrets).map(([name, value]) => `${name}=${value}`);
  writeFileSync(file, `${[...kept, ...added].join("\n")}\n`);
  console.log(`\nWrote ${Object.keys(secrets).join(", ")} to ${file} (git-ignored).`);
} else if (flags.has("--set")) {
  for (const [name, value] of Object.entries(secrets)) {
    // The value goes in through stdin, so it never appears in a command line or the shell history.
    const result = spawnSync("npx", ["wrangler", "secret", "put", name], { input: value, stdio: ["pipe", "inherit", "inherit"], shell: true });
    if (result.status !== 0) fail(`Setting ${name} failed. Nothing after it was set.`);
  }
  console.log("\nAll secrets are set. They take effect at once; no deploy is needed.");
} else {
  console.log("\nRun `npx wrangler secret put NAME` for each of these and paste its value when asked:\n");
  for (const [name, value] of Object.entries(secrets)) console.log(`${name}\n  ${value}\n`);
}

if (secrets.ADMIN_SLUG) {
  console.log(`\nYour admin address: https://<your site>/api/${secrets.ADMIN_SLUG}/`);
  console.log("Bookmark it and keep it to yourself. It is not written anywhere on the site or in the repository.");
}
if (secrets.ADMIN_TOTP_SECRET) {
  console.log("\nOne-time codes: add this to your authenticator app (enter the key by hand, or open the link on your phone):");
  console.log(`  key   ${secrets.ADMIN_TOTP_SECRET}`);
  console.log(`  link  ${totpUri(secrets.ADMIN_TOTP_SECRET, username, "Portfolio admin")}`);
}
if (!flags.has("--local")) console.log("\nClear your terminal's scrollback when you're done.");
