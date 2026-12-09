// All days are UTC calendar days written as "YYYY-MM-DD", so they sort as plain strings.

export const dayKey = (date: Date): string => date.toISOString().slice(0, 10);

/** The last `count` days ending today, oldest first. */
export function lastDays(count: number, today = new Date()): string[] {
  return Array.from({ length: count }, (_, index) => {
    const offset = count - 1 - index;
    return dayKey(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - offset)));
  });
}
