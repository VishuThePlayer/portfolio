// What the API sends the site. Imported by both the Worker and the site, so they can't drift apart.

export const INSIGHT_DAYS = 7;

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
