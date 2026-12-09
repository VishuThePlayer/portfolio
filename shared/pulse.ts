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

export type PulseResponse = { insights: Insights };

/** A page and how many times it was viewed in the chosen range. */
export type TopPage = { path: string; views: number };

export type InsightsResponse = { insights: Insights; topPages: TopPage[] };
