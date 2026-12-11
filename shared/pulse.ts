// What the API sends the site. Imported by both the Worker and the site, so they can't drift apart.

export const INSIGHT_DAYS = 7;
/** The time ranges the Insights page offers, in days. */
export const INSIGHT_RANGES = [7, 30, 90] as const;

export type InsightDay = { date: string; views: number; visitors: number };

export type Insights = {
  /** The last INSIGHT_DAYS days, oldest first, with zeros for days nobody visited. */
  days: InsightDay[];
  /** Totals for the INSIGHT_DAYS days before those, to show a change. */
  previous: { views: number; visitors: number };
  /** The first day any visit was recorded, or null before the first one. */
  since: string | null;
};

/** One day of the GitHub contribution calendar. `level` is GitHub's own shade, 0 (none) to 4. */
export type ContributionDay = { date: string; count: number; level: 0 | 1 | 2 | 3 | 4 };

/** The last year of contributions, oldest day first, for the account in `login`. */
export type GithubStats = { login: string; days: ContributionDay[]; updatedAt: string };

/** Null fields mean the account has not taken part in a rated contest. */
export type CodeforcesStats = { handle: string; rating: number | null; maxRating: number | null; rank: string | null; updatedAt: string };

/** Each is null when it isn't set up, or its last successful refresh is too old to show. */
export type CodingStats = { github: GithubStats | null; codeforces: CodeforcesStats | null };

export type PulseResponse = { insights: Insights } & CodingStats;

/** A page and how many times it was viewed in the chosen range. */
export type TopPage = { path: string; views: number };

/** One answer in a breakdown ("IN", "Firefox", "Google") and how many visitors gave it in the chosen range. */
export type Count = { name: string; visitors: number };

/**
 * Who visited, counted once per visitor per day, most first. `countries` are two-letter codes
 * (UNKNOWN_COUNTRY when the country couldn't be told); the rest are short names made by the Worker.
 */
export type Breakdowns = { countries: Count[]; sources: Count[]; devices: Count[]; browsers: Count[]; systems: Count[] };

/** Stands in for a country that couldn't be told. */
export const UNKNOWN_COUNTRY = "ZZ";

export type InsightsResponse = { insights: Insights; topPages: TopPage[]; breakdowns: Breakdowns };
