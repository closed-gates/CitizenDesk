# Notifications & deadline reminders

## What this is

Citizen-facing updates are **in-app notifications** (bell + `/notifications`). Major lifecycle events also send **email** (Resend) via an outbox, with admin-editable templates. Citizens manage tracked document deadlines at `/documents`.

Plan history: `docs/notifications-plan.md` (older notes may still mention web push; the shipped citizen feature is in-app).

## Setup

1. Apply schema on Neon `dev` (includes notification outbox, documents, and `InAppNotification`).
2. Fill `.env.local` from `.env.example`:
   - `RESEND_API_KEY`, `EMAIL_FROM` (or legacy `RESEND_FROM`)
   - `RESEND_WEBHOOK_SECRET` (when Resend webhooks are configured)
   - `CRON_SECRET` (to flush the email outbox)
3. Seed default email templates: first cron tick calls `ensureDefaultEmailTemplates()`.
4. Schedule every 5 minutes for **email** delivery:

```bash
curl -X POST http://localhost:3000/api/cron/notifications \
  -H "Authorization: Bearer $CRON_SECRET"
```

Or: `npm run notify:tick`.

## Routing (summary)

| Event | Citizen channel |
| --- | --- |
| Form accepted, payment successful, appointment confirmed/rescheduled/cancelled, 24h & 2h reminders, and day-before when opted in | **Email** + in-app |
| Document expiry (Bangladesh lead times per type; renew copy with exact date) | **In-app** (optional email fallback) |
| Application submitted / reject / payment pending/failed / queue / complaints | **In-app only** |

## Wired today

- Application **submit** → in-app `APPLICATION_SUBMITTED`
- Application **approve** → email `FORM_ACCEPTED` + in-app; **reject** → in-app `MISSING_INFORMATION`
- Stripe fee webhook **PAID** → email; **FAILED** / **PENDING** → in-app
- Appointment book / pending move → in-app; confirm / staff reschedule / decline → lifecycle email + 24h/2h reminders (+ in-app). Checking “Remind me the day before” also schedules a morning day-before reminder for the office visit (documents / biometrics)
- Complaint and office-queue updates → in-app
- Document CRUD at `/documents` schedules/cancels expiry cycles using Bangladesh agency lead times (passport −365/−180 plus near-term; trade licence includes −3 working-day lead; driving licence from −60; fitness/custom −30/−14/−7/−1), with exact expiry date + renew wording
- `npm run demo:documents` (Neon dev) seeds passport, trade licence, driving licence, and vehicle fitness demos for Lucia Caminos with visible reminders
- Cron worker sends **email** outbox rows (`FOR UPDATE SKIP LOCKED`)

## Screens

- Bell (header) + `/notifications` — citizen inbox
- `/account#notifications` — timezone, expiry hour, optional expiry email
- `/notifications/admin` — email templates + outbox retry (admin)
- `/documents` — track expiries for published services with Bangladesh deadlines (service picker, issue/expiry dates)

## Webhooks & cron

- `POST /api/webhooks/resend` — delivery + bounce/complaint → `EmailSuppression`
- `POST /api/cron/notifications` — Bearer `CRON_SECRET` (email outbox)

## Tests

```text
node --test models/notification-rules.test.ts models/in-app-notification-rules.test.ts models/email-template-rules.test.ts models/resend-webhook.test.ts
```
