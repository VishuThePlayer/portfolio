import { describe, expect, it } from "vitest";
import { GREETINGS } from "./greetings";
import { greetingSchedule, scheduleLength } from "./intro-schedule";

const indexes = (count: number, mode: "full" | "short") => greetingSchedule(count, mode).map((beat) => beat.index);

describe("the full schedule", () => {
  const beats = greetingSchedule(9, "full");

  it("plays every greeting once, in order", () => {
    expect(beats.map((beat) => beat.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("speeds up through the middle and rests longest on the last", () => {
    const between = beats.slice(1, -1).map((beat) => beat.hold);
    between.slice(1).forEach((hold, i) => expect(hold).toBeLessThan(between[i]));
    expect(beats.at(-1)!.hold).toBeGreaterThan(Math.max(...between));
  });

  it("keeps every greeting on screen long enough to register", () => {
    beats.forEach((beat) => expect(beat.hold).toBeGreaterThanOrEqual(200));
  });
});

describe("the short schedule", () => {
  it("plays four greetings spread across the list, from the first to the last", () => {
    expect(indexes(9, "short")).toEqual([0, 3, 5, 8]);
    expect(indexes(8, "short")).toEqual([0, 2, 5, 7]);
  });

  it("plays everything when the list is that short anyway", () => {
    expect(indexes(3, "short")).toEqual([0, 1, 2]);
  });

  it("plays a hand-picked list when given one, in the same rhythm", () => {
    const beats = greetingSchedule(9, "short", [0, 1, 3, 8]);
    expect(beats.map((beat) => beat.index)).toEqual([0, 1, 3, 8]);
    expect(beats.at(-1)!.hold).toBeGreaterThan(beats[1].hold);
  });
});

describe("any schedule", () => {
  it("copes with a list of one or two", () => {
    expect(greetingSchedule(1, "full")).toEqual([{ index: 0, hold: 520 }]);
    expect(indexes(2, "full")).toEqual([0, 1]);
    expect(indexes(1, "short")).toEqual([0]);
  });

  it("fits the real list inside its time budget", () => {
    expect(scheduleLength(greetingSchedule(GREETINGS.length, "full"))).toBeLessThanOrEqual(2800);
    expect(scheduleLength(greetingSchedule(GREETINGS.length, "short"))).toBeLessThanOrEqual(700);
  });
});
