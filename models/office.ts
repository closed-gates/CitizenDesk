// MODEL: government offices for the Office Locator & Routing system.
// Every management query and write enforces department scoping in this layer.

import { prisma } from "@/lib/db";
import type { Department } from "./departments";
import { parseClosedDates, parseWeeklyHours, type OfficeInput, type WeeklyHours } from "./office-rules";

export type OfficeRecord = {
  id: string;
  name: string;
  department: Department;
  serviceSlugs: string[];
  handlesDepartmentServices: boolean;
  address: string;
  city: string;
  phone: string;
  email: string;
  website: string;
  latitude: number | null;
  longitude: number | null;
  weeklyHours: WeeklyHours;
  holidayClosures: string;
  closedDates: string[];
  slotCapacity: number;
  sourceUrl: string;
  verifiedAt: Date | null;
  updatedAt: Date;
};

export type LocatorServiceOption = {
  slug: string;
  name: string;
  category: string;
  department: string;
};

function parseSlugs(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((v): v is string => typeof v === "string" && v.trim().length > 0))];
}

function toRecord(row: {
  id: string;
  name: string;
  department: string;
  serviceSlugs: unknown;
  handlesDepartmentServices: boolean;
  address: string;
  city: string;
  phone: string;
  email: string;
  website: string;
  latitude: number | null;
  longitude: number | null;
  weeklyHours: unknown;
  holidayClosures: string;
  closedDates: unknown;
  slotCapacity: number;
  sourceUrl: string;
  verifiedAt: Date | null;
  updatedAt: Date;
}): OfficeRecord {
  return {
    id: row.id,
    name: row.name,
    department: row.department as Department,
    serviceSlugs: parseSlugs(row.serviceSlugs),
    handlesDepartmentServices: row.handlesDepartmentServices,
    address: row.address,
    city: row.city,
    phone: row.phone,
    email: row.email,
    website: row.website,
    latitude: row.latitude,
    longitude: row.longitude,
    weeklyHours: parseWeeklyHours(row.weeklyHours),
    holidayClosures: row.holidayClosures,
    closedDates: parseClosedDates(row.closedDates),
    slotCapacity: row.slotCapacity,
    sourceUrl: row.sourceUrl,
    verifiedAt: row.verifiedAt,
    updatedAt: row.updatedAt,
  };
}

export async function listLocatorServices(): Promise<LocatorServiceOption[]> {
  const rows = await prisma.service.findMany({
    where: { archived: false, form: { isNot: null } },
    orderBy: { name: "asc" },
    select: {
      slug: true,
      name: true,
      category: true,
      form: { select: { department: true } },
    },
  });
  return rows
    .filter((r) => r.form !== null)
    .map((r) => ({ slug: r.slug, name: r.name, category: r.category, department: r.form!.department }));
}

export async function listAllOffices(): Promise<OfficeRecord[]> {
  const rows = await prisma.office.findMany({ orderBy: { name: "asc" } });
  return rows.map(toRecord);
}

export async function listOfficesForService(serviceSlug: string, serviceDepartment: string): Promise<OfficeRecord[]> {
  const rows = await prisma.office.findMany({
    where: { department: serviceDepartment },
    orderBy: { name: "asc" },
  });
  return rows
    .map(toRecord)
    .filter((office) => office.serviceSlugs.includes(serviceSlug) || office.handlesDepartmentServices);
}

export async function findOfficeById(id: string): Promise<OfficeRecord | null> {
  const row = await prisma.office.findUnique({ where: { id } });
  return row ? toRecord(row) : null;
}

// Management queries: scope === undefined is denied, null = all departments (admin), string = one department.
export async function listManagedOffices(scope: string | null | undefined): Promise<OfficeRecord[]> {
  if (scope === undefined) return [];
  const rows = await prisma.office.findMany({
    where: scope === null ? undefined : { department: scope },
    orderBy: [{ department: "asc" }, { name: "asc" }],
  });
  return rows.map(toRecord);
}

export async function getManagedOffice(id: string, scope: string | null | undefined): Promise<OfficeRecord | null> {
  if (scope === undefined) return null;
  const row = await prisma.office.findFirst({
    where: scope === null ? { id } : { id, department: scope },
  });
  return row ? toRecord(row) : null;
}

export async function listServicesForOfficeForm(scope: string | null | undefined): Promise<LocatorServiceOption[]> {
  if (scope === undefined) return [];
  const rows = await prisma.service.findMany({
    where: {
      archived: false,
      form: scope === null ? { isNot: null } : { is: { department: scope } },
    },
    orderBy: { name: "asc" },
    select: {
      slug: true,
      name: true,
      category: true,
      form: { select: { department: true } },
    },
  });
  return rows
    .filter((r) => r.form !== null)
    .map((r) => ({ slug: r.slug, name: r.name, category: r.category, department: r.form!.department }));
}

export async function saveManagedOffice(
  input: OfficeInput,
  officeId: string | null,
  scope: string | null | undefined,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (scope === undefined) return { ok: false, error: "You do not have permission to manage offices." };
  if (scope !== null && scope !== input.department) {
    return { ok: false, error: "You can only manage offices in your own department." };
  }

  const data = {
    name: input.name,
    department: input.department,
    handlesDepartmentServices: input.handlesDepartmentServices,
    serviceSlugs: input.serviceSlugs,
    address: input.address,
    city: input.city,
    phone: input.phone,
    email: input.email,
    website: input.website,
    latitude: input.latitude,
    longitude: input.longitude,
    weeklyHours: input.weeklyHours,
    holidayClosures: input.holidayClosures,
    closedDates: input.closedDates,
    slotCapacity: input.slotCapacity,
    sourceUrl: input.sourceUrl,
    verifiedAt: input.verifiedAt ? new Date(input.verifiedAt) : null,
  };

  if (!officeId) {
    const created = await prisma.office.create({ data });
    return { ok: true, id: created.id };
  }

  const result = await prisma.office.updateMany({
    where: scope === null ? { id: officeId } : { id: officeId, department: scope },
    data,
  });
  if (result.count === 0) {
    return { ok: false, error: "Office not found in your department." };
  }
  return { ok: true, id: officeId };
}

export async function deleteManagedOffice(
  officeId: string,
  scope: string | null | undefined,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (scope === undefined) return { ok: false, error: "You do not have permission to delete offices." };
  const result = await prisma.office.deleteMany({
    where: scope === null ? { id: officeId } : { id: officeId, department: scope },
  });
  if (result.count === 0) {
    return { ok: false, error: "Office not found in your department." };
  }
  return { ok: true };
}
