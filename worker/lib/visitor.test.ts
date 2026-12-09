import { describe, expect, it } from "vitest";
import { isBot, visitorHash } from "./visitor";

const BROWSER = "Mozilla/5.0 (Windows NT 10.0) Chrome/120";

describe("visitorHash", () => {
  it("gives the same visitor the same value within a day", async () => {
    const first = await visitorHash("secret", "2026-12-09", "1.2.3.4", BROWSER);
    const second = await visitorHash("secret", "2026-12-09", "1.2.3.4", BROWSER);
    expect(first).toBe(second);
  });

  it("gives the same visitor a different value on another day", async () => {
    const today = await visitorHash("secret", "2026-12-09", "1.2.3.4", BROWSER);
    const tomorrow = await visitorHash("secret", "2026-12-10", "1.2.3.4", BROWSER);
    expect(today).not.toBe(tomorrow);
  });

  it("tells different visitors apart", async () => {
    const one = await visitorHash("secret", "2026-12-09", "1.2.3.4", BROWSER);
    const otherIp = await visitorHash("secret", "2026-12-09", "5.6.7.8", BROWSER);
    const otherBrowser = await visitorHash("secret", "2026-12-09", "1.2.3.4", "Firefox/130");
    expect(new Set([one, otherIp, otherBrowser]).size).toBe(3);
  });

  it("depends on the secret, so the hash can't be recomputed without it", async () => {
    const a = await visitorHash("secret-a", "2026-12-09", "1.2.3.4", BROWSER);
    const b = await visitorHash("secret-b", "2026-12-09", "1.2.3.4", BROWSER);
    expect(a).not.toBe(b);
  });

  it("is 32 hex characters and never contains the IP address", async () => {
    const hash = await visitorHash("secret", "2026-12-09", "1.2.3.4", BROWSER);
    expect(hash).toMatch(/^[0-9a-f]{32}$/);
    expect(hash).not.toContain("1.2.3.4");
  });
});

describe("isBot", () => {
  it.each(["Googlebot/2.1", "curl/8.4.0", "Mozilla/5.0 HeadlessChrome/120", "facebookexternalhit/1.1", "Slackbot-LinkExpanding", ""])(
    "treats %j as a bot",
    (userAgent) => expect(isBot(userAgent)).toBe(true),
  );

  it.each([BROWSER, "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604.1", "Mozilla/5.0 Firefox/130.0"])(
    "treats %j as a visitor",
    (userAgent) => expect(isBot(userAgent)).toBe(false),
  );
});
