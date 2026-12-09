import { describe, expect, it } from "vitest";
import { cursorTarget } from "./cursor";

// A stand-in for a DOM element: `closest` answers from a table of selector -> element.
const element = (answers: Record<string, object>, dataset: Record<string, string> = {}) => ({
  closest: (selector: string) => answers[selector] ?? null,
  dataset,
});
const marker = (name: string) => ({ name });

describe("cursorTarget", () => {
  it("is the plain dot over nothing special", () => {
    expect(cursorTarget(element({}) as unknown as EventTarget)).toEqual({ cursor: { kind: "dot" }, element: null });
    expect(cursorTarget(null)).toEqual({ cursor: { kind: "dot" }, element: null });
  });

  it("is a ring over links, buttons and summaries, and reports the element", () => {
    const link = marker("link");
    const result = cursorTarget(element({ "a, button, summary": link }) as unknown as EventTarget);
    expect(result.cursor).toEqual({ kind: "ring" });
    expect(result.element).toBe(link);
  });

  it("marks links that leave the site", () => {
    const result = cursorTarget(element({ "a[target='_blank']": marker("external"), "a, button, summary": marker("link") }) as unknown as EventTarget);
    expect(result.cursor.kind).toBe("external");
  });

  it("reads a card's label", () => {
    const card = { dataset: { cursorLabel: "View" } };
    const result = cursorTarget(element({ "[data-cursor-label]": card }) as unknown as EventTarget);
    expect(result.cursor).toEqual({ kind: "label", label: "View" });
    expect(result.element).toBe(card);
  });

  it("lets a link inside a labelled card show its own ring, not the card's label", () => {
    const card = { dataset: { cursorLabel: "View" } };
    const result = cursorTarget(element({ "a[target='_blank']": marker("external"), "[data-cursor-label]": card }) as unknown as EventTarget);
    expect(result.cursor.kind).toBe("external");
  });

  it("lets elements marked hidden win over everything", () => {
    const icon = marker("icon");
    const result = cursorTarget(element({ "[data-cursor='hidden']": icon, "a, button, summary": marker("link") }) as unknown as EventTarget);
    expect(result.cursor.kind).toBe("hidden");
    expect(result.element).toBe(icon);
  });
});
