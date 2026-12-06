// MODEL: department records and employee department assignments.
import { prisma } from "@/lib/db";
import { DEPARTMENTS, departmentDeletionBlocker, type DepartmentUsage } from "./departments";

export const listDepartments = () => prisma.department.findMany({ orderBy: { name: "asc" }, select: { name: true } }).then(rows => rows.map(row => row.name));
export const hasDepartment = (name: string) => prisma.department.findUnique({ where: { name }, select: { name: true } }).then(Boolean);

export async function addDepartment(name: string) {
  return prisma.department.create({ data: { name } });
}

export async function changeEmployeeDepartment(userId: string, department: string) {
  return prisma.profile.updateMany({ where: { userId, role: "GOV_EMPLOYEE" }, data: { department } });
}

export async function ensureDefaultDepartments() {
  await prisma.department.createMany({ data: DEPARTMENTS.map(name => ({ name })), skipDuplicates: true });
}

export async function departmentUsage(name: string): Promise<DepartmentUsage> {
  const [employees, forms, guides, offices] = await Promise.all([
    prisma.profile.count({ where: { role: "GOV_EMPLOYEE", department: name } }),
    prisma.serviceForm.count({ where: { department: name } }),
    prisma.walkthrough.count({ where: { department: name } }),
    prisma.office.count({ where: { department: name } }),
  ]);
  return { employees, forms, guides, offices };
}

export async function listDepartmentUsage() {
  const [departments, employees, forms, guides, offices] = await Promise.all([
    listDepartments(),
    prisma.profile.groupBy({ by: ["department"], where: { role: "GOV_EMPLOYEE" }, _count: true }),
    prisma.serviceForm.groupBy({ by: ["department"], _count: true }),
    prisma.walkthrough.groupBy({ by: ["department"], _count: true }),
    prisma.office.groupBy({ by: ["department"], _count: true }),
  ]);
  const countMap = (rows: { department: string | null; _count: number }[]) =>
    new Map(rows.filter((row): row is typeof row & { department: string } => row.department !== null).map(row => [row.department, row._count]));
  const employeeCounts = countMap(employees);
  const formCounts = countMap(forms);
  const guideCounts = countMap(guides);
  const officeCounts = countMap(offices);
  return departments.map(name => {
    const usage = {
      employees: employeeCounts.get(name) ?? 0,
      forms: formCounts.get(name) ?? 0,
      guides: guideCounts.get(name) ?? 0,
      offices: officeCounts.get(name) ?? 0,
    };
    return { name, ...usage, deletionBlocker: departmentDeletionBlocker(usage) };
  });
}

export async function deleteDepartment(name: string) {
  return prisma.$transaction(async tx => {
    const [employees, forms, guides, offices] = await Promise.all([
      tx.profile.count({ where: { role: "GOV_EMPLOYEE", department: name } }),
      tx.serviceForm.count({ where: { department: name } }),
      tx.walkthrough.count({ where: { department: name } }),
      tx.office.count({ where: { department: name } }),
    ]);
    if (departmentDeletionBlocker({ employees, forms, guides, offices })) return false;
    return (await tx.department.deleteMany({ where: { name } })).count === 1;
  });
}
