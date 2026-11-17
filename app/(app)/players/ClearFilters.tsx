"use client";

import { useRouter } from "next/navigation";

export default function ClearFilters({ userId }: { userId: string }) {
  const router = useRouter();

  function clear() {
    sessionStorage.removeItem(`sportmatch-player-search-${userId}`);
    router.push("/players");
  }

  return (
    <button type="button" onClick={clear} className="btn btn-secondary">
      Clear filters
    </button>
  );
}
