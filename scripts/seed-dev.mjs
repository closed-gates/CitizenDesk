// Load the service listings into the Neon `dev` branch for testing.
//   npm run db:seed
// Refuses to run on any other branch: production gets its services from admins.
import { config } from "dotenv";
import { FORMS } from "../models/form-definitions.ts";
import { catalogTemplates } from "../models/catalog-templates.ts";
import { DEPARTMENTS } from "../models/departments.ts";
import pg from "pg";

config({ path: ".env.local", quiet: true });
if (process.env.NEON_BRANCH !== "dev") {
  console.error(`Refusing to seed: .env.local points at Neon branch "${process.env.NEON_BRANCH}", not "dev".`);
  process.exit(1);
}

// verifiedAt: date we last cross-checked against the official source.
// Use null for entries we have not verified yet.
const NOW = new Date("2026-11-01T00:00:00Z").toISOString();
const SIX_MONTHS_AGO = new Date("2026-05-01T00:00:00Z").toISOString();

/** @type {{ slug: string; name: string; category: string; agency: string; summary: string; sourceUrl: string; verifiedAt: string | null; sourceLinks: { label: string; url: string }[] }[]} */
const services = [
  // ---- IDENTITY ----
  {
    slug: "e-passport",
    name: "e-Passport",
    category: "identity",
    agency: "Department of Immigration and Passports",
    summary:
      "Apply for a new Bangladesh Machine Readable Passport (MRP) or Electronic Passport (e-Passport), or re-issue an existing one due to expiry, loss, damage or change of information. The e-Passport includes a biometric chip. First-time applicants must visit a passport office; renewals can be initiated online.",
    sourceUrl: "https://www.epassport.gov.bd",
    verifiedAt: NOW,
    sourceLinks: [
      { label: "Online application portal", url: "https://www.epassport.gov.bd" },
      { label: "Department of Immigration and Passports", url: "https://www.dip.gov.bd" },
      // TODO: Confirm direct fee schedule URL once dip.gov.bd stabilises
    ],
  },
  {
    slug: "national-id",
    name: "National ID card (NID)",
    category: "identity",
    agency: "Bangladesh Election Commission — NID Wing",
    summary:
      "Register as a voter and obtain your National Identity Card. The NID serves as the primary identity document for Bangladeshi citizens and is required for a wide range of government services. New registrations, corrections, smart card re-issuance and lost-card requests are all handled through the NID portal.",
    sourceUrl: "https://services.nidw.gov.bd",
    verifiedAt: NOW,
    sourceLinks: [
      { label: "NID services portal", url: "https://services.nidw.gov.bd" },
      { label: "NID Wing, Bangladesh Election Commission", url: "https://nidw.gov.bd" },
    ],
  },
  {
    slug: "birth-certificate",
    name: "Birth registration certificate",
    category: "identity",
    agency: "Registrar General, Births and Deaths",
    summary:
      "Register a birth and obtain the official birth registration certificate (BRC). Required for school enrolment, passport applications, NID registration and many other services. Applications can be filed online or at the relevant union parishad, municipality or city corporation office.",
    sourceUrl: "https://bdris.gov.bd",
    verifiedAt: NOW,
    sourceLinks: [
      { label: "Birth and Death Registration Information System", url: "https://bdris.gov.bd" },
    ],
  },

  // ---- TRANSPORT ----
  {
    slug: "driving-licence",
    name: "Smart card driving licence",
    category: "transport",
    agency: "Bangladesh Road Transport Authority (BRTA)",
    summary:
      "Apply for a learner's licence and, after passing the driving test, obtain the smart card driving licence. Covers motorcycles, light vehicles, heavy vehicles and professional licences. Applications, test bookings and renewals are handled through the BRTA portal.",
    sourceUrl: "https://bsp.brta.gov.bd",
    verifiedAt: NOW,
    sourceLinks: [
      { label: "BRTA services portal", url: "https://bsp.brta.gov.bd" },
      // TODO: Confirm main BRTA portal URL — brta.gov.bd had TLS issues at time of writing
    ],
  },
  {
    slug: "vehicle-registration",
    name: "Motor vehicle registration",
    category: "transport",
    agency: "Bangladesh Road Transport Authority (BRTA)",
    summary:
      "Register a new or imported motor vehicle and obtain the registration certificate (RC book) and number plate. The registration must be renewed annually. Fitness certificates and route permits for commercial vehicles are managed through the same system.",
    sourceUrl: "https://bsp.brta.gov.bd",
    verifiedAt: SIX_MONTHS_AGO,
    sourceLinks: [
      { label: "BRTA services portal", url: "https://bsp.brta.gov.bd" },
    ],
  },

  // ---- TAX ----
  {
    slug: "tin-certificate",
    name: "Tax Identification Number (TIN)",
    category: "tax",
    agency: "National Board of Revenue (NBR)",
    summary:
      "Obtain a Taxpayer's Identification Number (TIN), which is required to open a bank account, register a business, file income tax returns and many other transactions. TIN registration and certificate download are available online.",
    sourceUrl: "https://secure.incometax.gov.bd",
    verifiedAt: NOW,
    sourceLinks: [
      { label: "NBR income tax portal", url: "https://secure.incometax.gov.bd" },
      { label: "National Board of Revenue", url: "https://www.nbr.gov.bd" },
    ],
  },
  {
    slug: "income-tax-return",
    name: "Income tax return filing",
    category: "tax",
    agency: "National Board of Revenue (NBR)",
    summary:
      "File your annual income tax return online. Individuals with a TIN are required to file even if no tax is due. The NBR portal provides e-filing, acknowledgement slips and payment options.",
    sourceUrl: "https://etaxnbr.gov.bd",
    verifiedAt: NOW,
    sourceLinks: [
      { label: "e-Tax portal", url: "https://etaxnbr.gov.bd" },
      { label: "National Board of Revenue", url: "https://www.nbr.gov.bd" },
    ],
  },
  {
    slug: "vat-registration",
    name: "VAT registration (BIN)",
    category: "tax",
    agency: "National Board of Revenue (NBR)",
    summary:
      "Register for Value Added Tax and obtain a Business Identification Number (BIN). Required for businesses whose annual turnover exceeds the threshold. Online registration, VAT return filing and payment are managed through the iBAS++ and VAT portals.",
    sourceUrl: "https://vat.gov.bd",
    verifiedAt: null,
    sourceLinks: [
      { label: "NBR VAT portal", url: "https://vat.gov.bd" },
      // TODO: Verify that vat.gov.bd is the canonical portal URL
    ],
  },

  // ---- LAND ----
  {
    slug: "land-registration",
    name: "Land registration (deed)",
    category: "land",
    agency: "Directorate of Registration, Ministry of Law",
    summary:
      "Register the transfer of immovable property (land, flat, shop) with the Sub-Registrar office. The registration creates a legally recognised deed. Stamp duty and registration fees must be paid before the deed is accepted.",
    sourceUrl: "https://minlaw.gov.bd",
    verifiedAt: null,
    sourceLinks: [
      { label: "Ministry of Law, Justice and Parliamentary Affairs", url: "https://minlaw.gov.bd" },
      // TODO: Confirm direct sub-registry portal URL when available
    ],
  },
  {
    slug: "land-mutation",
    name: "Land mutation (namjari)",
    category: "land",
    agency: "Deputy Commissioner / AC Land",
    summary:
      "Transfer land records into your name after purchasing property or inheriting it. Mutation (namjari) updates the government records (khatian) so your name appears as the owner. Applications are filed at the AC Land office and tracked through the digital land management system.",
    sourceUrl: "https://land.gov.bd",
    verifiedAt: NOW,
    sourceLinks: [
      { label: "Ministry of Land", url: "https://land.gov.bd" },
      { label: "Digital land management", url: "https://dlrs.gov.bd" },
    ],
  },

  // ---- BUSINESS ----
  {
    slug: "trade-licence",
    name: "Trade licence",
    category: "business",
    agency: "City Corporation / Municipality / Union Parishad (All 8 Divisions)",
    summary:
      "Obtain a trade licence to operate a business legally. Required for all commercial establishments. The licence must be renewed annually. Applications are submitted to the local government body (City Corporation, Paurashava or Union Parishad) in whose area the business operates.",
    sourceUrl: "https://www.etradelicense.gov.bd/Default.aspx?lang=en",
    verifiedAt: null,
    sourceLinks: [
      { label: "e-Trade License portal", url: "https://www.etradelicense.gov.bd/Default.aspx?lang=en" },
    ],
  },
  {
    slug: "company-registration",
    name: "Company registration (RJSC)",
    category: "business",
    agency: "Registrar of Joint Stock Companies and Firms (RJSC)",
    summary:
      "Register a private limited company, public limited company, partnership firm or one-person company (OPC) with the Registrar of Joint Stock Companies and Firms. The process includes name clearance, digital submission of incorporation documents and the issuance of a Certificate of Incorporation.",
    sourceUrl: "https://app.roc.gov.bd/",
    verifiedAt: NOW,
    sourceLinks: [
      { label: "RJSC online registration", url: "https://app.roc.gov.bd/" },
    ],
  },
  {
    slug: "import-registration",
    name: "Import Registration Certificate (IRC)",
    category: "business",
    agency: "Office of the Chief Controller of Imports and Exports (CCI&E)",
    summary:
      "Obtain an Import Registration Certificate to legally import goods into Bangladesh. The certificate is renewed annually. Applications are filed with the CCI&E through licensed banks and the CCI&E portal.",
    sourceUrl: "https://ccie.gov.bd/",
    verifiedAt: null,
    sourceLinks: [
      { label: "CCI&E — Chief Controller of Imports and Exports", url: "https://ccie.gov.bd/" },
    ],
  },

  // ---- HEALTH ----
  {
    slug: "drug-licence",
    name: "Drug licence",
    category: "health",
    agency: "Directorate General of Drug Administration (DGDA)",
    summary:
      "Register a pharmacy, drug manufacturing unit or wholesale drug business and obtain the required licence from the Directorate General of Drug Administration. Licences must be renewed annually.",
    sourceUrl: "https://dgda.gov.bd/",
    verifiedAt: NOW,
    sourceLinks: [
      { label: "DGDA online services", url: "https://dgda.gov.bd/" },
    ],
  },

  // ---- EDUCATION ----
  {
    slug: "ssc-certificate",
    name: "SSC / HSC certificate (online copy)",
    category: "education",
    agency: "Bangladesh Education Board",
    summary:
      "Download an official copy of your Secondary School Certificate (SSC) or Higher Secondary Certificate (HSC) result sheet from the education board portal. Physical marksheets and testimonials are issued by the respective education board office.",
    sourceUrl: "https://www.educationboard.gov.bd",
    verifiedAt: NOW,
    sourceLinks: [
      { label: "Education Board Results portal", url: "https://www.educationboard.gov.bd" },
      { label: "SSC/HSC result archive", url: "https://eboardresults.com" },
      // TODO: eboardresults.com is not a .gov.bd domain — verify if this is official
    ],
  },
  {
    slug: "prime-ministers-scholarship",
    name: "Prime Minister's education scholarship",
    category: "education",
    agency: "Ministry of Primary and Mass Education",
    summary:
      "Apply for the Prime Minister's scholarship for talented students from low-income families. Covers primary, secondary and higher secondary levels. Applications are submitted through the school or college and processed by the Ministry.",
    sourceUrl: "https://mopme.gov.bd",
    verifiedAt: null,
    sourceLinks: [
      { label: "Ministry of Primary and Mass Education", url: "https://mopme.gov.bd" },
    ],
  },

  // ---- UTILITIES ----
  {
    slug: "electricity-connection",
    name: "New electricity connection",
    category: "utilities",
    agency: "BREB / DESCO (varies by area)",
    summary:
      "Apply for a new residential or commercial electricity connection from the relevant utility (BREB for rural areas, DESCO for Dhaka and others depending on location). The application requires a site inspection and payment of connection charges before the meter is installed.",
    sourceUrl: "https://reb.gov.bd/",
    verifiedAt: null,
    sourceLinks: [
      { label: "BREB (rural areas)", url: "https://reb.gov.bd/" },
      { label: "DESCO (General)", url: "https://desco.gov.bd/" },
      { label: "DESCO Prepaid", url: "https://prepaid.desco.org.bd/login" },
    ],
  },
  {
    slug: "gas-connection",
    name: "Natural gas connection",
    category: "utilities",
    agency: "Titas Gas / Bakhrabad Gas (varies by area)",
    summary:
      "Apply for a new domestic or commercial natural gas connection. Applications are submitted to the relevant gas distribution company for the area. New domestic connections are subject to availability and government policy.",
    sourceUrl: "https://www.titasgas.org.bd",
    verifiedAt: null,
    sourceLinks: [
      { label: "Titas Gas (Dhaka and central)", url: "https://www.titasgas.org.bd" },
      // TODO: Add Bakhrabad Gas URL when confirmed
    ],
  },

  // ---- LEGAL ----
  {
    slug: "police-clearance",
    name: "Police clearance certificate",
    category: "legal",
    agency: "Bangladesh Police",
    summary:
      "Obtain a police clearance certificate (PCC) confirming you have no criminal record. Required for immigration, job applications and foreign visa processing. Applications are submitted through the online portal and processed by the Special Branch of Bangladesh Police.",
    sourceUrl: "https://pcc.police.gov.bd",
    verifiedAt: NOW,
    sourceLinks: [
      { label: "Police clearance online portal", url: "https://pcc.police.gov.bd" },
      { label: "Bangladesh Police", url: "https://www.police.gov.bd" },
    ],
  },
  {
    slug: "document-attestation",
    name: "Document attestation (Ministry of Foreign Affairs)",
    category: "legal",
    agency: "Ministry of Foreign Affairs",
    summary:
      "Get your educational certificates, court documents or other official papers attested by the Ministry of Foreign Affairs for use abroad. Attestation confirms the authenticity of the issuing authority's signature. This is typically required before apostille or consular legalisation.",
    sourceUrl: "https://mofa.gov.bd/",
    verifiedAt: null,
    sourceLinks: [
      { label: "Ministry of Foreign Affairs", url: "https://mofa.gov.bd/" },
    ],
  },
];

const faqEntries = [
  { slug: "faq-what-is-citizendesk", question: "What is CitizenDesk?", answer: "CitizenDesk helps you understand government services by bringing together service requirements, document checklists, fee information, office details, and next steps. The relevant government agency remains responsible for processing applications and making decisions.", topic: "USING_CITIZENDESK", sortOrder: 10 },
  { slug: "faq-account-required", question: "Do I need an account to use CitizenDesk?", answer: "Yes. Sign in to use the site, save application progress, submit a question privately, and view replies linked to your account.", topic: "USING_CITIZENDESK", sortOrder: 20 },
  { slug: "faq-find-documents", question: "How do I find the documents I need?", answer: "Open the service you need and use its checklist. Some requirements depend on your answers, so review each item that applies to your situation and check the linked official source for the latest rules.", topic: "DOCUMENTS_AND_CHECKLISTS", sortOrder: 30 },
  { slug: "faq-service-fees", question: "Are the fees shown on CitizenDesk final?", answer: "Fee information and calculator results are guides. Government fees can change or depend on your circumstances. Confirm the amount with the relevant agency before paying.", topic: "FEES_AND_PAYMENTS", sortOrder: 40 },
  { slug: "faq-apply-for-service", question: "How do I apply for a government service?", answer: "Open the service page and follow its application steps. If CitizenDesk provides a form, you can complete it here; otherwise, use the official application link shown on the page.", topic: "APPLICATIONS_AND_REVIEWS", sortOrder: 50 },
  { slug: "faq-save-application", question: "Can I save an application and finish it later?", answer: "Yes. Save your form as a draft, then return to it from your account to continue. Review your answers and required documents before submitting it for review.", topic: "APPLICATIONS_AND_REVIEWS", sortOrder: 60 },
  { slug: "faq-track-application", question: "Where can I check my application status?", answer: "Sign in and open your dashboard or the application form to see its current status and any review instructions.", topic: "APPLICATIONS_AND_REVIEWS", sortOrder: 70 },
  { slug: "faq-office-visit", question: "Will I need to visit an office after applying?", answer: "Some services require an office visit to show original documents. Your application will say whether a visit is needed. If it is, use Appointments to choose a time or request a change.", topic: "APPOINTMENTS_AND_OFFICES", sortOrder: 80 },
  { slug: "faq-upload-documents", question: "Which file types can I upload?", answer: "For application documents, CitizenDesk accepts PDF, JPG, and PNG files up to 5 MB each. Check that each file is readable and matches the document requested by the service.", topic: "DOCUMENTS_AND_CHECKLISTS", sortOrder: 90 },
  { slug: "faq-bangla-language", question: "How do I read CitizenDesk in Bangla?", answer: "Use the language control at the top right of the site to switch between English and Bangla. The site translates content live; FAQ text is kept in English in the database.", topic: "USING_CITIZENDESK", sortOrder: 100 },
  { slug: "faq-private-question", question: "Can I ask a question that only the admin and I can see?", answer: "Yes. Use Ask your own question on the FAQ page while signed in. Your question and the admin's reply are shown with your account and are not part of the public FAQ list.", topic: "USING_CITIZENDESK", sortOrder: 110 },
  { slug: "faq-report-problem", question: "How do I report a problem or suspected scam?", answer: "Use the Complaints area to describe the issue and submit it to the relevant office. Scam Shield can also help you check a website, email, or phone number against the official information listed on CitizenDesk.", topic: "SCAM_SHIELD_AND_COMPLAINTS", sortOrder: 120 },
];
const client = new pg.Client({
  connectionString: process.env.DATABASE_URL_UNPOOLED?.replace("sslmode=require", "sslmode=verify-full"),
});
await client.connect();
try {
  await client.query("BEGIN");
  for (const department of DEPARTMENTS) {
    await client.query('INSERT INTO "Department" (name) VALUES ($1) ON CONFLICT (name) DO NOTHING', [department]);
  }
  const templates = new Map([...FORMS, ...catalogTemplates].map(form => [form.slug, form]));
  for (const s of services) {
    const form = templates.get(s.slug);
    if (!form) throw Error("Missing form for " + s.slug);
    const { slug, department, ...definition } = form;
    await client.query(
      `INSERT INTO "Service" (id, slug, name, category, summary, "sourceUrl", "verifiedAt", agency, "sourceLinks")
       VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (slug) DO NOTHING`,
      [slug, s.name, s.category, s.summary, s.sourceUrl, s.verifiedAt, s.agency, JSON.stringify(s.sourceLinks)],
    );
    const inserted = await client.query(
      `INSERT INTO "ServiceForm" (slug, department, definition) VALUES ($1, $2, $3)
       ON CONFLICT (slug) DO NOTHING`, [slug, department, JSON.stringify(definition)],
    );
    if (inserted.rowCount) await client.query(
      `UPDATE "Service" SET agency = $2, "sourceLinks" = $3 WHERE slug = $1 AND agency = ''`,
      [slug, s.agency, JSON.stringify(s.sourceLinks)],
    );
  }
  // Withdraw the legacy listing without erasing citizens' saved references.
  await client.query(`UPDATE "Service" SET archived = true WHERE slug = 'birth-death-medical-certificate'
    AND NOT EXISTS (SELECT 1 FROM "ServiceForm" WHERE slug = "Service".slug)`);

  // Seed initial official offices on dev (only if missing by id, so staff edits/deletions survive reseeding).
  const offices = [
    {
      id: "office-dip-agargaon",
      name: "Regional Passport Office, Agargaon",
      department: "Department of Immigration and Passports",
      serviceSlugs: ["e-passport"],
      address: "E-7, Agargaon, Sher-e-Bangla Nagar",
      city: "Dhaka",
      latitude: 23.7776,
      longitude: 90.3792,
      sourceUrl: "https://www.epassport.gov.bd",
    },
    {
      id: "office-dip-uttara",
      name: "Regional Passport Office, Uttara",
      department: "Department of Immigration and Passports",
      serviceSlugs: ["e-passport"],
      address: "Sector 12, Uttara",
      city: "Dhaka",
      latitude: 23.8759,
      longitude: 90.3795,
      sourceUrl: "https://www.epassport.gov.bd",
    },
    {
      id: "office-nid-agargaon",
      name: "Nirbachan Bhaban (NID Wing Headquarters)",
      department: "National Identity Registration Wing",
      serviceSlugs: ["national-id"],
      address: "Plot E-14/Z, Agargaon, Sher-e-Bangla Nagar",
      city: "Dhaka",
      latitude: 23.7784,
      longitude: 90.3806,
      sourceUrl: "https://services.nidw.gov.bd",
    },
    {
      id: "office-brta-mirpur",
      name: "BRTA Mirpur Circle-1 (Metro-1)",
      department: "Bangladesh Road Transport Authority (BRTA)",
      serviceSlugs: ["driving-licence", "vehicle-registration"],
      address: "Mirpur-13",
      city: "Dhaka",
      latitude: 23.8042,
      longitude: 90.3667,
      sourceUrl: "https://bsp.brta.gov.bd",
    },
    {
      id: "office-acland-dhanmondi",
      name: "Office of the Assistant Commissioner (Land), Dhanmondi",
      department: "Assistant Commissioner (Land)",
      serviceSlugs: ["land-mutation"],
      address: "Dhanmondi Revenue Circle",
      city: "Dhaka",
      latitude: 23.7465,
      longitude: 90.376,
      sourceUrl: "https://land.gov.bd",
    },
    {
      id: "office-acland-gulshan",
      name: "Office of the Assistant Commissioner (Land), Gulshan",
      department: "Assistant Commissioner (Land)",
      serviceSlugs: ["land-mutation"],
      address: "Gulshan Revenue Circle",
      city: "Dhaka",
      latitude: 23.7925,
      longitude: 90.4078,
      sourceUrl: "https://land.gov.bd",
    },
    {
      id: "office-reg-tejgaon",
      name: "Sub-Registry Office, Tejgaon",
      department: "Directorate of Registration",
      serviceSlugs: ["land-registration"],
      address: "Tejgaon Industrial Area",
      city: "Dhaka",
      latitude: 23.7605,
      longitude: 90.3995,
      sourceUrl: "https://dolil.gov.bd",
    },
    {
      id: "office-edu-dhaka",
      name: "Board of Intermediate and Secondary Education, Dhaka",
      department: "Bangladesh Education Boards",
      serviceSlugs: ["education-certificate"],
      address: "13-14 Joynag Road, Bakshibazar",
      city: "Dhaka",
      latitude: 23.7231,
      longitude: 90.3917,
      sourceUrl: "https://dhakaeducationboard.gov.bd",
    },
    {
      id: "office-nbr-hq",
      name: "National Board of Revenue (NBR) Headquarters",
      department: "National Board of Revenue (NBR)",
      serviceSlugs: ["income-tax", "tin-registration", "vat-registration"],
      address: "Segunbagicha",
      city: "Dhaka",
      latitude: 23.7337,
      longitude: 90.4089,
      sourceUrl: "https://nbr.gov.bd",
    },
    {
      id: "office-bdris-hq",
      name: "Office of the Registrar General, Birth & Death Registration",
      department: "Registrar General, Births and Deaths",
      serviceSlugs: ["birth-certificate"],
      address: "Paribahan Pool Bhaban, Secretariat Link Road",
      city: "Dhaka",
      latitude: 23.7294,
      longitude: 90.4063,
      sourceUrl: "https://bdris.gov.bd",
    },
    {
      id: "office-dncc-gulshan",
      name: "Dhaka North City Corporation (Nagar Bhaban)",
      department: "Dhaka North City Corporation",
      serviceSlugs: ["trade-licence"],
      address: "Plot 23-26, Road 46, Gulshan-2",
      city: "Dhaka",
      latitude: 23.7949,
      longitude: 90.4144,
      sourceUrl: "https://dncc.gov.bd",
    },
    {
      id: "office-rjsc-karwan",
      name: "Registrar of Joint Stock Companies and Firms (RJSC)",
      department: "Registrar of Joint Stock Companies and Firms",
      serviceSlugs: ["company-registration"],
      address: "TCB Bhaban, 1 Karwan Bazar",
      city: "Dhaka",
      latitude: 23.751,
      longitude: 90.3935,
      sourceUrl: "https://roc.gov.bd",
    },
    {
      id: "office-police-hq",
      name: "Bangladesh Police Headquarters",
      department: "Bangladesh Police",
      serviceSlugs: ["police-clearance"],
      address: "6 Phoenix Road, Fulbaria",
      city: "Dhaka",
      latitude: 23.7248,
      longitude: 90.4058,
      sourceUrl: "https://pcc.police.gov.bd",
    },
    {
      id: "office-mofa-hq",
      name: "Ministry of Foreign Affairs (Consular & Welfare Wing)",
      department: "Ministry of Foreign Affairs",
      serviceSlugs: ["document-attestation"],
      address: "Segunbagicha",
      city: "Dhaka",
      latitude: 23.7327,
      longitude: 90.4095,
      sourceUrl: "https://mofa.gov.bd/",
    },
  ];
  const standardHours = JSON.stringify({
    sun: "9:00 AM - 4:00 PM",
    mon: "9:00 AM - 4:00 PM",
    tue: "9:00 AM - 4:00 PM",
    wed: "9:00 AM - 4:00 PM",
    thu: "9:00 AM - 4:00 PM",
    fri: "Closed",
    sat: "Closed",
  });
  for (const o of offices) {
    await client.query(
      `INSERT INTO "Office" (id, name, department, "serviceSlugs", "handlesDepartmentServices", address, city, latitude, longitude, "weeklyHours", "holidayClosures", "sourceUrl", "verifiedAt", "updatedAt")
       VALUES ($1, $2, $3, $4, true, $5, $6, $7, $8, $9, 'Closed on Friday, Saturday, and public holidays.', $10, $11, NOW())
       ON CONFLICT (id) DO NOTHING`,
      [o.id, o.name, o.department, JSON.stringify(o.serviceSlugs), o.address, o.city, o.latitude, o.longitude, standardHours, o.sourceUrl, NOW],
    );
  }

  // Official .gov.bd domains for Scam Shield. Staff can edit these in /scam/manage; reseeding does not overwrite edits.
  const officialDomains = [
    ["epassport.gov.bd", false, "Department of Immigration and Passports", "e-passport"],
    ["dip.gov.bd", true, "Department of Immigration and Passports", "e-passport"],
    ["services.nidw.gov.bd", false, "National Identity Registration Wing", "national-id"],
    ["nidw.gov.bd", true, "National Identity Registration Wing", "national-id"],
    ["brta.gov.bd", true, "Bangladesh Road Transport Authority (BRTA)", "driving-licence"],
    ["bdris.gov.bd", true, "Registrar General, Births and Deaths", "birth-certificate"],
    ["bangladesh.gov.bd", true, "Cabinet Division", null],
    ["forms.gov.bd", false, "Cabinet Division", null],
    ["mofa.gov.bd", true, "Ministry of Foreign Affairs", null],
    ["nbr.gov.bd", true, "National Board of Revenue", null],
    ["etin.gov.bd", false, "National Board of Revenue", null],
    ["bbs.gov.bd", true, "Bangladesh Bureau of Statistics", null],
    ["police.gov.bd", true, "Bangladesh Police", null],
    ["passport.gov.bd", false, "Department of Immigration and Passports", "e-passport"],
    ["ecs.gov.bd", true, "Election Commission Bangladesh", "national-id"],
    ["land.gov.bd", true, "Ministry of Land", null],
    ["mutation.land.gov.bd", false, "Ministry of Land", null],
    ["rjsc.gov.bd", true, "Registrar of Joint Stock Companies and Firms", null],
    ["du.gov.bd", true, "University Grants Commission", null],
    ["ugc.gov.bd", true, "University Grants Commission", null],
  ];
  for (const [domain, includesSubdomains, department, serviceSlug] of officialDomains) {
    await client.query(
      `INSERT INTO "OfficialDomain" (id, domain, "includesSubdomains", department, "serviceSlug", "lastVerifiedAt", notes, "createdAt", "updatedAt")
       VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, '', NOW(), NOW())
       ON CONFLICT (domain) DO NOTHING`,
      [domain, includesSubdomains, department, serviceSlug, NOW],
    );
  }
  const officialContacts = [
    ["EMAIL", "info@dip.gov.bd", "Department of Immigration and Passports", "e-passport", "DIP information"],
    ["EMAIL", "support@epassport.gov.bd", "Department of Immigration and Passports", "e-passport", "e-Passport support"],
    ["PHONE", "88029655000", "Department of Immigration and Passports", "e-passport", "DIP hotline"],
    ["EMAIL", "info@brta.gov.bd", "Bangladesh Road Transport Authority (BRTA)", "driving-licence", "BRTA information"],
  ];
  for (const [kind, value, department, serviceSlug, label] of officialContacts) {
    await client.query(
      `INSERT INTO "OfficialContact" (id, kind, value, department, "serviceSlug", label, "lastVerifiedAt", "createdAt", "updatedAt")
       VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, NOW(), NOW())
       ON CONFLICT (kind, value) DO NOTHING`,
      [kind, value, department, serviceSlug, label, NOW],
    );
  }

  for (const faq of faqEntries) {
    await client.query(
      'INSERT INTO "FaqEntry" ("id", "slug", "question", "answer", "topic", "status", "sortOrder", "createdAt", "updatedAt")\n       VALUES (gen_random_uuid()::text, $1, $2, $3, $4::"FaqTopic", $5::"ContentStatus", $6, NOW(), NOW())\n       ON CONFLICT ("slug") DO NOTHING',
      [faq.slug, faq.question, faq.answer, faq.topic, "PUBLISHED", faq.sortOrder],
    );
  }
  await client.query(
    'UPDATE "FaqEntry" SET "answer" = $1, "updatedAt" = NOW() WHERE "slug" = $2 AND "answer" = $3',
    [
      "Use the language control at the top right of the site to switch between English and Bangla. The site translates content live; FAQ text is kept in English in the database.",
      "faq-bangla-language",
      "Use the English · বাংলা control at the top right of the site to switch the page language. The site translates content live; FAQ text is kept in English in the database.",
    ],
  );
  await client.query("COMMIT");
  console.log(`Checked ${services.length} service and form pairs, ${offices.length} offices, and ${officialDomains.length} official domains.`);
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
