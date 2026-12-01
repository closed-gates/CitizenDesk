// The government departments CitizenDesk routes applications to. An employee picks one at sign-up,
// and each form names the department that reviews it. Add a department here when adding a service.
// Import-free so `npm test` can run code that uses it.
export const DEPARTMENTS = [
  "Department of Immigration and Passports",
  "National Identity Registration Wing",
  "Bangladesh Road Transport Authority (BRTA)",
  "Registrar General, Births and Deaths",
  "National Board of Revenue (NBR)",
  "Directorate of Registration",
  "Assistant Commissioner (Land)",
  "Dhaka North City Corporation",
  "Registrar of Joint Stock Companies and Firms",
  "Chief Controller of Imports and Exports",
  "Directorate General of Drug Administration",
  "Bangladesh Education Boards",
  "Prime Minister's Education Assistance Trust",
  "Dhaka Electric Supply Company (DESCO)",
  "Titas Gas Transmission and Distribution",
  "Bangladesh Police",
  "Ministry of Foreign Affairs",
] as const;

export type Department = (typeof DEPARTMENTS)[number];
