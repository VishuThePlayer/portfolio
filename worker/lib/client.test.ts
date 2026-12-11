import { describe, expect, it } from "vitest";
import { describeClient, describePlace, referrerHost, sourceOf } from "./client";

describe("describeClient", () => {
  it.each([
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", "Desktop", "Chrome", "Windows"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0", "Desktop", "Edge", "Windows"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15", "Desktop", "Safari", "macOS"],
    ["Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0", "Desktop", "Firefox", "Linux"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1", "Phone", "Safari", "iOS"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.0.0 Mobile/15E148 Safari/604.1", "Phone", "Chrome", "iOS"],
    ["Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36", "Phone", "Samsung Internet", "Android"],
    ["Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", "Tablet", "Chrome", "Android"],
    ["Mozilla/5.0 (iPad; CPU OS 17_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.7 Mobile/15E148 Safari/604.1", "Tablet", "Safari", "iOS"],
    ["Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", "Desktop", "Chrome", "ChromeOS"],
    ["SomethingNew/1.0", "Desktop", "Other", "Other"],
  ])("%s", (userAgent, device, browser, os) => {
    expect(describeClient(userAgent)).toEqual({ device, browser, os });
  });
});

describe("referrerHost", () => {
  const own = ["vishuu.com", "localhost:3000"];

  it("tidies a host name", () => {
    expect(referrerHost("WWW.Google.com", own)).toBe("google.com");
    expect(referrerHost("news.ycombinator.com", own)).toBe("news.ycombinator.com");
  });

  it("is null for nothing, for the site itself and for anything that isn't a host name", () => {
    for (const value of [undefined, "", "vishuu.com", "www.vishuu.com", "localhost", "https://google.com/search?q=x", "buy pills", "<script>", "a".repeat(90) + ".com"]) {
      expect(referrerHost(value, own)).toBeNull();
    }
  });
});

describe("sourceOf", () => {
  it.each([
    [null, "Direct"],
    ["google.com", "Google"],
    ["google.co.in", "Google"],
    ["gemini.google.com", "AI assistants"],
    ["chatgpt.com", "AI assistants"],
    ["github.com", "GitHub"],
    ["lnkd.in", "LinkedIn"],
    ["com.linkedin.android", "LinkedIn"],
    ["t.co", "X"],
    ["old.reddit.com", "Reddit"],
    ["news.ycombinator.com", "Hacker News"],
    ["notgoogle.com", "Other sites"],
    ["spam.example", "Other sites"],
  ])("%s is %s", (host, source) => {
    expect(sourceOf(host)).toBe(source);
  });
});

describe("describePlace", () => {
  it("reads the country and city Cloudflare reports", () => {
    expect(describePlace({ country: "IN", region: "Maharashtra", city: "Pune" })).toEqual({ country: "IN", city: "IN|Maharashtra|Pune" });
  });

  it("falls back to the country header, without a city", () => {
    expect(describePlace(undefined, "DE")).toEqual({ country: "DE", city: null });
  });

  it("has no country for Tor, for unknown and for nonsense", () => {
    for (const country of ["T1", "XX", "", "india", 42]) {
      expect(describePlace({ country, city: "Somewhere" })).toEqual({ country: "ZZ", city: null });
    }
  });

  it("keeps the separator out of place names", () => {
    expect(describePlace({ country: "US", region: "New|York", city: "New York" }).city).toBe("US|New York|New York");
  });
});
