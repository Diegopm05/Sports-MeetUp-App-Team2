"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export default function RestoreSearch({ userId }: { userId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const key = `sportmatch-player-search-${userId}`;
    const current = searchParams.toString();

    if (current) {
      sessionStorage.setItem(key, current);
    } else {
      const saved = sessionStorage.getItem(key);

      if (saved) {
        router.replace(`${pathname}?${saved}`);
      }
    }
  }, [pathname, router, searchParams, userId]);

  return null;
}