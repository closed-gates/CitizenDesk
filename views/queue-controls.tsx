"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { updateQueueAction } from "@/controllers/queue-actions";

export function QueueRefresh() {
  const router = useRouter();
  useEffect(() => {
    function refresh() { if (!document.hidden) router.refresh(); }
    const timer = setInterval(refresh, 10000);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [router]);
  return null;
}

type Props = {
  intent: string; label: string; appointment?: string; token?: number; version?: number; office?: string;
  field?: string; value?: number | null; max?: number; primary?: boolean; disabled?: boolean;
};

export function QueueControl({ intent, label, appointment, token, version, office, field, value, max, primary, disabled }: Props) {
  const [error, action, pending] = useActionState(updateQueueAction, "");
  return <form action={action} className="flex flex-wrap items-end gap-2"
    onSubmit={e => { if (intent === "delete" && !window.confirm("Delete this token and its stage history?")) e.preventDefault(); }}>
    <input type="hidden" name="intent" value={intent} />
    {appointment && <input type="hidden" name="appointment" value={appointment} />}
    {office && <input type="hidden" name="office" value={office} />}
    {token && <input type="hidden" name="token" value={token} />}
    {version && <input type="hidden" name="version" value={version} />}
    {field && <label className="field-label">{field}
      <input name="value" type="number" required min={1} max={max ?? 240} defaultValue={value ?? ""} className="field-input w-24" />
    </label>}
    <button className={`btn btn-sm ${primary ? "btn-primary" : "btn-secondary"}`} disabled={pending || disabled}>{label}</button>
    {error && <p role="alert" className="w-full text-sm text-danger">{error}</p>}
  </form>;
}

