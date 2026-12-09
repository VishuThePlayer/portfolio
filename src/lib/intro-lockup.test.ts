import { describe, expect, it } from "vitest";
import { lockupCentres, type Lockup } from "./intro-lockup";

// The outer edges of the lockup, measured from the centre of the screen.
function edges(lockup: Lockup) {
  const { dot, word } = lockupCentres(lockup);
  const ends = [dot - lockup.dotSize / 2, dot + lockup.dotSize / 2, word - lockup.wordWidth / 2, word + lockup.wordWidth / 2];
  return { left: Math.min(...ends), right: Math.max(...ends) };
}

describe("lockupCentres", () => {
  const hola: Lockup = { wordWidth: 390, dotSize: 21, gap: 27, rtl: false };
  const marhaba: Lockup = { ...hola, rtl: true };

  it("centres the dot and the word together, whatever the word's width", () => {
    [0, 131, 390, 672].forEach((wordWidth) => {
      [false, true].forEach((rtl) => {
        const { left, right } = edges({ ...hola, wordWidth, rtl });
        expect(left + right).toBeCloseTo(0, 10);
        expect(right - left).toBeCloseTo(wordWidth + 21 + 27, 10);
      });
    });
  });

  it("puts the dot before a left-to-right word, the gap apart", () => {
    const { dot, word } = lockupCentres(hola);
    expect(dot).toBeLessThan(word);
    expect(word - hola.wordWidth / 2 - (dot + hola.dotSize / 2)).toBeCloseTo(hola.gap, 10);
  });

  it("mirrors a right-to-left word: the dot leads from the right", () => {
    const ltr = lockupCentres(hola);
    const rtl = lockupCentres(marhaba);
    expect(rtl.dot).toBeCloseTo(-ltr.dot, 10);
    expect(rtl.word).toBeCloseTo(-ltr.word, 10);
    expect(rtl.dot - marhaba.dotSize / 2 - (rtl.word + marhaba.wordWidth / 2)).toBeCloseTo(marhaba.gap, 10);
  });

  it("keeps left-to-right words on one centre, so only the dot has to move between them", () => {
    expect(lockupCentres({ ...hola, wordWidth: 131 }).word).toBe(lockupCentres({ ...hola, wordWidth: 672 }).word);
  });
});
