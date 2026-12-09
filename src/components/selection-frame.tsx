// The design-tool selection look shared by the rotating role and the hover highlights: a 1px
// outline with a small square handle on each corner. The colour comes from the `--frame-color`
// CSS variable on a parent, so each use can pick its own.
const HANDLE_POSITIONS = [
  "-top-[3px] -left-[3px]",
  "-top-[3px] -right-[3px]",
  "-bottom-[3px] -left-[3px]",
  "-bottom-[3px] -right-[3px]",
];

export const frameOutline = "ring-1 ring-(--frame-color)";

export function SelectionHandles() {
  return HANDLE_POSITIONS.map((position) => (
    <span
      key={position}
      aria-hidden="true"
      className={`absolute size-[5px] bg-background ring-1 ring-(--frame-color) ${position}`}
    />
  ));
}
