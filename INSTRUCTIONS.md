# CitizenDesk: workflow for collaborators

Read this file before changing anything. It is the single source of truth for how the four of us work on this repo.
CitizenDesk is the CSE471 Group 4 project: one website that answers four questions about any
government service: what do I need, what will it cost, where do I go, what happens next. The
functional requirements are in `Assignment 01 Functional Requirements.docx.pdf`; the product
summary is in `PRODUCT.md`; the design system is in `DESIGN.md`.

## The one rule that matters most

**All work and all testing happen on the Neon branch `dev`. Production is the Neon branch `main`.**

- Day to day, your local checkout points at `dev`. Sign up test users, insert test rows, break
  things: all on `dev`.
- When a feature is tested and merged, we promote **only the schema** (tables, columns, enums,
  indexes) to `main` with `npm run db:promote`. That applies the committed Prisma migrations and
  nothing else.
- **Rows are never copied to `main`.** Test data and test accounts exist only on `dev`, so after
  deployment production has the full architecture and zero rows.
- Never run `prisma migrate dev`, `prisma db push`, seed scripts, or hand-written SQL against
  `main`. Never run `neon checkout main` for development.
- Before any database command, check which branch you are on: `NEON_BRANCH` in `.env.local`
  must say `dev`.

## Database data must be manageable inside the site

**Every database-backed feature must provide visible controls to create, edit and delete the records it owns.**
Admins maintain platform data and services across departments. An approved government employee can create,
edit and remove records only within their own department. Recheck the session, role and department in every
management action and scope the database write to that department. Citizens retain control of their own private
data. The privacy and review restrictions below apply to every management screen.

Each published service has one linked `ServiceForm`, a department available at employee sign-up, and a
checklist derived from that form's document rules. Staff manage the service description, agency sources,
form questions and conditional uploads together under **Forms → Manage services and forms**. Removing
a listing withdraws its form and checklist while preserving citizens' prior submissions. A migration,
seed script, CLI command or manually entered row alone does not satisfy the in-site management requirement.

## Stack

| Layer        | Choice                                                                                                                                                |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework    | Next.js 16 (App Router, Turbopack, Cache Components on), React 19, TypeScript                                                                         |
| Styling      | Tailwind CSS v4, tokens in `app/globals.css`                                                                                                          |
| Database     | Neon (Lakebase Postgres), project `CitizenDesk` in org `CampusConnect`                                                                                |
| ORM          | Prisma 7 (`prisma.config.ts`, client generated into `lib/generated/prisma`)                                                                           |
| Auth         | Neon Auth (Managed Better Auth) through `@neon/auth`                                                                                                  |
| File storage | Neon Object Storage, private bucket `citizen-vault`: documents citizens upload with applications (`lib/storage.ts`, `models/application-document.ts`) |
| Deployment   | Railway (not set up yet)                                                                                                                              |

Neon identifiers (safe to commit, they are not secrets):

- Org: `CampusConnect` (`org-young-mud-75457748`)
- Project: `CitizenDesk` (`wild-waterfall-04559984`), region `aws-ap-southeast-1`
- Branches: `main` = production (default branch), `dev` = development and testing (child of `main`)

Each branch has its own database, its own Auth users and its own copy of the bucket. `neon.ts`
declares the services (`auth`, the `citizen-vault` bucket) every branch gets.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Architecture: strict MVC

Every feature is split into a model, a view and a controller. Folders, top to bottom of a request:

| Folder         | Layer          | Holds                                                                                                                                             | May import                                                            |
| -------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `app/`         | Routes         | One thin file per URL: metadata, then "ask a controller, render a view". No logic, no markup beyond that                                          | `controllers/`, `views/`                                              |
| `controllers/` | Controller     | Server Actions (form submissions and other writes) and page loaders. Reads the session, checks the role, validates input, calls models, redirects | `models/`, `lib/auth/server`                                          |
| `models/`      | Model          | All database queries (Prisma) and all business rules: validation, permission checks, status rules                                                 | `lib/db`, other models                                                |
| `views/`       | View           | React components. Render the props they are given and wire forms to controller actions                                                            | `controllers/` (actions and types), types from `models/`, other views |
| `lib/`         | Infrastructure | The Prisma client, the Neon Auth server and browser clients, generated code. No feature logic                                                     | nothing above it                                                      |

Rules, enforced by `npm run lint` (`no-restricted-imports` in `eslint.config.mjs`):

- **Only `models/` touches the database.** No `prisma` import anywhere else. A new query is a new
  exported function in the matching model file, for example `models/profile.ts`.
- **Views never fetch.** No session reads, no queries, no `async` data loading in `views/`. A view
  gets everything through props from a controller loader, and may import model _types_ only.
- **Controllers never render.** They return plain data (`loadDashboard()`) or a `FormState`
  (`controllers/types.ts`), or redirect. No JSX, no imports from `views/`.
- **Models know nothing above them.** No imports from `controllers/`, `views/` or `app/`, no
  `redirect()`, no session access. They take plain arguments and return data.
- **Routes stay thin.** If a file under `app/` grows past metadata plus one controller call and
  one view, the extra belongs in a controller or a view.

Two things to know about controllers:

- A file that starts with `"use server"` (`controllers/auth.ts`, `controllers/account.ts`) exposes
  **every export as a public endpoint**. Put only Server Actions in those files, and re-check the
  session and role inside each one. Page loaders and helpers go in files without the directive
  (`controllers/dashboard.ts`, `controllers/session.ts`).
- The one exception to "views do not call auth": browser-only steps (the Google redirect and the
  email-code check) must run in the browser, so `views/auth-form.tsx` calls `lib/auth/client`.

Adding a feature, in order: (1) schema change and migration, (2) a model file with its queries and
rules plus a test, (3) a controller with a loader and/or actions, (4) views, (5) a thin route in
`app/`. Current example to copy: `models/profile.ts` → `controllers/dashboard.ts` →
`views/dashboard-view.tsx` → `app/dashboard/page.tsx`.

## First-time setup

You need Node 22+, and the repo owner must have invited you to the `CampusConnect` Neon org.

```bash
npm install
npx neon login
npx neon link --project-id wild-waterfall-04559984 --branch dev -y
```

`link` writes `.neon` (git-ignored) and pulls the `dev` branch's variables into `.env.local`
(git-ignored): `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`, the `AWS_*` storage
credentials and `NEON_BRANCH`. Then add your own cookie secret to `.env.local` (see
`.env.example`):

```bash
node -e "console.log('NEON_AUTH_COOKIE_SECRET=' + require('crypto').randomBytes(32).toString('base64'))" >> .env.local
```

Run the app:

```bash
npm run dev
```

Open http://localhost:3000. Never commit `.env.local` or `.neon`, and never paste their contents
into chat, issues or commits.

## Everyday commands

| Command                                       | What it does                                                                                                                                      |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                 | Dev server on port 3000, against the checked-out Neon branch (`dev`)                                                                              |
| `npm test`                                    | Unit tests (`node --test`, files named `*.test.ts` under `models/`)                                                                               |
| `npm run typecheck` / `npm run lint`          | TypeScript and ESLint; both must pass before you push                                                                                             |
| `npm run db:migrate -- --name <what_changed>` | Create and apply a migration on `dev` after editing `prisma/schema.prisma`                                                                        |
| `npm run db:seed`                             | Load the service listings into `dev` (refuses on any other branch). Safe to re-run                                                                |
| `npm run make-admin -- <email>`               | Promote an existing account to admin on the checked-out branch                                                                                    |
| `npm run db:promote`                          | Apply committed migrations to `main` (schema only, no rows). Refuses to run unless you are on git `main` with nothing uncommitted under `prisma/` |
| `npx neon env pull`                           | Refresh `.env.local` if credentials rotate                                                                                                        |

## Database workflow

1. Edit `prisma/schema.prisma`.
2. `npm run db:migrate -- --name add_service_table`. This creates a migration file in
   `prisma/migrations/` and applies it to `dev`. Commit the migration file with your code.
3. Test the feature on `dev` in the browser.
4. Open a pull request. After review and merge to git `main`, one person runs
   `npm run db:promote`. Check first with `npx neon diff` if you want to see what will change.

Rules:

- App tables live in the Postgres `public` schema. The `neon_auth` schema belongs to Neon Auth:
  do not model it in Prisma, do not add foreign keys into it, do not write to it.
- Never edit a migration that has already been committed; add a new one.
- Need an isolated experiment? Branch from `dev`, not from `main`:
  `npx neon checkout dev-my-experiment --create`, and `npx neon checkout dev` when done.
- If a teammate's migration is new to you: `git pull`, then `npx prisma migrate dev`.
- Pulled the repo and types are missing? `npx prisma generate` (also runs on `npm install`).

## Auth and roles

Neon Auth stores users and sessions; we never call `betterAuth()` or run auth migrations.

- `lib/auth/server.ts`: the server instance (`auth.getSession()`, `auth.signIn.email()` …).
- `lib/auth/client.ts`: the browser client, used only for Google sign-in.
- `app/api/auth/[...path]/route.ts`: the proxy all auth requests go through.
- `proxy.ts`: redirects signed-out visitors away from protected routes. Add new protected
  prefixes to its `matcher`.

Roles live in our own `Profile` table (`prisma/schema.prisma`), keyed by the Neon Auth user id:

| Role           | How an account gets it                                                       | Status                                                           |
| -------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `CITIZEN`      | Chosen at sign-up, or in the account-setup step after a first Google sign-in | `ACTIVE` immediately                                             |
| `GOV_EMPLOYEE` | Chosen at sign-up or in the account-setup step, with a department            | `PENDING` until an admin approves, then `ACTIVE` (or `REJECTED`) |
| `ADMIN`        | Never selectable. `npm run make-admin -- <email>` on an existing account     | `ACTIVE`                                                         |

An account has no role until it has a `Profile` row. Google sign-in creates the auth user only,
so `/dashboard` shows an account-setup step (account type, department, phone) to any signed-in
user without a profile. Nothing assigns a role automatically. `getSessionProfile()` returns
`{ user, profile }` with `profile` possibly null; `requireProfile()` sends users without one
back to that step.

Security rules, not optional:

- Read the role on the server with `requireProfile()` or `getSessionProfile()` from
  `controllers/session.ts` in every controller that touches protected data. Never trust a role sent by the browser.
- A `GOV_EMPLOYEE` whose status is not `ACTIVE` has no employee permissions.
- Government employees and admins must never be able to read a citizen's vault documents.
- Admin-only code gates on `isActiveAdmin()` from `models/roles.ts` (tested in `models/roles.test.ts`).
  Add new permission checks there, with a test, not inline.
- Sign-up input is validated in `models/validation.ts`; extend it there and add a test case.
- The browser auth client (`authClient`) can throw instead of returning `{ error }`; wrap calls
  with `attempt()` in `views/auth-form.tsx`.

Email verification differs per branch, on purpose:

- `main` (production) **requires** a verified email. Sign-up and log-in show a code step
  (`VerifyEmail` in `views/auth-form.tsx`); the 6-digit code is emailed by Neon Auth.
- `dev` has verification **off** so test accounts with made-up addresses work. To test the code
  step on `dev`, switch it on, test with a real inbox, and switch it off again:
  `npx neon neon-auth config email-password update --require-email-verification --send-verification-email-on-sign-up --send-verification-email-on-sign-in`
  and the same command with `--no-` in front of each flag name.
- Admin approval and `make-admin` trust the email address, so never turn verification off on `main`.

Per-branch behaviour: accounts created on `dev` do not exist on `main`. The first production
admin is created by signing up on the live site and running `make-admin` against `main` once
(ask the repo owner; this is the only sanctioned manual write to production).

Test accounts on `dev`: `citizen.test@`, `employee.test@` and `admin.test@citizendesk.test`. Their
shared password is in the repo owner's `.env.local` as `TEST_ACCOUNT_PASSWORD`; create your own
accounts if you do not have it.

## Access rules (who may see and do what)

Every rule below is enforced **on the server**, in the controller, with the helpers in
`models/roles.ts` (tested in `models/roles.test.ts`). Hiding a button is never the protection.
Pages a role may not open return 404, so they do not reveal that the data exists. When you add a
feature, add its row here and its check in the controller in the same pull request.

| Area                                          | Citizen                                                                                                                                                                                                                      | Government employee, approved                                                                                                                                      | Government employee, pending or rejected | Admin                                                                                                      |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Dashboard                                     | Own saved checklists, applications, open complaints, and document visits                                                                                                                                                     | Count of applications waiting for them; office visits; complaints routed to their offices                                                                          | Registration progress only               | User counts, employee approvals, application counts by status (counts only, no form answers)               |
| Fee calculator (`/fees`)                      | Select one or more services, calculate combined fees, and read or delete own saved estimates                                                                                                                                 | Preview; create, edit and delete department fee schedules at /fees/manage                                                                                          | Preview only                             | Preview; create, edit and delete all fee schedules                                                         |
| Step-by-step walkthroughs (`/walkthrough`)    | Open a guide, tick completed steps; progress saved to their account                                                                                                                                                          | Preview the guide; cannot save progress. Edit guides for their department at `/walkthrough/manage`                                                                 | Preview only                             | Preview any guide. Create, edit and delete guides for every department                                     |
| Document checklist (`/checklist`)             | Build and save; saved answers are theirs alone                                                                                                                                                                               | Build to preview, plus every requirement with its rule; cannot save                                                                                                | Build to preview only                    | Same as approved employee, plus how many citizens saved it (a count, never who)                            |
| Application forms (`/forms`)                  | Fill in, save, upload documents, submit, read the review, book or move the visit; only their own. Uploads are locked once submitted                                                                                          | Read the blank form and its document list; cannot fill in, upload or submit                                                                                        | Same                                     | Same                                                                                                       |
| Service and form management (`/forms/manage`) | 404                                                                                                                                                                                                                          | Create, edit and withdraw own department services, forms and requirements                                                                                          | 404                                      | Manage services, forms and requirements across departments                                                 |
| Office locator (`/offices`)                   | Search offices by location, view map and details                                                                                                                                                                             | View only                                                                                                                                                          | View only                                | View and link to manage offices across all departments                                                     |
| Office management (`/offices/manage`)         | 404                                                                                                                                                                                                                          | 404                                                                                                                                                                | 404                                      | Create, edit and delete offices across departments                                                         |
| Uploaded documents                            | Their own, through 10-minute signed links on their form page                                                                                                                                                                 | Their department's submitted applications, same links, read-only                                                                                                   | None                                     | Any submitted application, read-only                                                                       |
| Review queue (`/applications`)                | 404                                                                                                                                                                                                                          | Their own department: every submitted application; accept or decline                                                                                               | 404                                      | Every submitted application, read-only (activity monitoring); cannot approve or reject                     |
| One application (`/applications/[id]`)        | 404 (they see it at `/forms/<slug>`)                                                                                                                                                                                         | Their department only; accept or decline while it is waiting                                                                                                       | 404                                      | Read-only                                                                                                  |
| Employee registrations                        | —                                                                                                                                                                                                                            | —                                                                                                                                                                  | —                                        | Approve or reject (dashboard)                                                                              |
| Appointments (`/appointments`)                | Submitting a form schedules a time to bring the original documents. A requested move stays pending until the office accepts it, and that pending reschedule is listed on the dashboard. A declined request can be made again | View, approve, decline, and reschedule those visits for their department. Appointment requests are listed under Office visits on the dashboard and account profile | 404                                      | View, approve, decline, and reschedule every visit                                                         |
| Scam Shield (`/scam`)                         | Check websites against the official list; report suspected scams                                                                                                                                                             | Check sources; cannot edit lists                                                                                                                                   | Preview check only if active             | Manage official domains, contacts, watchlist, scam reports and grievance-office mappings at `/scam/manage` |
| Complaints (`/complaints`)                    | File complaints, edit the letter while open, withdraw, download/print the letter; see only their own                                                                                                                         | See and update complaints routed to offices in their department                                                                                                    | 404                                      | See every complaint; update status; receive fake-website, agent and staff-misconduct complaints            |
| Office queue (`/appointments/queue`)          | Check in on the confirmed visit date in Dhaka, track own token and estimated wait, cancel while waiting, delete own completed or cancelled history                                                                           | Call the next token, set desk and estimates, start or complete service, return a missed call to the end after one minute, delete erroneous department tokens       | 404                                      | Same controls across offices, plus assisted check-in for eligible appointments                             |

Queue changes send a stage update through the existing appointment email sender after the transaction commits. The tracker refreshes every ten seconds while visible. When an in-app notification inbox is added, publish these same stage events to the token owner's inbox from the queue action. Queue history records each stage timestamp, including repeated calls.

For a presentation, run `npm run demo:queue` on Neon dev and select **Office queue demonstration** under **Offices & visits → Office queue**. The citizen test account has a confirmed appointment ready to check in and a waiting token with a missed call in its history. The employee and admin test accounts can also see one called, in-service, completed and cancelled example. Running the command again rebuilds the six demonstration visits for the current Dhaka date.

Role helpers: `canSaveProgress` (citizens), `canReviewServiceRules` (approved employees and
admins), `canReviewApplications` (approved employees with a department), `isActiveAdmin`.
Application data is personal (NID numbers, addresses): every query in `models/application.ts` is
scoped to the owning citizen or to the reviewing department. Never add a query that returns form
answers without one of those scopes.

## Features built so far

| Feature (PDF)                                        | Status                                                                                                                         | Files                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Common: auth, roles, profiles                        | Done                                                                                                                           | `controllers/auth.ts`, `controllers/account.ts`, `models/profile.ts`                                                                                                                                                                                                                                                                                                                                           |
| Module 1, member 2: step-by-step walkthroughs        | Done; guides are edited in the site by department staff and admins                                                             | `models/walkthrough-definitions.ts`, `models/walkthrough.ts`, `models/walkthrough-record.ts`, `models/walkthrough-progress.ts`, `controllers/walkthrough*.ts`, `views/walkthrough-*.tsx`, `app/walkthrough/`                                                                                                                                                                                                   |
| Module 1, member 3: personalised document checklist  | Done, driven by the form's documents                                                                                           | `models/checklist.ts` (rules), `models/application-form.ts` (`checklistQuestions`, `applicableDocuments`), `models/service.ts`, `controllers/checklist*.ts`, `views/checklist-*.tsx`, `views/service-list-view.tsx`, `app/checklist/`                                                                                                                                                                          |
| Document uploads on applications                     | Done                                                                                                                           | `models/upload.ts` (file checks), `models/application-document.ts` (bucket), `lib/storage.ts`, upload actions in `controllers/form-actions.ts`, `views/document-uploads.tsx`                                                                                                                                                                                                                                   |
| Database-backed service forms and application review | Done                                                                                                                           | `models/service-form.ts` (published forms), `models/application-form.ts` (draft rules), `models/application-workflow.ts` (review rules), `models/application.ts`, `controllers/forms.ts`, `controllers/form-actions.ts`, `controllers/applications.ts`, `controllers/application-actions.ts`, `views/application-*.tsx`, `views/review-form.tsx`, `views/visit-booking.tsx`, `app/forms/`, `app/applications/` |
| Module 2, member 2: rescheduling appointments        | Done: submitting a form schedules a document visit; citizens request and move a time; staff approve, decline, or reschedule it | `models/appointment-rules.ts`, `models/appointment.ts`, `controllers/appointments.ts`, `controllers/appointment-actions.ts`, `views/appointment-*.tsx`, `app/appointments/`                                                                                                                                                                                                                                    |
| Module 1, member 4: personalised civic dashboard     | Partial: saved checklists and applications listed                                                                              | `views/dashboard-view.tsx`                                                                                                                                                                                                                                                                                                                                                                                     |
| Scam Shield & Rights/Complaint Center                | Done: official-domain verifier, watchlist, reports, complaints with letter routing and status workflow                         | `models/scam-rules.ts`, `models/official-domain.ts`, `models/domain-lookup.ts`, `models/scam-*.ts`, `models/complaint.ts`, `controllers/scam*.ts`, `controllers/complaint*.ts`, `views/scam-*.tsx`, `views/complaint-*.tsx`, `app/scam/`, `app/complaints/`                                                                                                                                                    |

**One list of documents per service.** Each published `ServiceForm` row has a `documents`
list. A document has a `when` condition on the form's own answers (for example
`{ reissueReason: ["Lost or stolen"] }`; none means always) and a `required` flag. Two features read
that list, so they can never disagree:

- The **checklist** (`/checklist/<slug>`) asks only the form questions the documents depend on, with
  the form's wording and options (`checklistQuestions`), and lists `applicableDocuments`.
- The **form** shows the same documents for the current answers with an upload per document. Submit
  is refused until every required one is uploaded, and uploads the final answers no longer need are
  deleted, so the reviewer sees exactly the checklist.

A test (`models/application-form.test.ts`) fails if a document's `when` names a field that is not a
select, or an option that does not exist, so a typo cannot silently hide a document. To change what a
service needs, edit its checklist requirements and source in the staff form editor.

Sources for the document lists (`documentsSource` on each form):

- **e-Passport**: the List of Attachments on the official DIP application form, with case rules from
  the Bangladesh High Commission London and Consulate General New York pages.
- **NID**: the new voter registration FAQ on the official NID portal (services.nidw.gov.bd). The
  portal marks most documents "if available" or "where applicable"; CitizenDesk requires the birth
  certificate and proof of residence and leaves the rest optional.
- **Driving licence**: UNB's guide only. BRTA's own list is behind the portal login and brta.gov.bd
  fails its TLS check. Recheck it before launch.

Uploads: PDF, JPG or PNG up to 5 MB, the type read from the file's bytes (`models/upload.ts`), stored
in the private bucket under `applications/<application id>/`. Nobody receives the storage key: pages
get signed links that expire after 10 minutes, generated only after the access check. Unsigned
requests to the bucket are refused. Files are not encrypted by CitizenDesk beyond what the bucket
does; the client-side encrypted vault (Module 2) is a separate feature.

`scripts/seed-dev.mjs` creates missing service/form pairs on dev. Staff edits and withdrawals survive reseeding. Production starts empty.

How an application moves (rules in `models/application-workflow.ts`):

1. The citizen fills in the form and saves drafts. **Submit for review** needs every required field.
2. On submit it goes to the **department** named on the form (`models/departments.ts`), assigned to
   the approved employee of that department with the fewest applications waiting. If the
   department has no approved employee yet, it waits unassigned and any of its employees can take it.
3. The employee reads the filled form and decides:
   - **Approve**, and either "the citizen visits the office" (the citizen then picks a Sunday to
     Thursday date, tomorrow to 60 days ahead, and can move it) or "no visit needed" (the employee
     gives the estimated date the documents will be ready).
   - **Do not approve**, with two required messages: why (at least 20 characters) and what the
     citizen should do. The citizen sees both, corrects the form and submits again.
4. Notifications (email, SMS) are not built yet: the citizen sees status on the form and dashboard.

Form fields and where they come from (`source` on each form):

- **e-Passport**: the official Department of Immigration and Passports application form
  (offline PDF from epassport.gov.bd), field by field. Option lists (pages, duration, delivery,
  re-issue reason) come from published guides because the PDF shows them as unlabelled boxes.
- **NID** links to the Election Commission's Form 2. **Driving licence** links to BRTA's application forms.
  The original CitizenDesk fields for both were adapted from published guides.
- Other forms identify their agency, application scope and official source in the Forms tab.
  For multi-page paper forms, the checklist can ask for the completed official document. Online-only
  agency forms link to the issuing portal. CitizenDesk review takes place within this site.

Employees pick their department from `models/departments.ts` at sign-up. Add a department there
(and set it on the form) when adding a service.

## UI and design

`DESIGN.md` holds the palette and component rules.

- Use the token classes from `app/globals.css` (`bg-primary`, `text-ink`, `border-line`,
  `text-secondary` …). No raw hex values in components, no new colours without updating
  `DESIGN.md`.
- Reuse the shared classes: `.btn .btn-primary .btn-secondary .btn-sm`, `.field-label
.field-input .field-hint`, `.panel`, `.timeline-card`.
- One typeface: Public Sans. Sentence case everywhere. No emoji, no gradients other than the two
  in `DESIGN.md`, no icon-in-a-coloured-square feature cards, no invented statistics.
- Every form control has a visible label; errors say what is wrong and how to fix it; empty
  states say what will appear there.
- Design skills we use, in this order: `impeccable` (direction and craft), `taste-skill`
  (app-screen rules; the dealt style is "editorial-greeting", saved in `.taste-skill/`),
  `interfaces` (polish values). Review every change with `ponytail-review` before pushing.

## Code conventions

Use Ponytail before writing code. Use Impeccable and Taste when designing frontend screens.

- Smallest change that fully solves the task. No new dependency for a few lines of code, no
  abstractions or options nobody asked for.
- Follow the MVC layers above; `npm run lint` must pass.
- Views are Server Components by default; add `"use client"` only for interactivity.
- Mutations are Server Actions in `controllers/` that re-check the session and role themselves.
- Pages that depend on the signed-in user export `instant = false` (see `app/dashboard/page.tsx`);
  Cache Components will otherwise reject uncached data access.
- New non-trivial logic gets one small test.

## Git workflow

- Never commit directly to git `main`. Branch as `feature/<short-name>`, open a pull request,
  get one review.
- Commit Prisma migration files together with the code that needs them.
- Git branches and Neon branches are separate things: every git branch develops against Neon
  `dev` unless you deliberately created a Neon experiment branch.

## Before production goes live (not done yet)

- Deploy on Railway with the `main` branch's variables and a production `NEON_AUTH_COOKIE_SECRET`.
- Add the production URL as a trusted domain: `npx neon neon-auth domain add https://<domain>` targeting `main` (check `npx neon neon-auth domain add --help` for the branch flag).
- Replace the shared Google OAuth credentials with our own, and configure custom SMTP for auth
  emails (Neon's shared sender is for development only).
- Mark `main` as a protected branch in the Neon console.
- Run `npm run db:promote`, then create the first production admin.

## Course project guidelines (CSE471)

- **Team & module schedule**: 3–4 members per group. Each member implements 4 features across 3 lab evaluations: 1st feature in Module 1 (Lab 5), 2nd feature in Module 2 (Lab 6), and 3rd & 4th features in Module 3 (Lab 7). Each member must demonstrate their own features (absence or inability to demonstrate results in zero marks for that feature).
- **Common workflows (not counted as features)**: Login (SSO / OAuth) + Signup + Logout, Role Management, Profile Management, and Admin Activities are shared workflows implemented collaboratively and do not count as individual member features.
- **External API integration**: Each member must complete at least one external API integration as a feature (e.g., SMS/Push notifications, Online Payments, Maps/Directions API, Vision, Calendar, Graph, OpenAI/NLP/HuggingFace, etc.).
- **Tech stack & disallowed tools**: Do not use CMS platforms (WordPress, Drupal, Joomla, Wix, Squarespace, Shopify), core PHP, Firebase, Supabase, or Django.
- **UI/UX requirements**: Responsive and mobile-friendly layout using Tailwind CSS (no drag-and-drop builders like Elementor/Wix-style editors or ununderstood full-page templates).
- **Database & real CRUD**: Must use SQL / NoSQL / Local Storage (CitizenDesk uses PostgreSQL via Prisma). Hardcoded data is not accepted; CRUD operations must be real.
- **Version control**: Maintain individual commit history on GitHub/GitLab/Bitbucket; copy-paste code without commits is penalized.
- **AI usage & ownership**: AI tools are allowed only for partial code generation and debugging support. Every member must understand and be able to explain all code and perform live frontend and backend modifications during evaluation; failure to explain AI-generated code or make live edits results in zero marks.
