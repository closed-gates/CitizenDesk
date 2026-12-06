// VIEW: small badge showing whether a service's information is fresh, stale, or unverified.
// No imports from controllers or models — receives only a Date prop.

const ONE_MONTH = 30 * 24 * 60 * 60 * 1000;
const SIX_MONTHS = 6 * ONE_MONTH;

function status(verifiedAt: Date | null): "fresh" | "ageing" | "stale" | "unverified" {
  if (!verifiedAt) return "unverified";
  const age = Date.now() - new Date(verifiedAt).getTime();
  if (age < ONE_MONTH) return "fresh";
  if (age < SIX_MONTHS) return "ageing";
  return "stale";
}

function label(s: ReturnType<typeof status>): string {
  return { fresh: "Recently verified", ageing: "Verified a while ago", stale: "May be outdated", unverified: "Not yet verified" }[s];
}

function dot(s: ReturnType<typeof status>): string {
  return { fresh: "bg-verified", ageing: "bg-step-done", stale: "bg-inactive", unverified: "bg-inactive" }[s];
}

export function VerificationBadge({ verifiedAt }: { verifiedAt: Date | null }) {
  const s = status(verifiedAt);
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-secondary">
      <span className={`inline-block h-2 w-2 rounded-full ${dot(s)}`} aria-hidden />
      {label(s)}
      {verifiedAt && (
        <span className="text-muted">
          · {new Date(verifiedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" })}
        </span>
      )}
    </span>
  );
}
