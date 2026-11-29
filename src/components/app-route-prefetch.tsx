"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { MORE_NAV, PRIMARY_NAV } from "@/lib/constants";

/** Warms RSC payloads for tab routes while the UI is idle. */
export function AppRoutePrefetch() {
  const router = useRouter();

  useEffect(() => {
    const routes = [...PRIMARY_NAV.map((item) => item.href), ...MORE_NAV.map((item) => item.href)];

    const prefetchAll = () => {
      for (const href of routes) {
        try {
          router.prefetch(href);
        } catch {
          /* ignore */
        }
      }
    };

    if (typeof requestIdleCallback === "function") {
      const id = requestIdleCallback(prefetchAll, { timeout: 3500 });
      return () => cancelIdleCallback(id);
    }

    const timer = window.setTimeout(prefetchAll, 900);
    return () => window.clearTimeout(timer);
  }, [router]);

  return null;
}