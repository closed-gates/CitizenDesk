"use client";
import { useActionState } from "react";
import { approveCancellation, requestCancellation } from "@/controllers/fee-cancellation-actions";

export function FeeCancellationForm({ id, review = false, approved = false }: {
  id: string; review?: boolean; approved?: boolean;
}) {
  const [message, action, pending] = useActionState(review ? approveCancellation : requestCancellation, null);
  return <form action={action} className="space-y-2">
    <input type="hidden" name="id" value={id} />
    <button disabled={pending} className={review ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}>
      {pending ? "Working…" : review ? approved ? "Check cancellation" : "Approve cancellation" : "Request cancellation"}
    </button>
    {message && <p role="status" className="text-sm text-secondary">{message}</p>}
  </form>;
}
