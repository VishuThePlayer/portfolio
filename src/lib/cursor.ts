// What the cursor shows depends on what's under it:
//   dot       plain page
//   ring      a link or button (outline only, so the text underneath stays readable)
//   external  a link that leaves the site (ring with an arrow)
//   label     a card that opens a page; its text comes from data-cursor-label="View"
//   hidden    elements with their own hover effect, marked data-cursor="hidden"
// The hover sounds follow the same kinds, so an element that changes the cursor also has a sound.
export type CursorKind = "dot" | "ring" | "external" | "label" | "hidden";
export type Cursor = { kind: CursorKind; label?: string };

const hasClosest = (target: EventTarget | null): target is Element =>
  target !== null && typeof (target as Element).closest === "function";

/**
 * The cursor for whatever the pointer is over, and the element that decided it (null for plain page),
 * so callers can tell when the pointer has moved onto something new.
 * Order matters: a link inside a labelled card shows its own ring, not the card's label.
 */
export function cursorTarget(target: EventTarget | null): { cursor: Cursor; element: Element | null } {
  if (!hasClosest(target)) return { cursor: { kind: "dot" }, element: null };

  const hidden = target.closest("[data-cursor='hidden']");
  if (hidden) return { cursor: { kind: "hidden" }, element: hidden };

  const external = target.closest("a[target='_blank']");
  if (external) return { cursor: { kind: "external" }, element: external };

  const labelled = target.closest<HTMLElement>("[data-cursor-label]");
  if (labelled) return { cursor: { kind: "label", label: labelled.dataset.cursorLabel }, element: labelled };

  const control = target.closest("a, button, summary");
  if (control) return { cursor: { kind: "ring" }, element: control };

  return { cursor: { kind: "dot" }, element: null };
}

export const cursorFor = (target: EventTarget | null): Cursor => cursorTarget(target).cursor;
