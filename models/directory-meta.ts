// Static metadata (responsible agency & extra official source links) keyed by service slug.
// Keeps the directory compatible with the existing NeonDB `Service` table without schema changes.

export type SourceLinkItem = { id: string; label: string; url: string; domain: string };

type ServiceMeta = {
  agency: string;
  sourceLinks: { label: string; url: string }[];
};

const SERVICE_META: Record<string, ServiceMeta> = {
  "e-passport": {
    agency: "Department of Immigration and Passports",
    sourceLinks: [
      { label: "Online application portal", url: "https://www.epassport.gov.bd" },
    ],
  },
  "national-id": {
    agency: "Bangladesh Election Commission — NID Wing",
    sourceLinks: [
      { label: "NID services portal", url: "https://services.nidw.gov.bd" },
    ],
  },
  "birth-certificate": {
    agency: "Registrar General, Births and Deaths",
    sourceLinks: [
      { label: "Birth and Death Registration Information System", url: "https://bdris.gov.bd" },
    ],
  },
  "driving-licence": {
    agency: "Bangladesh Road Transport Authority (BRTA)",
    sourceLinks: [
      { label: "BRTA services portal", url: "https://bsp.brta.gov.bd" },
    ],
  },
  "vehicle-registration": {
    agency: "Bangladesh Road Transport Authority (BRTA)",
    sourceLinks: [
      { label: "BRTA services portal", url: "https://bsp.brta.gov.bd" },
    ],
  },
  "tin-certificate": {
    agency: "National Board of Revenue (NBR)",
    sourceLinks: [
      { label: "NBR income tax portal", url: "https://secure.incometax.gov.bd" },
      { label: "National Board of Revenue", url: "https://www.nbr.gov.bd" },
    ],
  },
  "income-tax-return": {
    agency: "National Board of Revenue (NBR)",
    sourceLinks: [
      { label: "e-Tax portal", url: "https://etaxnbr.gov.bd" },
      { label: "National Board of Revenue", url: "https://www.nbr.gov.bd" },
    ],
  },
  "vat-registration": {
    agency: "National Board of Revenue (NBR)",
    sourceLinks: [
      { label: "NBR VAT portal", url: "https://vat.gov.bd" },
    ],
  },
  "land-registration": {
    agency: "Directorate of Registration, Ministry of Law",
    sourceLinks: [
      { label: "Ministry of Law, Justice and Parliamentary Affairs", url: "https://minlaw.gov.bd" },
    ],
  },
  "land-mutation": {
    agency: "Deputy Commissioner / AC Land",
    sourceLinks: [
      { label: "Ministry of Land", url: "https://land.gov.bd" },
      { label: "Digital land management", url: "https://dlrs.gov.bd" },
    ],
  },
  "trade-licence": {
    agency: "City Corporation / Municipality / Union Parishad (All 8 Divisions)",
    sourceLinks: [
      { label: "e-Trade License portal", url: "https://www.etradelicense.gov.bd/Default.aspx?lang=en" },
    ],
  },
  "company-registration": {
    agency: "Registrar of Joint Stock Companies and Firms (RJSC)",
    sourceLinks: [
      { label: "RJSC online registration", url: "https://app.roc.gov.bd/" },
    ],
  },
  "import-registration": {
    agency: "Office of the Chief Controller of Imports and Exports (CCI&E)",
    sourceLinks: [
      { label: "CCI&E — Chief Controller of Imports and Exports", url: "https://ccie.gov.bd/" },
    ],
  },
  "birth-death-medical-certificate": {
    agency: "Directorate General of Health Services (DGHS)",
    sourceLinks: [
      { label: "Directorate General of Health Services", url: "https://dghs.gov.bd" },
    ],
  },
  "drug-licence": {
    agency: "Directorate General of Drug Administration (DGDA)",
    sourceLinks: [
      { label: "DGDA online services", url: "https://dgda.gov.bd/" },
    ],
  },
  "ssc-certificate": {
    agency: "Bangladesh Education Board",
    sourceLinks: [
      { label: "Education Board Results portal", url: "https://www.educationboard.gov.bd" },
      { label: "SSC/HSC result archive", url: "https://eboardresults.com" },
    ],
  },
  "prime-ministers-scholarship": {
    agency: "Ministry of Primary and Mass Education",
    sourceLinks: [
      { label: "Ministry of Primary and Mass Education", url: "https://mopme.gov.bd" },
    ],
  },
  "electricity-connection": {
    agency: "BREB / DESCO (varies by area)",
    sourceLinks: [
      { label: "BREB (rural areas)", url: "https://reb.gov.bd/" },
      { label: "DESCO (General)", url: "https://desco.gov.bd/" },
      { label: "DESCO Prepaid", url: "https://prepaid.desco.org.bd/login" },
    ],
  },
  "gas-connection": {
    agency: "Titas Gas / Bakhrabad Gas (varies by area)",
    sourceLinks: [
      { label: "Titas Gas (Dhaka and central)", url: "https://www.titasgas.org.bd" },
    ],
  },
  "police-clearance": {
    agency: "Bangladesh Police",
    sourceLinks: [
      { label: "Police clearance online portal", url: "https://pcc.police.gov.bd" },
      { label: "Bangladesh Police", url: "https://www.police.gov.bd" },
    ],
  },
  "document-attestation": {
    agency: "Ministry of Foreign Affairs",
    sourceLinks: [
      { label: "Ministry of Foreign Affairs", url: "https://mofa.gov.bd/" },
    ],
  },
};

function toDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function getAgencyForSlug(slug: string): string {
  return SERVICE_META[slug]?.agency ?? "Government of Bangladesh";
}

export function getSourceLinksForSlug(slug: string, fallbackUrl: string): SourceLinkItem[] {
  const links = SERVICE_META[slug]?.sourceLinks ?? [{ label: "Official portal", url: fallbackUrl }];
  return links.map((link, idx) => ({
    id: `${slug}-${idx}`,
    label: link.label,
    url: link.url,
    domain: toDomain(link.url),
  }));
}
