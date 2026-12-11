import { fetchContributions } from "../../shared/github-calendar";
import type { CodeforcesStats, CodingStats, GithubStats } from "../../shared/pulse";
import type { Env } from "../env";

// The GitHub contribution calendar and the Codeforces rating, fetched by the cron trigger and kept
// in the cache table. Both are optional: with no token or handle set, nothing is fetched, and the
// site shows the calendar it was built with and no Codeforces tiles.

const GITHUB_KEY = "github";
const CODEFORCES_KEY = "codeforces";
// A copy older than this is not served; the site then goes on as if there were none.
const MAX_AGE_MS = 2 * 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 10_000;

type CodeforcesAnswer = { status: string; result?: { handle: string; rating?: number; maxRating?: number; rank?: string }[] };

async function fetchCodeforces(handle: string): Promise<Omit<CodeforcesStats, "updatedAt">> {
  const response = await fetch(`https://codeforces.com/api/user.info?handles=${encodeURIComponent(handle)}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  const answer = (await response.json().catch(() => null)) as CodeforcesAnswer | null;
  const user = answer?.result?.[0];
  if (!response.ok || answer?.status !== "OK" || !user) throw new Error(`Codeforces answered ${response.status}`);

  // Someone who hasn't taken part in a rated contest has no rating or rank.
  return { handle: user.handle, rating: user.rating ?? null, maxRating: user.maxRating ?? null, rank: user.rank ?? null };
}

async function store(db: D1Database, key: string, value: object, now: Date): Promise<void> {
  await db
    .prepare("INSERT INTO cache (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at")
    .bind(key, JSON.stringify(value), now.toISOString())
    .run();
}

/** Run by the cron trigger. A service that fails keeps its previous copy, and never stops the other. */
export async function refreshCodingStats(env: Env, now = new Date()): Promise<void> {
  const refresh = async (key: string, load: () => Promise<object>) => {
    try {
      await store(env.DB, key, await load(), now);
    } catch (error) {
      console.error(`Refreshing ${key} stats failed`, error);
    }
  };

  await Promise.all([
    // No login is given: the calendar is the token owner's, so the username is never configured twice.
    env.GITHUB_STATS_TOKEN ? refresh(GITHUB_KEY, () => fetchContributions(env.GITHUB_STATS_TOKEN!)) : null,
    env.CODEFORCES_HANDLE ? refresh(CODEFORCES_KEY, () => fetchCodeforces(env.CODEFORCES_HANDLE!)) : null,
  ]);
}

/** What the cache holds that is still fresh and still asked for by the settings. */
export async function readCodingStats(env: Env, now = new Date()): Promise<CodingStats> {
  const { results } = await env.DB.prepare("SELECT key, value, updated_at FROM cache WHERE key IN (?, ?)")
    .bind(GITHUB_KEY, CODEFORCES_KEY)
    .all<{ key: string; value: string; updated_at: string }>();

  const fresh = <T>(key: string): T | null => {
    const row = results.find((each) => each.key === key);
    if (!row || now.getTime() - new Date(row.updated_at).getTime() > MAX_AGE_MS) return null;
    return { ...(JSON.parse(row.value) as object), updatedAt: row.updated_at } as T;
  };

  const codeforces = env.CODEFORCES_HANDLE ? fresh<CodeforcesStats>(CODEFORCES_KEY) : null;
  return {
    github: env.GITHUB_STATS_TOKEN ? fresh<GithubStats>(GITHUB_KEY) : null,
    // After the handle is changed, the old handle's numbers are not shown while waiting for the next refresh.
    codeforces: codeforces?.handle.toLowerCase() === env.CODEFORCES_HANDLE?.toLowerCase() ? codeforces : null,
  };
}
