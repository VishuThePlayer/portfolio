import { UNKNOWN_COUNTRY } from "../../shared/pulse";

// Turns what a request says about its sender into the coarse labels the breakdowns count:
// a kind of device, a browser family, an operating system, and where the visit came from.
// Version numbers, models and full addresses are never kept; only these few words are.

export type Client = { device: string; browser: string; os: string };

const UNKNOWN = "Other";

// Order matters: Edge, Opera and Samsung Internet all say "Chrome" too, and Chrome says "Safari".
const BROWSERS: [RegExp, string][] = [
  [/Edg(?:e|A|iOS)?\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\/|Chromium\//, "Chrome"],
  [/Safari\//, "Safari"],
];

const SYSTEMS: [RegExp, string][] = [
  [/Windows/, "Windows"],
  [/Android/, "Android"],
  [/iPhone|iPad|iPod/, "iOS"],
  [/Mac OS X|Macintosh/, "macOS"],
  [/CrOS/, "ChromeOS"],
  [/Linux|X11/, "Linux"],
];

const firstMatch = (table: [RegExp, string][], text: string): string => table.find(([pattern]) => pattern.test(text))?.[1] ?? UNKNOWN;

export function describeClient(userAgent: string): Client {
  // Android tablets leave out the word "Mobile" that Android phones send.
  const tablet = /iPad|Tablet/.test(userAgent) || (/Android/.test(userAgent) && !/Mobile/.test(userAgent));
  const phone = !tablet && /Mobi|iPhone|iPod|Android/.test(userAgent);
  return {
    device: tablet ? "Tablet" : phone ? "Phone" : "Desktop",
    browser: firstMatch(BROWSERS, userAgent),
    os: firstMatch(SYSTEMS, userAgent),
  };
}

export const DIRECT = "Direct";
export const OTHER_SITES = "Other sites";

// The public page shows only these names, never a host name a stranger could have made up.
const SOURCES: [RegExp, string][] = [
  // First, because gemini.google.com would otherwise count as Google.
  [/(^|\.)(chatgpt\.com|openai\.com|claude\.ai|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com)$/, "AI assistants"],
  [/(^|\.)google\.[a-z.]+$|^com\.google\.android\.(googlequicksearchbox|gm)$/, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
  [/(^|\.)(yahoo|yandex|baidu|ecosia|brave|startpage|kagi)\.[a-z.]+$|^search\.brave\.com$/, "Other search"],
  [/(^|\.)github\.(com|io)$/, "GitHub"],
  [/(^|\.)linkedin\.com$|^lnkd\.in$|^com\.linkedin\.android$/, "LinkedIn"],
  [/(^|\.)(twitter|x)\.com$|^t\.co$|^com\.twitter\.android$/, "X"],
  [/(^|\.)reddit\.com$|^com\.reddit\.frontpage$/, "Reddit"],
  [/^news\.ycombinator\.com$/, "Hacker News"],
  [/(^|\.)(facebook|instagram|threads)\.(com|net)$|^fb\.me$/, "Meta"],
  [/(^|\.)youtube\.com$|^youtu\.be$/, "YouTube"],
  [/(^|\.)(whatsapp\.com|wa\.me|t\.me|telegram\.org|discord\.com)$|^org\.telegram\.messenger$/, "Chat apps"],
];

const HOST = /^(?=.{1,80}$)[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;

/**
 * The host name of the page that linked here, tidied: lower case, no "www.". Null when there was
 * none, when it isn't a plausible host name, or when it is the site itself.
 */
export function referrerHost(reported: string | undefined, ownHosts: string[]): string | null {
  const host = (reported ?? "").trim().toLowerCase().replace(/^www\./, "");
  if (!HOST.test(host)) return null;
  return ownHosts.includes(host) ? null : host;
}

/** The public name for where a visit came from. */
export function sourceOf(host: string | null): string {
  if (!host) return DIRECT;
  return SOURCES.find(([pattern]) => pattern.test(host))?.[1] ?? OTHER_SITES;
}

type Geo = { country?: unknown; region?: unknown; city?: unknown };

/** `request.cf`, of which only those three fields are read. */
export const geoOf = (request: Request): Geo | undefined => (request as { cf?: Geo }).cf;

const cleanPlace = (value: unknown): string =>
  typeof value === "string" ? value.replace(/[|\u0000-\u001f]/g, " ").trim().slice(0, 60) : "";

/** Country and city from Cloudflare's own lookup of the connection (request.cf). The address itself is not kept. */
export function describePlace(geo: Geo | undefined, countryHeader?: string): { country: string; city: string | null } {
  const reported = typeof geo?.country === "string" ? geo.country : (countryHeader ?? "");
  // "XX" is Cloudflare's "unknown" and "T1" its code for Tor; neither is a country.
  const country = /^[A-Z]{2}$/.test(reported) && reported !== "XX" ? reported : UNKNOWN_COUNTRY;
  const city = cleanPlace(geo?.city);
  return { country, city: city && country !== UNKNOWN_COUNTRY ? `${country}|${cleanPlace(geo?.region)}|${city}` : null };
}
