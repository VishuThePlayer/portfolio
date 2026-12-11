import "server-only";

import { fetchContributions } from "../../shared/github-calendar";
import type { ContributionDay } from "../../shared/pulse";

/**
 * The GitHub contribution calendar as it is when the site is built, or null when the build has no
 * token to read it with or GitHub doesn't answer. The deploy workflow passes its own token as
 * GITHUB_CALENDAR_TOKEN and rebuilds daily, so the page is never more than a day behind.
 */
export async function getContributions(login: string): Promise<ContributionDay[] | null> {
  const token = process.env.GITHUB_CALENDAR_TOKEN;
  if (!token) return null;
  try {
    return (await fetchContributions(token, login)).days;
  } catch (error) {
    // Shown as a warning on the workflow run. A missing calendar is not worth failing a deploy over.
    console.warn(`${process.env.GITHUB_ACTIONS ? "::warning::" : ""}The site is being built without the GitHub calendar. ${(error as Error).message}`);
    return null;
  }
}
