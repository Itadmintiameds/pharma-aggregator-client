"use client";

import { useEffect, useState } from "react";
import { buyerAuthService } from "@/src/services/buyer/buyerAuthService";

export interface SectionData<T> {
  data: T;
  /** When the server says the content changes (rotation, midnight); the section reloads then. */
  refreshInMs?: number;
}

/**
 * Loads a landing-page section, reloading when the buyer signs in or out (prices differ) and when the server says
 * the content changes. `data` stays null until the first load; a failed load leaves it null, so the section hides.
 * `load` must be a stable (module-level) function.
 */
export function useStorefrontSection<T>(load: (signedIn: boolean) => Promise<SectionData<T>>): T | null {
  const [data, setData] = useState<T | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let latest = 0;

    const run = () => {
      const request = ++latest;
      clearTimeout(timer);
      load(buyerAuthService.isAuthenticated())
        .then((result) => {
          if (cancelled || request !== latest) return;
          setData(result.data);
          if (result.refreshInMs !== undefined) timer = setTimeout(run, Math.max(result.refreshInMs, 5000));
        })
        .catch(() => {
          if (!cancelled && request === latest) setData(null);
        });
    };

    run();
    window.addEventListener("buyer-auth-changed", run);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener("buyer-auth-changed", run);
    };
  }, [load]);

  return data;
}
