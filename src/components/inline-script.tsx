"use client";

// A script that runs while the browser parses the HTML, before the first paint. React warns about
// <script> tags rendered in the browser, so this is "text/javascript" on the server (where it must
// run) and "text/plain" on the client (where it would only warn); this is the pattern from Next's
// guide to preventing a flash before hydration. suppressHydrationWarning covers the type change.
export function InlineScript({ code }: { code: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: code }}
    />
  );
}
