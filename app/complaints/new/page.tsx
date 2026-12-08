import type { Metadata } from "next";
import { loadComplaintCreate } from "@/controllers/complaints";
import { ComplaintFormView } from "@/views/complaint-form-view";

export const metadata: Metadata = { title: "File a complaint" };
export const instant = false;

export default async function NewComplaintPage() {
  return <ComplaintFormView {...await loadComplaintCreate()} />;
}
