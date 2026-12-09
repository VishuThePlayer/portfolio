// Where the dot and a greeting sit so that the two together, the lockup, are centred on the screen.
// The dot leads the word: on its left for left-to-right scripts, on its right for right-to-left ones.

export type Lockup = { wordWidth: number; dotSize: number; gap: number; rtl: boolean };

/** Horizontal centres of the dot and of the word, in the same unit as the input, measured from the centre of the screen. */
export function lockupCentres({ wordWidth, dotSize, gap, rtl }: Lockup): { dot: number; word: number } {
  const side = rtl ? -1 : 1;
  // Both shift by half of what the other adds to the lockup's width.
  return { dot: (-side * (gap + wordWidth)) / 2, word: (side * (dotSize + gap)) / 2 };
}
