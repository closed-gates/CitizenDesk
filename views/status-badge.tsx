// VIEW: an application's status as a small labelled pill.
import type { Status as ApplicationStatus } from "@/models/application-workflow";

const STYLE: Record<ApplicationStatus, [string, string]> = {
  DRAFT: ["Draft", "bg-hover text-item"],
  SUBMITTED: ["Waiting for review", "bg-notice text-notice-ink"],
  APPROVED: ["Approved", "bg-shield text-verified"],
  REJECTED: ["Not approved", "bg-danger-surface text-danger"],
};

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const [label, style] = STYLE[status];
  return (
    <span
      className={`inline-flex flex-none rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${style}`}
    >
      {label}
    </span>
  );
}
