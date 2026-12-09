import type { ReactNode } from "react";

// The centred column every page sits in. Its width is --container-page in globals.css.
// Bottom padding leaves room for the floating dock.
export function Page({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <main id={id} className="mx-auto max-w-page px-5 pb-36">
      {children}
    </main>
  );
}
