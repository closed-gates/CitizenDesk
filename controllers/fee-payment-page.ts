import { notFound } from "next/navigation";
import { canPayGovernmentFees } from "@/models/roles";
import { ownFeePayment } from "@/models/fee-payments";
import { requireProfile } from "./session";

export async function loadFeePayment(id: string) {
  const profile = await requireProfile();
  if (!canPayGovernmentFees(profile) || !/^[a-z0-9-]{1,64}$/i.test(id)) notFound();
  const payment = await ownFeePayment(id, profile.userId);
  if (!payment) notFound();
  return { payment, viewer: { name: profile.name, role: profile.role } };
}
