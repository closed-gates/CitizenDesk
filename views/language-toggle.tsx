"use client";

import { useSiteLanguage } from "./language-provider";

export function LanguageToggle() {
  const { bangla, toggle } = useSiteLanguage();
  return (
    <button type="button" className="btn btn-secondary btn-sm" onClick={toggle} aria-pressed={bangla}>
      English · বাংলা
    </button>
  );
}
