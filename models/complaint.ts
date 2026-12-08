// MODEL: Rights / Complaint Center. Scoped reads and writes for citizens, offices, and admins.
import { randomUUID } from "node:crypto";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { prisma } from "@/lib/db";
import { BUCKET, storage } from "@/lib/storage";
import { todayInDhaka } from "./application-workflow";
import {
  buildComplaintLetters,
  canTransitionComplaint,
  CATEGORY_LABELS,
  chooseComplaintRoute,
  formatComplaintReference,
  MAX_EVIDENCE_FILES,
  MAX_EVIDENCE_LINKS,
  STATUS_LABELS,
  validateComplaintInput,
  type ComplaintCategory,
  type ComplaintRoute,
  type ComplaintStatus,
} from "./scam-rules";
import { checkUpload, cleanFileName } from "./upload";

const LINK_SECONDS = 600;

async function nextReference() {
  const year = Number(todayInDhaka().slice(0, 4));
  const row = await prisma.$transaction(async (tx) => {
    const current = await tx.complaintSequence.upsert({
      where: { year },
      update: { last: { increment: 1 } },
      create: { year, last: 1 },
    });
    return current.last;
  });
  return formatComplaintReference(year, row);
}

export async function listMyComplaints(userId: string) {
  return prisma.complaint.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      reference: true,
      category: true,
      status: true,
      createdAt: true,
      incidentOn: true,
      route: true,
    },
  });
}

export async function listOfficeComplaints(department: string) {
  const offices = await prisma.office.findMany({ where: { department }, select: { id: true } });
  const ids = offices.map((office) => office.id);
  if (ids.length === 0) return [];
  return prisma.complaint.findMany({
    where: {
      routedOfficeId: { in: ids },
      route: { in: ["OFFICE", "DEPARTMENT_GRIEVANCE"] },
      status: { not: "WITHDRAWN" },
    },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      reference: true,
      category: true,
      status: true,
      createdAt: true,
      incidentOn: true,
      route: true,
      anonymous: true,
      userId: true,
    },
  });
}

export async function listAdminComplaints() {
  return prisma.complaint.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      reference: true,
      category: true,
      status: true,
      createdAt: true,
      incidentOn: true,
      route: true,
      anonymous: true,
      userId: true,
    },
  });
}

export async function countOfficeComplaints(department: string) {
  const offices = await prisma.office.findMany({ where: { department }, select: { id: true } });
  const ids = offices.map((office) => office.id);
  if (ids.length === 0) return 0;
  return prisma.complaint.count({
    where: {
      routedOfficeId: { in: ids },
      route: { in: ["OFFICE", "DEPARTMENT_GRIEVANCE"] },
      status: { in: ["SUBMITTED", "UNDER_REVIEW", "INFO_REQUESTED"] },
    },
  });
}

async function serviceName(slug: string | null) {
  if (!slug) return null;
  const service = await prisma.service.findUnique({ where: { slug }, select: { name: true } });
  return service?.name ?? slug;
}

export async function getComplaintForViewer(
  id: string,
  viewer: { userId: string; role: string; department: string | null; isAdmin: boolean },
) {
  const complaint = await prisma.complaint.findUnique({
    where: { id },
    include: {
      office: { select: { id: true, name: true, department: true } },
      routedOffice: { select: { id: true, name: true, department: true } },
      evidence: { orderBy: { createdAt: "asc" } },
      events: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!complaint) return null;

  const owner = complaint.userId === viewer.userId;
  const admin = viewer.isAdmin;
  const officeStaff =
    !!viewer.department &&
    !!complaint.routedOffice &&
    complaint.routedOffice.department === viewer.department &&
    (complaint.route === "OFFICE" || complaint.route === "DEPARTMENT_GRIEVANCE");

  if (!owner && !admin && !officeStaff) return null;

  const profile = await prisma.profile.findUnique({
    where: { userId: complaint.userId },
    select: { name: true, email: true, phone: true },
  });

  const evidence = await Promise.all(
    complaint.evidence.map(async (item) => {
      if (item.kind === "LINK") {
        return { id: item.id, kind: "LINK" as const, url: item.url, fileName: null, size: null, uploadedAt: item.createdAt, href: item.url };
      }
      if (!item.storageKey) {
        return { id: item.id, kind: "FILE" as const, url: null, fileName: item.fileName, size: item.size, uploadedAt: item.createdAt, href: null };
      }
      const href = await getSignedUrl(
        storage,
        new GetObjectCommand({
          Bucket: BUCKET,
          Key: item.storageKey,
          ResponseContentType: item.contentType ?? undefined,
          ResponseContentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(item.fileName ?? "evidence")}`,
        }),
        { expiresIn: LINK_SECONDS },
      );
      return { id: item.id, kind: "FILE" as const, url: null, fileName: item.fileName, size: item.size, uploadedAt: item.createdAt, href };
    }),
  );

  const showIdentity = admin || owner || !complaint.anonymous;

  return {
    id: complaint.id,
    reference: complaint.reference,
    category: complaint.category,
    categoryLabel: CATEGORY_LABELS[complaint.category],
    status: complaint.status,
    statusLabel: STATUS_LABELS[complaint.status],
    route: complaint.route,
    serviceSlug: complaint.serviceSlug,
    serviceName: await serviceName(complaint.serviceSlug),
    office: complaint.office,
    routedOffice: complaint.routedOffice,
    incidentOn: complaint.incidentOn.toISOString().slice(0, 10),
    description: complaint.description,
    amountCents: complaint.amountCents,
    anonymous: complaint.anonymous,
    letterEn: complaint.letterEn,
    letterBn: complaint.letterBn,
    statusNote: complaint.statusNote,
    createdAt: complaint.createdAt,
    evidence,
    events: complaint.events,
    citizen: showIdentity
      ? { name: profile?.name ?? "Citizen", email: profile?.email ?? "—", phone: profile?.phone ?? "—" }
      : { name: "Identity withheld", email: "—", phone: "—" },
    canCitizenAct: owner,
    canStaffAct: officeStaff || admin,
    isAdmin: admin,
  };
}

export async function createComplaint(input: {
  userId: string;
  citizenName: string;
  citizenEmail: string;
  category: string;
  serviceSlug: string | null;
  officeId: string | null;
  incidentOn: string;
  description: string;
  amount: string;
  anonymous: boolean;
  evidenceLinks: string[];
  files: { bytes: Uint8Array; fileName: string }[];
}) {
  const validated = validateComplaintInput({
    category: input.category,
    description: input.description,
    incidentOn: input.incidentOn,
    amount: input.amount,
    today: todayInDhaka(),
  });
  if (!validated.ok) return validated;

  const links = [...new Set(input.evidenceLinks.map((link) => link.trim()).filter(Boolean))];
  if (links.length > MAX_EVIDENCE_LINKS) return { ok: false as const, error: `You can attach at most ${MAX_EVIDENCE_LINKS} links.` };
  for (const link of links) {
    if (!/^https?:\/\//i.test(link) || link.length > 500) {
      return { ok: false as const, error: "Evidence links must be http(s) URLs under 500 characters." };
    }
  }
  if (input.files.length > MAX_EVIDENCE_FILES) {
    return { ok: false as const, error: `You can upload at most ${MAX_EVIDENCE_FILES} files.` };
  }

  const checkedFiles = [];
  for (const file of input.files) {
    const checked = checkUpload(file.bytes);
    if (!checked.ok) return checked;
    checkedFiles.push({ ...file, ...checked.data, fileName: cleanFileName(file.fileName) });
  }

  let office: { id: string; name: string; department: string } | null = null;
  if (input.officeId) {
    office = await prisma.office.findUnique({
      where: { id: input.officeId },
      select: { id: true, name: true, department: true },
    });
    if (!office) return { ok: false as const, error: "Choose a listed office, or leave the office blank." };
  }

  const department =
    office?.department ??
    (input.serviceSlug
      ? (await prisma.serviceForm.findUnique({ where: { slug: input.serviceSlug }, select: { department: true } }))?.department ?? null
      : null);
  const grievance = department
    ? await prisma.grievanceOffice.findUnique({ where: { department }, select: { officeId: true } })
    : null;

  const routing = chooseComplaintRoute({
    category: validated.data.category,
    officeId: office?.id ?? null,
    officeDepartment: office?.department ?? null,
    grievanceOfficeId: grievance?.officeId ?? null,
  });

  const reference = await nextReference();
  const serviceLabel = await serviceName(input.serviceSlug);
  const letters = buildComplaintLetters({
    reference,
    categoryLabel: CATEGORY_LABELS[validated.data.category],
    serviceName: serviceLabel,
    officeName: office?.name ?? null,
    incidentOn: validated.data.incidentOn,
    description: validated.data.description,
    amountCents: validated.data.amountCents,
    anonymous: input.anonymous,
    citizenName: input.citizenName,
    citizenEmail: input.citizenEmail,
    today: new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Asia/Dhaka" }).format(new Date()),
  });

  const complaint = await prisma.complaint.create({
    data: {
      reference,
      userId: input.userId,
      category: validated.data.category,
      serviceSlug: input.serviceSlug,
      officeId: office?.id ?? null,
      incidentOn: new Date(`${validated.data.incidentOn}T00:00:00Z`),
      description: validated.data.description,
      amountCents: validated.data.amountCents,
      anonymous: input.anonymous,
      route: routing.route,
      routedOfficeId: routing.routedOfficeId,
      letterEn: letters.en,
      letterBn: letters.bn,
      events: {
        create: {
          fromStatus: null,
          toStatus: "SUBMITTED",
          note: "Complaint submitted.",
          actorId: input.userId,
        },
      },
      evidence: {
        create: links.map((url) => ({ kind: "LINK", url })),
      },
    },
  });

  for (const file of checkedFiles) {
    const storageKey = `complaints/${complaint.id}/${randomUUID()}.${file.extension}`;
    await storage.send(
      new PutObjectCommand({ Bucket: BUCKET, Key: storageKey, Body: file.bytes, ContentType: file.contentType }),
    );
    await prisma.complaintEvidence.create({
      data: {
        complaintId: complaint.id,
        kind: "FILE",
        fileName: file.fileName,
        contentType: file.contentType,
        size: file.bytes.length,
        storageKey,
      },
    });
  }

  return {
    ok: true as const,
    id: complaint.id,
    reference,
    route: routing.route as ComplaintRoute,
  };
}

export async function transitionComplaint(input: {
  id: string;
  toStatus: ComplaintStatus;
  note: string;
  actorId: string;
  actor: "citizen" | "staff" | "admin";
}) {
  const complaint = await prisma.complaint.findUnique({ where: { id: input.id } });
  if (!complaint) return { ok: false as const, error: "That complaint was not found." };
  if (!canTransitionComplaint(complaint.status, input.toStatus, input.actor)) {
    return { ok: false as const, error: "That status change is not allowed from the current state." };
  }
  if (input.actor === "citizen" && complaint.userId !== input.actorId) {
    return { ok: false as const, error: "You can only withdraw your own complaint." };
  }
  const note = input.note.trim();
  if ((input.toStatus === "REJECTED" || input.toStatus === "INFO_REQUESTED") && note.length < 10) {
    return { ok: false as const, error: "Add a short note for the citizen (at least 10 characters)." };
  }
  if (note.length > 1000) return { ok: false as const, error: "Keep the note under 1,000 characters." };

  await prisma.$transaction([
    prisma.complaint.update({
      where: { id: complaint.id },
      data: { status: input.toStatus, statusNote: note },
    }),
    prisma.complaintEvent.create({
      data: {
        complaintId: complaint.id,
        fromStatus: complaint.status,
        toStatus: input.toStatus,
        note,
        actorId: input.actorId,
      },
    }),
  ]);

  return { ok: true as const, reference: complaint.reference, userId: complaint.userId, previous: complaint.status as ComplaintStatus };
}

export async function updateComplaintLetters(id: string, userId: string, letterEn: string, letterBn: string) {
  const en = letterEn.trim();
  const bn = letterBn.trim();
  if (en.length < 40 || bn.length < 20) return { ok: false as const, error: "Keep both letter versions filled in before saving." };
  if (en.length > 12000 || bn.length > 12000) return { ok: false as const, error: "Keep each letter under 12,000 characters." };
  const { count } = await prisma.complaint.updateMany({
    where: { id, userId, status: { in: ["SUBMITTED", "INFO_REQUESTED"] } },
    data: { letterEn: en, letterBn: bn },
  });
  if (count !== 1) return { ok: false as const, error: "The letter can only be edited while the complaint is still open." };
  return { ok: true as const };
}

export async function listGrievanceOffices() {
  return prisma.grievanceOffice.findMany({ orderBy: { department: "asc" } });
}

export async function setGrievanceOffice(department: string, officeId: string) {
  const office = await prisma.office.findUnique({ where: { id: officeId }, select: { id: true, department: true } });
  if (!office || office.department !== department) {
    return { ok: false as const, error: "Choose an office that belongs to that department." };
  }
  await prisma.grievanceOffice.upsert({
    where: { department },
    update: { officeId },
    create: { department, officeId },
  });
  return { ok: true as const };
}

export async function clearGrievanceOffice(department: string) {
  await prisma.grievanceOffice.deleteMany({ where: { department } });
}

export type { ComplaintCategory, ComplaintStatus, ComplaintRoute };
