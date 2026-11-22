// Load SAMPLE services and document checklists into the Neon `dev` branch for testing.
//   npm run db:seed
// Refuses to run on any other branch: production starts empty and gets real, verified data
// from admins. The requirements below are sample data written for development, not checked
// against the official sources, which is why verifiedAt stays null.
import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local", quiet: true });
if (process.env.NEON_BRANCH !== "dev") {
  console.error(`Refusing to seed: .env.local points at Neon branch "${process.env.NEON_BRANCH}", not "dev".`);
  process.exit(1);
}

const options = (...pairs) => pairs.map(([value, label]) => ({ value, label }));
const applicationType = {
  key: "applicationType",
  label: "Is this a new application or a renewal?",
  options: options(["new", "New application"], ["renewal", "Renewal"]),
};

const services = [
  {
    slug: "e-passport",
    name: "e-Passport",
    category: "identity",
    summary: "Apply for a new Bangladesh e-Passport or renew an existing passport.",
    sourceUrl: "https://www.epassport.gov.bd",
    questions: [
      applicationType,
      {
        key: "ageGroup",
        label: "How old is the applicant?",
        options: options(["under18", "Under 18"], ["18to64", "18 to 64"], ["65plus", "65 or older"]),
      },
      {
        key: "maritalStatus",
        label: "What is the applicant's marital status?",
        options: options(["single", "Single"], ["married", "Married"], ["divorced_widowed", "Divorced or widowed"]),
      },
    ],
    requirements: [
      ["Printed application summary", "Printed from the e-Passport portal after you submit the form", {}],
      ["Payment slip", "Bank slip or online payment confirmation for the passport fee", {}],
      ["National ID card", "Original and one photocopy", { ageGroup: ["18to64", "65plus"] }],
      ["Online birth registration certificate", "English version, original and one photocopy", { ageGroup: ["under18"] }],
      ["Parents' National ID cards", "One photocopy of each parent's NID", { ageGroup: ["under18"] }],
      ["Previous passport", "Original and a photocopy of the data page", { applicationType: ["renewal"] }],
      ["Marriage certificate", "Attested copy, if your spouse's name is to be added", { maritalStatus: ["married"] }],
      [
        "Divorce deed or spouse's death certificate",
        "Attested copy, if your spouse's name is to be changed or removed",
        { maritalStatus: ["divorced_widowed"] },
      ],
    ],
  },
  {
    slug: "national-id",
    name: "National ID card (NID)",
    category: "identity",
    summary: "Register for a new National ID card, correct details on your card, or replace a lost one.",
    sourceUrl: "https://services.nidw.gov.bd",
    questions: [
      {
        key: "requestType",
        label: "What do you need?",
        options: options(["new", "New registration"], ["correction", "Correct my details"], ["lost", "Replace a lost card"]),
      },
      {
        key: "maritalStatus",
        label: "Are you married?",
        options: options(["single", "No"], ["married", "Yes"]),
      },
    ],
    requirements: [
      ["Online birth registration certificate", "Original and one photocopy", { requestType: ["new"] }],
      ["SSC or equivalent certificate", "Photocopy, if you have one", { requestType: ["new"] }],
      ["Parents' National ID cards", "One photocopy of each parent's NID", { requestType: ["new"] }],
      ["Proof of address", "Utility bill or holding tax receipt, photocopy", { requestType: ["new"] }],
      ["Citizenship certificate", "From your union parishad or city corporation ward", { requestType: ["new"] }],
      [
        "Marriage certificate",
        "Attested copy, to record your spouse's name",
        { requestType: ["new", "correction"], maritalStatus: ["married"] },
      ],
      ["Current National ID card", "Photocopy", { requestType: ["correction", "lost"] }],
      [
        "Proof of the correct details",
        "Attested copies of documents showing the right information, such as your SSC certificate or passport",
        { requestType: ["correction"] },
      ],
      ["General diary (GD) copy", "From your local police station, reporting the card lost", { requestType: ["lost"] }],
      ["Payment receipt", "Fee for correction or reissue, paid online", { requestType: ["correction", "lost"] }],
    ],
  },
  {
    slug: "driving-licence",
    name: "Smart card driving licence",
    category: "transport",
    summary: "Get a new driving licence after your learner period, or renew an expired one.",
    sourceUrl: "https://brta.gov.bd",
    questions: [
      applicationType,
      {
        key: "licenceType",
        label: "Which licence do you need?",
        options: options(["non_professional", "Non-professional (private car, motorcycle)"], ["professional", "Professional"]),
      },
    ],
    requirements: [
      ["Learner licence", "Original", { applicationType: ["new"] }],
      ["Previous driving licence", "Original and one photocopy", { applicationType: ["renewal"] }],
      ["National ID card", "One photocopy", {}],
      ["Medical certificate", "Signed by a registered MBBS doctor on the BRTA form", {}],
      ["Passport-size photos", "Two recent colour photos", {}],
      ["Police clearance certificate", "Original", { licenceType: ["professional"] }],
      ["Payment receipt", "Licence and card fee paid at a listed bank or online", {}],
    ],
  },
];

const client = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED?.replace("sslmode=require", "sslmode=verify-full") });
await client.connect();
try {
  await client.query("BEGIN");
  for (const s of services) {
    // Matches Prisma's generated ids closely enough for dev data.
    const { rows } = await client.query(
      `INSERT INTO "Service" (id, slug, name, category, summary, "sourceUrl", questions)
       VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6)
       ON CONFLICT (slug) DO UPDATE SET name = $2, category = $3, summary = $4, "sourceUrl" = $5, questions = $6
       RETURNING id`,
      [s.slug, s.name, s.category, s.summary, s.sourceUrl, JSON.stringify(s.questions)],
    );
    const serviceId = rows[0].id;
    await client.query(`DELETE FROM "DocumentRequirement" WHERE "serviceId" = $1`, [serviceId]);
    for (const [i, [name, detail, when]] of s.requirements.entries()) {
      await client.query(
        `INSERT INTO "DocumentRequirement" (id, "serviceId", name, detail, "when", "sortOrder")
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5)`,
        [serviceId, name, detail, JSON.stringify(when), i],
      );
    }
    console.log(`${s.name}: ${s.requirements.length} requirements`);
  }
  await client.query("COMMIT");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
