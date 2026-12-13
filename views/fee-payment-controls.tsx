"use client";
import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { startFeeCheckout } from "@/controllers/fee-payment-actions";

export function FeeCheckoutButton({ id, label, collectBilling = false }: { id: string; label: string; collectBilling?: boolean }) {
  const [error, action, pending] = useActionState(startFeeCheckout, null);
  return <form action={action}>
    <input type="hidden" name="id" value={id} />
    {collectBilling && <fieldset className="grid gap-3 pb-3 sm:grid-cols-2">
      <legend className="mb-2 text-sm font-semibold">Billing details for SSLCOMMERZ</legend>
      <label className="text-sm">Phone<input className="field-input" name="phone" type="tel" autoComplete="tel" maxLength={20} required /></label>
      <label className="text-sm">Street address<input className="field-input" name="address" autoComplete="address-line1" maxLength={50} required /></label>
      <label className="text-sm">City<input className="field-input" name="city" autoComplete="address-level2" maxLength={50} required /></label>
      <label className="text-sm">Division<input className="field-input" name="division" autoComplete="address-level1" maxLength={50} required /></label>
      <label className="text-sm">Postcode<input className="field-input" name="postcode" autoComplete="postal-code" inputMode="numeric" pattern="[0-9]{4}" required /></label>
    </fieldset>}
    <button disabled={pending} className="btn btn-primary w-full">{pending ? "Opening checkout…" : label}</button>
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
