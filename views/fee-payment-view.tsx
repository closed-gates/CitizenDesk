import Link from "next/link";
import type { loadFeePayment } from "@/controllers/fee-payment-page";
import { AppHeader } from "./app-header";
import { FeeCheckoutButton, PrintFeeReceipt, RefreshFeePayment } from "./fee-payment-controls";

export function FeePaymentView({ payment, viewer }: Awaited<ReturnType<typeof loadFeePayment>>) {
  const ssl = payment.provider === "SSLCOMMERZ";
  const paid = payment.status === "PAID";
  const pending = payment.status === "PENDING";
  const status = { PAID: "Confirmed", PENDING: "Awaiting confirmation", EXPIRED: "Expired", FAILED: "Failed" }[payment.status];
  const money = (amount: number) => new Intl.NumberFormat("en-BD", {
    style: "currency", currency: payment.currency,
  }).format(amount / 100);
  return <>
    <div className="print:hidden"><AppHeader name={viewer.name} role={viewer.role} current="/fees" /></div>
    <main className="mx-auto max-w-2xl px-4 py-10">
      <section className="panel space-y-4 p-6 sm:p-8">
        <p className="text-sm font-semibold text-primary">{ssl ? "SSLCOMMERZ sandbox payment" : "Stripe test payment"}</p>
        <h1 className="text-2xl font-bold">{paid ? "Digital fee receipt" : "Government fee payment"}</h1>
        <p role="status" className="font-semibold">{status}</p>
        <ul className="list-disc space-y-1 pl-5">{payment.serviceNames.map((name, index) => <li key={index}>{name}</li>)}</ul>
        <dl className="space-y-2 border-t border-line pt-4">
          <div className="flex justify-between gap-3"><dt>{paid ? "Amount paid" : "Payment total"}</dt><dd className="font-semibold">{money(payment.totalCents)}</dd></div>
          <div><dt className="text-secondary">Payment reference</dt><dd className="break-all">{payment.id}</dd></div>
          {paid && payment.paidAt && <>
            <div><dt className="text-secondary">Confirmed on</dt><dd>{new Intl.DateTimeFormat("en-GB", {
              dateStyle: "long", timeStyle: "short", timeZone: "Asia/Dhaka",
            }).format(payment.paidAt)} (Dhaka)</dd></div>
            <div><dt className="text-secondary">Gateway transaction</dt><dd className="break-all">{ssl ? payment.sslBankTransactionId : payment.stripeIntentId}</dd></div>
          </>}
        </dl>
        <div className="flex flex-wrap gap-3 print:hidden">
          {paid && <PrintFeeReceipt />}
          {pending && <><FeeCheckoutButton id={payment.id} collectBilling={ssl && !payment.sslSessionId} label="Resume checkout" /><RefreshFeePayment /></>}
          <Link href="/fees" className="btn btn-secondary">Back to fees</Link>
        </div>
      </section>
    </main>
  </>;
}
