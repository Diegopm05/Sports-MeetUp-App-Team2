"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const REFRESH_EVERY_MS = 5000;

// Reloads the page's data every few seconds so players see new requests and
// changes without refreshing. Anything typed into a form stays put. Pauses
// while the tab is hidden and catches up as soon as it's visible again.
export function AutoRefresh() {
  const router = useRouter();

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };

    const timer = setInterval(refresh, REFRESH_EVERY_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  return null;
}
