import { UNKNOWN_COUNTRY } from "../../shared/pulse";

// Country names come from the browser's own list, so none are shipped with the site.
const names = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["en"], { type: "region" }) : null;

/** "IN" becomes "India". A code the browser doesn't know is shown as it is. */
export function countryName(code: string): string {
  if (code === UNKNOWN_COUNTRY) return "Unknown";
  try {
    return names?.of(code) ?? code;
  } catch {
    return code;
  }
}

/** "IN|Maharashtra|Pune" becomes "Pune, Maharashtra, India". */
export function cityName(value: string): string {
  const [country, region, city] = value.split("|");
  if (!city) return value;
  return [city, region, countryName(country)].filter((part, index, parts) => part && part !== parts[index - 1]).join(", ");
}

export const visitorCount = (count: number): string => `${count.toLocaleString("en-GB")} ${count === 1 ? "visitor" : "visitors"}`;
