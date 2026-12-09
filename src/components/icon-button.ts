// Shared look for round icon buttons (dock, theme and sound toggles, social links): a solid disc in
// the text colour grows in behind the icon on hover or keyboard focus, and the icon flips to the
// background colour. In dark mode that's a white disc with a dark icon; light mode inverts it.
// Add a size (e.g. `size-10`) where it's used. Plain string, so server components can use it too.
export const iconButton = [
  "relative isolate grid place-items-center rounded-full text-muted transition-colors duration-200",
  "before:absolute before:inset-0 before:-z-10 before:scale-50 before:rounded-full before:bg-foreground before:opacity-0",
  "before:transition before:duration-200 before:ease-out",
  "hover:text-background hover:before:scale-100 hover:before:opacity-100",
  "focus-visible:text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
  "focus-visible:before:scale-100 focus-visible:before:opacity-100",
  "motion-reduce:before:transition-none",
].join(" ");
