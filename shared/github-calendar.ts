import type { ContributionDay } from "./pulse";

// Reads a GitHub contribution calendar: the last year, oldest day first. Used by the site's build
// (with the workflow's own token) and by the Worker's cron (with GITHUB_STATS_TOKEN, when set).
// Any token will do, since the calendar is public; GitHub's GraphQL API just doesn't answer without one.

const TIMEOUT_MS = 10_000;
const CALENDAR = "contributionsCollection { contributionCalendar { weeks { contributionDays { date contributionCount contributionLevel } } } }";

const levels: Record<string, ContributionDay["level"]> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

type Account = {
  login: string;
  contributionsCollection: {
    contributionCalendar: { weeks: { contributionDays: { date: string; contributionCount: number; contributionLevel: string }[] }[] };
  };
};

/** The calendar of `login`, or without one, of whoever owns the token. Throws when GitHub doesn't give it. */
export async function fetchContributions(token: string, login?: string): Promise<{ login: string; days: ContributionDay[] }> {
  const query = login ? `query($login: String!) { user(login: $login) { login ${CALENDAR} } }` : `query { viewer { login ${CALENDAR} } }`;
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "portfolio" },
    body: JSON.stringify({ query, variables: login ? { login } : undefined }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const answer = (await response.json().catch(() => null)) as { data?: { user?: Account | null; viewer?: Account } } | null;
  const account = answer?.data?.user ?? answer?.data?.viewer;
  if (!response.ok || !account) throw new Error(`GitHub answered ${response.status} without a contribution calendar`);

  const days = account.contributionsCollection.contributionCalendar.weeks.flatMap((week) =>
    week.contributionDays.map((day) => ({ date: day.date, count: day.contributionCount, level: levels[day.contributionLevel] ?? 0 })),
  );
  return { login: account.login, days };
}
