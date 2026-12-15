# CitizenDesk

> **Government services, without the guesswork.**

[Open the live CitizenDesk website](https://citizendesk-af2g.onrender.com)

CitizenDesk is a web guide to government services in Bangladesh. It brings service information,
document requirements, fees, offices, applications, and next steps into one place—so people can
spend less time searching across agency websites, making repeat trips, or relying on middlemen to
understand what to do.

## One guide. Four important answers.

For any service, CitizenDesk aims to help answer:

1. **What do I need?** Build a document checklist that reflects the citizen's answers.
2. **What will it cost?** See itemized fees based on published service schedules.
3. **Where do I go?** Find relevant offices and plan a visit.
4. **What happens next?** Follow application steps, appointments, and service updates.

The goal is practical, plain-language guidance with links to the sources behind service details.
CitizenDesk is a student project, not an official government website. Always confirm important
requirements with the issuing agency.

## What you can do

- **Explore services:** Browse the service directory, search for a service, and follow step-by-step
  guides.
- **Prepare your documents:** Generate a personalized checklist from a service form's questions
  and document rules.
- **Understand fees:** Calculate an estimate from service fee schedules and keep saved estimates.
- **Prepare and submit applications:** Fill in service forms, save drafts, upload required
  documents, submit for review, and read review updates.
- **Plan office visits:** Find offices, book or request a new appointment time, and track a visit
  through the office queue.
- **Keep track of your work:** Use the dashboard for saved checklists, applications, appointments,
  complaints, and notifications.
- **Check suspicious websites:** Compare a site with the official-domain list and report suspected
  scams.
- **Get help and raise concerns:** Read FAQs and form guides, or file and follow a complaint.
- **Manage service information:** Approved government employees maintain their department's
  services and forms; admins manage platform-wide information and employee approvals.

The interface offers English and Bangla language options. Access to private information is
role-based: citizens see their own records, and employee access is limited to authorized
department workflows.

## Live demo

The Render site is a demonstration deployment connected to Neon’s **`dev`** branch. Please use
test information only—do not submit real identity details, private documents, or other sensitive
personal data. Accounts and data on this deployment are separate from production.

Government employee accounts require admin approval. Admin accounts cannot be created through
public sign-up.

## Technology

- Next.js 16, React 19, and TypeScript
- Tailwind CSS
- Neon PostgreSQL and Managed Better Auth
- Prisma ORM
- Private Neon Object Storage for uploaded documents
- Stripe test-mode checkout for local payment-flow testing

## Run locally

You need Node.js 22 or newer and access to the CitizenDesk Neon project.

```bash
npm install
npx neon login
npx neon link --project-id wild-waterfall-04559984 --branch dev -y
npm run dev
```

The Neon link command writes branch-specific connection settings to `.env.local`. Add the
secrets listed in `.env.example` when needed. Never commit `.env.local` or share its contents.

Useful checks:

```bash
npm test
npm run typecheck
npm run lint
```

## Test fee payments locally

The optional Stripe integration is for test-mode review. Configure `STRIPE_SECRET_KEY`,
`STRIPE_WEBHOOK_SECRET`, and `STRIPE_APP_URL` in `.env.local`, then start a local webhook listener:

```bash
stripe login
stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired --forward-to http://localhost:3000/api/payments/stripe/webhook
```

Set `STRIPE_WEBHOOK_SECRET` to the signing secret printed by Stripe CLI, then restart
`npm run dev`. As a citizen, open `/fees`, calculate a positive BDT estimate for a service with a
fee schedule, and choose **Pay fees with Stripe (test)**. Use Stripe's test card
`4242 4242 4242 4242` with a future expiry and any valid-format CVC. A verified test payment
appears as **Confirmed** and offers a printable receipt. To test cancellation, return from Checkout
without paying and resume the existing open Checkout session from the estimate.

The amount always comes from the database fee schedule. Only verified Stripe events update a
payment or issue a receipt.

## Project references

- [Product summary](./PRODUCT.md)
- [Design system](./DESIGN.md)
