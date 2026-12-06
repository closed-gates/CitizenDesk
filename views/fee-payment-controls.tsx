"use client";
import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { startFeeCheckout } from "@/controllers/fee-payment-actions";

export function FeeCheckoutButton({ id, label }: { id: string; label: string }) {
  const [error, action, pending] = useActionState(startFeeCheckout, null);
  return <form action={action}>
    <input type="hidden" name="id" value={id} />
    <button disabled={pending} className="btn btn-primary w-full">{pending ? "Opening Stripe…" : label}</button>
    {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
  </form>;
}

export function RefreshFeePayment() {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 3500);
    const stop = window.setTimeout(() => window.clearInterval(timer), 60_000);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(stop);
    };
  }, [router]);
  return <button type="button" onClick={() => router.refresh()} className="btn btn-secondary">Refresh status</button>;
}

export function PrintFeeReceipt() {
  return <button type="button" onClick={() => window.print()} className="btn btn-primary">Print or save receipt</button>;
}
