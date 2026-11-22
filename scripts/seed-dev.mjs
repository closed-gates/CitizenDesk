// Load the service listings into the Neon `dev` branch for testing.
//   npm run db:seed
// Refuses to run on any other branch: production gets its services from admins.
// Each service's checklist questions and documents are not stored here: they come from its
// application form in models/form-definitions.ts (matched by slug), with the sources named there.
import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local", quiet: true });
if (process.env.NEON_BRANCH !== "dev") {
  console.error(`Refusing to seed: .env.local points at Neon branch "${process.env.NEON_BRANCH}", not "dev".`);
  process.exit(1);
}

const services = [
  {
    slug: "e-passport",
    name: "e-Passport",
    category: "identity",
    summary: "Apply for a new Bangladesh e-Passport or re-issue an existing passport.",
    sourceUrl: "https://www.epassport.gov.bd",
  },
  {
    slug: "national-id",
    name: "National ID card (NID)",
    category: "identity",
    summary: "Register as a new voter and get your National ID card.",
    sourceUrl: "https://services.nidw.gov.bd",
  },
  {
    slug: "driving-licence",
    name: "Smart card driving licence",
    category: "transport",
    summary: "Apply for a learner licence and the smart card driving licence that follows it.",
    sourceUrl: "https://bsp.brta.gov.bd",
  },
];

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL_UNPOOLED?.replace("sslmode=require", "sslmode=verify-full"),
});
await client.connect();
try {
  for (const s of services) {
    await client.query(
      `INSERT INTO "Service" (id, slug, name, category, summary, "sourceUrl")
       VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5)
       ON CONFLICT (slug) DO UPDATE SET name = $2, category = $3, summary = $4, "sourceUrl" = $5`,
      [s.slug, s.name, s.category, s.summary, s.sourceUrl],
    );
    console.log(`${s.name}: listed`);
  }
} finally {
  await client.end();
}
