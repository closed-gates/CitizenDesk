import Link from "next/link";
import type { FeeCalculatorData } from "@/controllers/fees";
import { AppHeader } from "./app-header";
import { FeeCancellationForm } from "./fee-cancellation-form";
import { FeeCalculatorForm } from "./fee-calculator-form";

export function FeeCalculatorView({ viewer, schedules, canManage, payments, pendingPayments, citizen, reviewDepartment, cancellationIds, cancellationQueue }: FeeCalculatorData) {
  return <div className="min-h-dvh">
    <AppHeader name={viewer.name} role={viewer.role} current="/fees" />
    <main className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      {canManage && <div className="mb-5 flex justify-end"><Link href="/fees/manage" className="btn btn-secondary">Manage fee schedules</Link></div>}
      {schedules.length ? <FeeCalculatorForm schedules={schedules} /> : <section className="panel p-6">
        <h1 className="text-2xl font-bold">Fee and timeline calculator</h1>
        <p className="mt-3 text-secondary">No fee schedules are published yet. An admin or approved employee can add fees for published services using Manage fee schedules.</p>
      </section>}
      {payments.length > 0 && <section className="panel mt-6 p-5 sm:p-7">
        <h2 className="text-xl font-semibold">Your test payments</h2>
        <ul className="mt-4 divide-y divide-line">{payments.map(payment => (
          <li key={payment.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <p className="font-semibold">{new Intl.NumberFormat("en-BD", {
                style: "currency", currency: payment.currency,
              }).format(payment.totalCents / 100)}</p>
              <p className="text-sm text-secondary">{{
                PAID: "Confirmed", PENDING: "Awaiting confirmation", EXPIRED: "Expired", FAILED: "Failed",
              }[payment.status]} · {new Intl.DateTimeFormat("en-GB", {
                dateStyle: "medium", timeZone: "Asia/Dhaka",
              }).format(payment.createdAt)}</p>
            </div>
            <Link href={`/fees/payments/${payment.id}`} className="btn btn-secondary btn-sm">
              {payment.status === "PAID" ? "View receipt" : "View payment"}
            </Link>
          </li>
        ))}</ul>
      </section>}
      {citizen && <section className="panel mt-6 p-5 sm:p-7">
        <h2 className="text-xl font-semibold">Request payment cancellation</h2>
        <p className="mt-1 text-sm text-secondary">A government employee must approve your request before the pending payment is removed.</p>
        {pendingPayments.length === 0 ? <p className="mt-4 text-sm text-secondary">You have no pending payments.</p> :
          <ul className="mt-4 divide-y divide-line">{pendingPayments.map(payment => <li key={payment.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <Link className="font-semibold text-primary" href={`/fees/payments/${payment.id}`}>
              {new Intl.NumberFormat("en-BD", { style: "currency", currency: payment.currency }).format(payment.totalCents / 100)} · {payment.serviceNames.join(", ")}
            </Link>
            {cancellationIds.includes(payment.id) ? <span className="text-sm text-secondary">Awaiting approval</span> : <FeeCancellationForm id={payment.id} />}
          </li>)}</ul>}
      </section>}
      {reviewDepartment && <section className="panel mt-6 p-5 sm:p-7">
        <h2 className="text-xl font-semibold">Review payment cancellations</h2>
        {cancellationQueue.length === 0 ? <p className="mt-4 text-sm text-secondary">No requests for your department.</p> :
          <ul className="mt-4 divide-y divide-line">{cancellationQueue.map(payment => <li key={payment.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <p className="font-semibold">{new Intl.NumberFormat("en-BD", { style: "currency", currency: payment.currency }).format(payment.totalCents / 100)}</p>
              <p className="break-all text-sm text-secondary">Payment reference {payment.id}</p>
              <p className="mt-2 text-sm font-semibold">Cancellation reason</p>
              <p className="whitespace-pre-wrap break-words text-sm text-secondary">{payment.reason ?? "No reason provided"}</p>
            </div>
            <FeeCancellationForm id={payment.id} review approved={payment.approved} />
          </li>)}</ul>}
      </section>}
    </main>
  </div>;
}
