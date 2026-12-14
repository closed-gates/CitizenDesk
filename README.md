# CitizenDesk

**[Open CitizenDesk on Railway](https://citizendesk-production.up.railway.app/)**

CitizenDesk helps people in Bangladesh find out which documents a government service requires,
what it costs, where to go and what happens after they apply. It is a **CSE471 Group 4 course
project**. Application reviews happen within CitizenDesk, and payments use Stripe test mode.

For example, a citizen preparing a passport application can answer a few questions, save a
personalised checklist and upload the required documents. The checklist and form use the same
document rules. A change to an answer updates which uploads the application needs.

## Explore the app

[Sign in](https://citizendesk-production.up.railway.app/login) or
[create a citizen account](https://citizendesk-production.up.railway.app/signup).
Start in the [service directory](https://citizendesk-production.up.railway.app/directory)
to find a service and see what you need to apply.

| Task | Routes |
| --- | --- |
| Search for a service and check prerequisites | `/directory`, `/prerequisites` |
| Follow a walkthrough, prepare documents and get help with a form | `/walkthrough`, `/checklist`, `/form-guides`, `/faq`, `/help` |
| Estimate fees in BDT, review test payments and print receipts | `/fees`, `/fees/payments/[id]` |
| Save a draft, submit an application and read the decision | `/forms`, `/dashboard` |
| Find an office, manage a visit and track a queue token | `/offices`, `/appointments`, `/appointments/queue` |
| Store private documents, track expiry dates and manage reminders | `/vault`, `/documents`, `/notifications`, `/notifications/preferences` |
| Check suspicious contacts, report scams and print complaint letters | `/scam`, `/complaints` |

**Citizens** manage their own applications and private files. **Government employees** need
admin approval before they can review submissions at `/applications` or manage services and
forms at `/forms/manage` for their department. **Admins** approve employees and manage platform
data across departments. They can monitor applications but cannot approve or reject them.

Staff can review documents attached to authorised submissions. A citizen's encrypted vault
remains private. See the [access rules](AGENTS.md#access-rules-who-may-see-and-do-what) for details.

## Repository map

The app uses Next.js 16 App Router, React 19, TypeScript and Tailwind CSS 4.
Prisma 7 connects to Neon Postgres. Neon Auth manages sessions and Neon Object Storage
holds uploads in the private `citizen-vault` bucket.

| Location | Responsibility |
| --- | --- |
| [app/](app/) | Page routes, API handlers, layouts and [global styles](app/globals.css) |
| [controllers/](controllers/) | Page loaders and Server Actions that check sessions, roles and input |
| [models/](models/) | Database queries, business rules, permission helpers and unit tests |
| [views/](views/) | React screens and forms that render controller data and invoke actions |
| [lib/](lib/) | Database, auth, storage, encryption and external service clients |
| [prisma/](prisma/) | [Database schema](prisma/schema.prisma) and committed migrations |
| [functions/](functions/) | Scheduled cleanup of deleted vault documents, configured in [neon.ts](neon.ts) |
| [public/](public/) | Web app manifest and service worker |
| [scripts/](scripts/) | Database setup, schema promotion, demos and notification processing |
| [docs/](docs/) | Notification setup and design history |

To trace a request, start at the [checklist route](app/checklist/[slug]/page.tsx).
The [controller](controllers/checklist.ts) loads data using the [models](models/),
then the route passes it to the [view](views/checklist-view.tsx).
[Middleware](proxy.ts) redirects signed-out visitors on protected routes. Controllers
recheck permissions on the server, including for writes.

## Development commands

For contributors, see the [setup guide](AGENTS.md#first-time-setup). Use Neon `dev` for all
development, tests and demos. Check that `NEON_BRANCH=dev` in `.env.local` before every database command.

| Command | Purpose |
| --- | --- |
| `npm test` | Run the Node.js test suite in `models/` |
| `npm run typecheck` and `npm run lint` | Check TypeScript and ESLint, including MVC import boundaries |
| `npm run build` | Generate the Prisma client and build the Next.js app |
| `npm run db:migrate -- --name <change>` | Create and apply a migration on dev after editing the schema |
| `npm run make-admin -- <email>` | Promote an existing dev profile to admin |
| `npm run demo:queue` | Rebuild six sample visits for today's Dhaka date using the dev citizen and approved employee test accounts |
| `npm run demo:documents` | Create near-expiry documents and reminders for the account specified in the [demo script](scripts/demo-document-reminders.mjs) |

Work on a feature branch and run tests, type checking and linting before opening a pull request.
Commit new migrations with the feature. Leave committed migrations unchanged.

**Production** uses Neon `main`. After review and merge, the release maintainer runs
`npm run db:promote` from Git `main` with a clean `prisma/` directory and the local Neon link
still on `dev`. The [promotion script](scripts/promote-schema.mjs) applies committed migrations
without copying development rows or accounts. Never seed or run development migrations on production.

## Optional integrations

- **Office maps and directions** use `GEOAPIFY_API_KEY`.
- **English-to-Bangla translation** uses `LECTO_API_KEY`.
- **Email and reminders** use Resend and a scheduled notification job. See the
  [notification guide](docs/notifications-README.md) for sender, webhook and cron settings.
- **Stripe Checkout** uses test mode for BDT payments. CitizenDesk issues a printable receipt
  after a verified Stripe event confirms payment.

## Project references

Read the [product brief](PRODUCT.md), [design system](DESIGN.md) and
[collaborator guide](AGENTS.md) before contributing. CitizenDesk is released under the
[MIT License](LICENSE).
