import type { ReactNode } from "react";

// The centred column every page sits in. Change the width here and the whole site follows.
// Bottom padding leaves room for the floating dock.
export function Page({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <main id={id} className="mx-auto max-w-3xl px-5 pb-36">
      {children}
    </main>
  );
}
