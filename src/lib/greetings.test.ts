import { describe, expect, it } from "vitest";
import { GREETINGS, SHORT_GREETINGS } from "./greetings";

const RIGHT_TO_LEFT_SCRIPTS = ["Arab", "Hebr"];
const languageNames = new Intl.DisplayNames(["en"], { type: "language" });
// The script a language is normally written in: "Latn" for fr, "Arab" for ar, "Hans" for zh-Hans.
const scriptOf = (lang: string) => new Intl.Locale(lang).maximize().script;

describe("the greetings", () => {
  it("include Chinese and French among a spread of scripts", () => {
    const languages = GREETINGS.map((greeting) => greeting.language);
    expect(languages).toContain("Chinese");
    expect(languages).toContain("French");
    expect(new Set(GREETINGS.map((greeting) => scriptOf(greeting.lang))).size).toBeGreaterThanOrEqual(6);
  });

  it("each have their own valid language code", () => {
    const codes = GREETINGS.map((greeting) => greeting.lang);
    expect(new Set(codes).size).toBe(codes.length);
    codes.forEach((code) => expect(Intl.getCanonicalLocales(code)).toEqual([code]));
  });

  it("name the language their code stands for", () => {
    GREETINGS.forEach((greeting) => expect(languageNames.of(new Intl.Locale(greeting.lang).language)).toBe(greeting.language));
  });

  it("mark right-to-left scripts, and only those", () => {
    GREETINGS.forEach((greeting) =>
      expect(greeting.dir === "rtl", greeting.language).toBe(RIGHT_TO_LEFT_SCRIPTS.includes(scriptOf(greeting.lang)!)),
    );
  });

  it("set every script the site's Latin fonts can't draw in system fonts, ending in a generic family", () => {
    GREETINGS.forEach((greeting) => {
      expect(greeting.setting !== undefined, greeting.language).toBe(scriptOf(greeting.lang) !== "Latn");
      if (greeting.setting) expect(greeting.setting.fonts).toMatch(/, (sans-)?serif$/);
    });
  });

  it("keep every script's size within reach of the Latin greetings", () => {
    GREETINGS.forEach((greeting) => {
      const size = greeting.setting?.size ?? 1;
      expect(size).toBeGreaterThanOrEqual(0.6);
      expect(size).toBeLessThanOrEqual(1.2);
    });
  });

  it("have no stray whitespace and are stored in composed form", () => {
    GREETINGS.forEach((greeting) => {
      expect(greeting.text).toBe(greeting.text.trim());
      expect(greeting.text).toBe(greeting.text.normalize("NFC"));
    });
  });
});

describe("the short version's greetings", () => {
  it("are few, and start with the first greeting and end with the last", () => {
    expect(SHORT_GREETINGS.length).toBeGreaterThanOrEqual(3);
    expect(SHORT_GREETINGS.length).toBeLessThanOrEqual(4);
    expect(SHORT_GREETINGS[0]).toBe(0);
    expect(SHORT_GREETINGS.at(-1)).toBe(GREETINGS.length - 1);
  });

  it("are in playing order and all read left to right, so the dot never has to cross over", () => {
    expect([...SHORT_GREETINGS].sort((a, b) => a - b)).toEqual([...SHORT_GREETINGS]);
    SHORT_GREETINGS.forEach((index) => expect(GREETINGS[index].dir).toBeUndefined());
  });
});

