import type { Metadata } from "next";
import { loadFeePayment } from "@/controllers/fee-payment-page";
import { FeePaymentView } from "@/views/fee-payment-view";

export const metadata: Metadata = { title: "Government fee payment" };
export const instant = false;

export default async function FeePaymentPage({ params }: { params: Promise<{ id: string }> }) {
  return <FeePaymentView {...await loadFeePayment((await params).id)} />;
}
