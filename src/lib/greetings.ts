// The hellos the opening sequence cycles through (src/components/intro.tsx), in playing order.
// The first is on screen before any JavaScript runs; the last is held longest, right before the name.
// To add one, append a line: the tests check the code, the name, the direction and the type setting.

/** How a script the site's own fonts can't draw is set, so it sits well beside the Latin greetings. */
export type TypeSetting = {
  fonts: string;
  /** Size relative to the Latin greetings, which are 1. */
  size: number;
  weight?: number;
  italic?: true;
};

export type Greeting = {
  text: string;
  /** English name of the language. */
  language: string;
  /** BCP-47 code, used as the element's `lang`. */
  lang: string;
  /** Only for right-to-left scripts. */
  dir?: "rtl";
  /** Absent for Latin scripts, which use the site's serif italic. */
  setting?: TypeSetting;
  /** Played in the short version, for returning visitors. */
  short?: true;
};

// The site's web fonts are Latin-only, and next/font has no way to subset a font down to a few
// glyphs (no `text` option): covering these scripts with web fonts would mean one download per
// script, megabytes in the case of Chinese, Japanese and Korean, for words on screen for a third of
// a second. Every phone and computer already ships fonts for them, so each script names the ones
// on Apple, Windows and Android, best first, and ends in a generic family the browser resolves by
// `lang`. Where a device has one, a serif face is preferred, to keep company with the Latin italic;
// the sizes even out how large each script runs (full-width characters are much bigger than Latin).
const SETTINGS = {
  chinese: { fonts: '"Songti SC", "STSong", "Noto Serif CJK SC", "SimSun", serif', size: 0.8 },
  japanese: { fonts: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Yu Gothic", "Meiryo", serif', size: 0.7 },
  korean: {
    fonts: '"AppleMyungjo", "Batang", "Noto Serif CJK KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif',
    size: 0.68,
    weight: 300,
  },
  arabic: { fonts: '"Geeza Pro", "Sakkal Majalla", "Times New Roman", "Noto Naskh Arabic", serif', size: 1.05 },
  cyrillic: { fonts: '"Georgia", "Noto Serif", serif', size: 0.9, italic: true },
  devanagari: { fonts: '"Kohinoor Devanagari", "Nirmala UI", "Noto Sans Devanagari", sans-serif', size: 0.88 },
} as const satisfies Record<string, TypeSetting>;

export const GREETINGS: readonly Greeting[] = [
  { text: "Hello", language: "English", lang: "en", short: true },
  { text: "你好", language: "Chinese", lang: "zh-Hans", setting: SETTINGS.chinese, short: true },
  { text: "Bonjour", language: "French", lang: "fr" },
  { text: "こんにちは", language: "Japanese", lang: "ja", setting: SETTINGS.japanese, short: true },
  { text: "Hola", language: "Spanish", lang: "es" },
  { text: "مرحبا", language: "Arabic", lang: "ar", dir: "rtl", setting: SETTINGS.arabic },
  { text: "Привет", language: "Russian", lang: "ru", setting: SETTINGS.cyrillic },
  { text: "안녕하세요", language: "Korean", lang: "ko", setting: SETTINGS.korean },
  { text: "नमस्ते", language: "Hindi", lang: "hi", setting: SETTINGS.devanagari, short: true },
];

// Which greetings the short version plays. They are picked by hand, left to right, because the short
// version moves fast and the dot crossing to and from a right-to-left word reads as a jolt there.
export const SHORT_GREETINGS: readonly number[] = GREETINGS.flatMap((greeting, index) => (greeting.short ? [index] : []));
