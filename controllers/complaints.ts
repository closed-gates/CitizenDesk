// CONTROLLER: page loaders for the Rights / Complaint Center.
import { notFound } from "next/navigation";
import {
  getComplaintForViewer,
  listAdminComplaints,
  listMyComplaints,
  listOfficeComplaints,
} from "@/models/complaint";
import { listAllOffices } from "@/models/office";
import { listForms } from "@/models/service-form";
import { canFileComplaint, canOpenComplaints, isActiveAdmin } from "@/models/roles";
import { requireProfile } from "./session";

export async function loadComplaintList() {
  const profile = await requireProfile();
  if (!canOpenComplaints(profile)) notFound();
  const admin = isActiveAdmin(profile);
  const citizen = canFileComplaint(profile);
  const complaints = citizen
    ? await listMyComplaints(profile.userId)
    : admin
      ? await listAdminComplaints()
      : await listOfficeComplaints(profile.department!);
  return {
    viewer: { name: profile.name, role: profile.role, department: profile.department },
    citizen,
    admin,
    complaints,
  };
}

export async function loadComplaintCreate() {
  const profile = await requireProfile();
  if (!canFileComplaint(profile)) notFound();
  const [forms, offices] = await Promise.all([listForms(), listAllOffices()]);
  return {
    viewer: { name: profile.name, role: profile.role },
    services: forms.map((form) => ({ slug: form.slug, title: form.title, department: form.department })),
    offices: offices.map((office) => ({
      id: office.id,
      name: office.name,
      department: office.department,
    })),
  };
}

export async function loadComplaintDetail(id: string) {
  const profile = await requireProfile();
  if (!canOpenComplaints(profile)) notFound();
  const complaint = await getComplaintForViewer(id, {
    userId: profile.userId,
    role: profile.role,
    department: profile.department,
    isAdmin: isActiveAdmin(profile),
  });
  if (!complaint) notFound();
  return {
    viewer: { name: profile.name, role: profile.role },
    complaint,
  };
}

export async function loadComplaintLetter(id: string) {
  return loadComplaintDetail(id);
}

export type ComplaintListData = Awaited<ReturnType<typeof loadComplaintList>>;
export type ComplaintCreateData = Awaited<ReturnType<typeof loadComplaintCreate>>;
export type ComplaintDetailData = Awaited<ReturnType<typeof loadComplaintDetail>>;
