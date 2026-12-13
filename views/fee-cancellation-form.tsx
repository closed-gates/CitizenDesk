"use client";
import { useActionState } from "react";
import { approveCancellation, requestCancellation } from "@/controllers/fee-cancellation-actions";

export function FeeCancellationForm({ id, review = false, approved = false }: {
  id: string; review?: boolean; approved?: boolean;
}) {
  const [message, action, pending] = useActionState(review ? approveCancellation : requestCancellation, null);
  return <form action={action} className={review ? "space-y-2" : "w-full space-y-2"}>
    <input type="hidden" name="id" value={id} />
    {!review && <label className="block text-sm font-medium">
      Reason for cancellation
      <textarea name="reason" className="field-input mt-1 w-full" rows={3} required maxLength={500} />
    </label>}
    <button disabled={pending} className={review ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}>
      {pending ? "Working…" : review ? approved ? "Check cancellation" : "Approve cancellation" : "Request cancellation"}
    </button>
    {message && <p role="status" className="text-sm text-secondary">{message}</p>}
  </form>;
}
