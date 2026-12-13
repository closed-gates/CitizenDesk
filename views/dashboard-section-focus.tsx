"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

/** Scrolls to a dashboard section named by ?section= and cleans the query. */
export function DashboardSectionFocus() {
  const params = useSearchParams();
  const section = params.get("section");

  useEffect(() => {
    if (!section) return;
    const el = document.getElementById(section);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    const url = new URL(window.location.href);
    if (url.searchParams.has("section")) {
      url.searchParams.delete("section");
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }
  }, [section]);

  return null;
}
