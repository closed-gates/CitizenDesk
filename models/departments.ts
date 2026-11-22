// The government departments CitizenDesk routes applications to. An employee picks one at sign-up,
// and each form names the department that reviews it. Add a department here when adding a service.
// Import-free so `npm test` can run code that uses it.
export const DEPARTMENTS = [
  "Department of Immigration and Passports",
  "National Identity Registration Wing",
  "Bangladesh Road Transport Authority (BRTA)",
] as const;

export type Department = (typeof DEPARTMENTS)[number];
