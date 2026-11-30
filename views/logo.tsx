// The mark is a civic Ionic column capital.
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-lg font-bold tracking-tight ${className}`}>
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M1.5 2.5H22.5V3.4L20.5 5.2H3.5L1.5 3.4Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M4 7.2H20A2.5 2.5 0 1 1 20 12.2A1.6 1.6 0 1 1 20 9A0.85 0.85 0 1 1 20 10.7"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <path
          d="M4 7.2A2.5 2.5 0 1 0 4 12.2A1.6 1.6 0 1 0 4 9A0.85 0.85 0 1 0 4 10.7"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <path
          d="M6.5 9.5H17.5V16L15 17.25V12.5A1 1 0 0 0 13 12.5V18.25L11 19.25V12.5A1 1 0 0 0 9 12.5V20.25L6.5 21.5Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      </svg>
      CitizenDesk
    </span>
  );
}
