import type { ReactNode } from "react";

// The centred column every page sits in. Its width is --container-page in globals.css.
export function Page({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <main id={id} className="mx-auto max-w-page px-5">
      {children}
    </main>
  );
}
