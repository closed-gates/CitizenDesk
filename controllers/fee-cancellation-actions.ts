"use server";
import { revalidatePath } from "next/cache";
import { querySslPayment, sslcommerzSettings } from "@/lib/sslcommerz";
import { stripeTestSettings } from "@/lib/stripe";
import { approveFeeCancellation, finishFeeCancellation, requestFeeCancellation } from "@/models/fee-cancellations";
import { canDeleteCancelledCheckout } from "@/models/fee-payment-rules";
import { canPayGovernmentFees, canReviewApplications } from "@/models/roles";
import { requireProfile } from "./session";

export async function requestCancellation(_previous: string | null, form: FormData) {
  const profile = await requireProfile();
  const id = form.get("id");
  if (!canPayGovernmentFees(profile) || typeof id !== "string") return "Choose one of your pending payments.";
  if (!await requestFeeCancellation(id, profile.userId)) {
    return "This payment is no longer pending or its service department could not be verified.";
  }
  revalidatePath("/fees");
  return "Cancellation requested. A government employee must approve it.";
}

export async function approveCancellation(_previous: string | null, form: FormData) {
  const profile = await requireProfile();
  const id = form.get("id");
  if (!canReviewApplications(profile) || !profile.department || typeof id !== "string") {
    return "This request is available to approved government employees in the service department.";
  }

  const approval = await approveFeeCancellation(id, profile.department, profile.userId);
  if (!approval) return "This payment is no longer available for cancellation.";
  revalidatePath("/fees");
  if (approval.remaining) return "Approved. Another service department still needs to review this request.";

  if (approval.provider === "SSLCOMMERZ") {
    const settings = sslcommerzSettings();
    if (!settings) return "SSLCOMMERZ is unavailable. Retry after restoring the connection.";
    try {
      const transaction = await querySslPayment(settings, approval.sessionId);
      if (transaction.tran_id !== id || transaction.status !== "CANCELLED" || transaction.bank_tran_id) {
        return "SSLCOMMERZ has not confirmed an unpaid cancellation. Ask the citizen to cancel from the gateway and check again.";
      }
      if (!await finishFeeCancellation(id, approval.sessionId, "SSLCOMMERZ")) {
        return "The payment changed while the request was being reviewed.";
      }
      revalidatePath("/fees");
      return "Cancellation approved. The pending payment was removed.";
    } catch {
      return "SSLCOMMERZ could not confirm cancellation. Check again later.";
    }
  }
  const settings = stripeTestSettings();
  if (!settings) return "Stripe Checkout is unavailable. Retry when the connection is restored.";
  try {
    const sessions = settings.stripe.checkout.sessions;
    const session = await sessions.retrieve(approval.sessionId);
    const closed = session.status === "open"
      ? await sessions.expire(approval.sessionId).catch(() => sessions.retrieve(approval.sessionId))
      : session;
    if (!canDeleteCancelledCheckout(closed.status, closed.payment_status)) {
      return "Stripe has processed or is processing this payment. It cannot be cancelled here.";
    }
    if (!await finishFeeCancellation(id, closed.id)) return "The payment changed while the request was being reviewed.";
    revalidatePath("/fees");
    return "Cancellation approved. The pending payment was removed.";
  } catch {
    return "Stripe could not close Checkout. Retry the cancellation.";
  }
}
