"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Insights, PulseResponse } from "../../shared/pulse";
import { apiUrl } from "@/lib/api";

type Pulse = { status: "loading" } | { status: "ready"; insights: Insights } | { status: "failed" };

const PulseContext = createContext<Pulse>({ status: "loading" });

/** The live numbers from the API: loading, ready, or failed (the API is down or unreachable). */
export const usePulse = () => useContext(PulseContext);

// Tells the API about each page view, once, and shares the numbers it sends back with the page.
// A visit counts when the page opens and again on every in-site navigation, since the site changes
// pages without reloading.
export function PulseProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [pulse, setPulse] = useState<Pulse>({ status: "loading" });
  // In development React runs effects twice; remembering the last path keeps that from counting twice.
  const lastReported = useRef<string | null>(null);

  useEffect(() => {
    if (lastReported.current === pathname) return;
    lastReported.current = pathname;

    fetch(apiUrl("/api/pulse"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: pathname }),
    })
      .then((response) => {
        if (!response.ok) throw new Error(`Pulse request failed: ${response.status}`);
        return response.json() as Promise<PulseResponse>;
      })
      .then(({ insights }) => setPulse({ status: "ready", insights }))
      .catch((error: unknown) => {
        console.error(error);
        setPulse({ status: "failed" });
      });
  }, [pathname]);

  return <PulseContext.Provider value={pulse}>{children}</PulseContext.Provider>;
}
