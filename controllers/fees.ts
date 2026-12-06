import { listFeeCancellationQueue, ownFeeCancellationIds } from "@/models/fee-cancellations";
import { listOwnFeePayments, listOwnPendingFeePayments } from "@/models/fee-payments";
import { listFeeSchedules } from "@/models/fees";
import { canPayGovernmentFees, canReviewApplications, catalogScope } from "@/models/roles";
import { requireProfile } from "./session";

export async function loadFeeCalculator() {
  const profile = await requireProfile();
  const citizen = canPayGovernmentFees(profile);
  const [payments, pendingPayments] = citizen
    ? await Promise.all([listOwnFeePayments(profile.userId), listOwnPendingFeePayments(profile.userId)])
    : [[], []];
  const reviewDepartment = canReviewApplications(profile) ? profile.department : null;
  return {
    viewer: { name: profile.name, role: profile.role },
    schedules: await listFeeSchedules(), canManage: catalogScope(profile) !== undefined,
    payments, pendingPayments, citizen, reviewDepartment,
    cancellationIds: await ownFeeCancellationIds(pendingPayments.map(payment => payment.id)),
    cancellationQueue: reviewDepartment ? await listFeeCancellationQueue(reviewDepartment) : [],
  };
}
export type FeeCalculatorData = Awaited<ReturnType<typeof loadFeeCalculator>>;
