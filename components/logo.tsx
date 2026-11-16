// The mark is a service-counter window: an arch over a desk.
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-lg font-bold tracking-tight ${className}`}>
      <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
        <path d="M5 17V12a8 8 0 0 1 16 0v5" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" />
        <path d="M2.5 21h21" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" />
        <circle cx="13" cy="12.5" r="1.75" fill="currentColor" />
      </svg>
      CitizenDesk
    </span>
  );
}
