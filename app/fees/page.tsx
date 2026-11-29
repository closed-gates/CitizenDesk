import type { Metadata } from "next";
import { loadFeeCalculator } from "@/controllers/fees";
import { FeeCalculatorView } from "@/views/fee-calculator-view";
export const metadata: Metadata = { title: "Fee and timeline calculator" };
export const instant = false;
export default async function FeeCalculatorPage() {
  return <FeeCalculatorView {...await loadFeeCalculator()} />;
}
