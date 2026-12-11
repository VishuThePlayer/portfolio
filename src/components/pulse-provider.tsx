"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { PulseResponse } from "../../shared/pulse";
import { apiUrl } from "@/lib/api";

type Pulse = { status: "loading" } | ({ status: "ready" } & PulseResponse) | { status: "failed" };

const PulseContext = createContext<Pulse>({ status: "loading" });

/** The live numbers from the API: loading, ready, or failed (the API is down or unreachable). */
export const usePulse = () => useContext(PulseContext);

function externalReferrer(): string | undefined {
  try {
    const host = new URL(document.referrer).hostname;
    return host && host !== location.hostname ? host : undefined;
  } catch {
    // No referrer at all.
    return undefined;
  }
}

// Tells the API about each page view, once, and shares the numbers it sends back with the page.
// A visit counts when the page opens and again on every in-site navigation, since the site changes
// pages without reloading.
export function PulseProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [pulse, setPulse] = useState<Pulse>({ status: "loading" });
  // In development React runs effects twice; remembering the last path keeps that from counting twice.
  const lastReported = useRef<string | null>(null);
  const arrived = useRef(false);

  useEffect(() => {
    if (lastReported.current === pathname) return;
    lastReported.current = pathname;

    // With the first view only, the host name of the site the visitor came from (never the full
    // address), so the Insights page can say "from Google" or "from GitHub".
    const referrer = arrived.current ? undefined : externalReferrer();
    arrived.current = true;

    fetch(apiUrl("/api/pulse"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: pathname, referrer }),
    })
      .then((response) => {
        if (!response.ok) throw new Error(`Pulse request failed: ${response.status}`);
        return response.json() as Promise<PulseResponse>;
      })
      .then((response) => setPulse({ status: "ready", ...response }))
      .catch((error: unknown) => {
        console.error(error);
        setPulse({ status: "failed" });
      });
  }, [pathname]);

  return <PulseContext.Provider value={pulse}>{children}</PulseContext.Provider>;
}
