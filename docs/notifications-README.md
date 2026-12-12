# Notifications & deadline reminders

## What this is

Central outbox for **email** (Resend, major events only) and **web push** (expiry + minor updates), plus citizen **tracked documents** with renew/cancel cycles and admin-editable email templates.

Plan details: `docs/notifications-plan.md`.

## Setup

1. Apply schema on Neon `dev` (already includes `20261212150000_notification_outbox_and_documents`).
2. Fill `.env.local` from `.env.example`:
   - `RESEND_API_KEY`, `EMAIL_FROM` (or legacy `RESEND_FROM`)
   - `RESEND_WEBHOOK_SECRET` (when Resend webhooks are configured)
   - `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (mailto: or https: URL)
   - `CRON_SECRET`
3. Generate VAPID keys once: `npx web-push generate-vapid-keys`
4. Seed default email templates: first cron tick calls `ensureDefaultEmailTemplates()`, or run the app and hit the cron route.
5. Schedule every 5 minutes:

```bash
curl -X POST http://localhost:3000/api/cron/notifications \
  -H "Authorization: Bearer $CRON_SECRET"
```

Or: `npm run notify:tick` (once the script is wired to the same handler).

## Routing (summary)

| Event | Channel |
| --- | --- |
| Form accepted, payment successful, appointment confirmed/rescheduled/cancelled, 24h & 2h reminders | Email |
| Document expiry (−30/−7/−1/0/+1/+7; passports also −270/−180) | Push (optional email fallback) |
| Application submitted / other status, payment pending/failed, missing info | Push only |

## Wired today

- Application **submit** → push `APPLICATION_SUBMITTED`
- Application **approve** → email `FORM_ACCEPTED`; **reject** → push `MISSING_INFORMATION`
- Stripe fee webhook **PAID** / **FAILED** / **PENDING** → payment notifications
- Appointment book / pending move → push; confirm / staff reschedule / decline → lifecycle email + reminders
- Complaint status changes and office-queue updates → push
- Document CRUD at `/documents` schedules/cancels expiry cycles
- Cron worker claims with `FOR UPDATE SKIP LOCKED`, respects quiet hours for expiry push only, skips stale appointment reminders
- Logout clears that browser’s push subscription rows

## Admin & citizen screens

- `/notifications/admin` — templates list + upcoming/failed outbox retry
- `/notifications/admin/templates/[key]` — edit, preview, test send, restore, reset
- `/notifications/preferences` — quiet hours, expiry email fallback, push device register
- `/documents` — tracked document CRUD / renew

## Webhooks & cron

- `POST /api/webhooks/resend` — Svix-style signature (`svix-id` / `svix-timestamp` / `svix-signature`), delivery + bounce/complaint → `EmailSuppression`
- `POST /api/cron/notifications` — Bearer `CRON_SECRET`

## Known limitations

- Resend’s exact webhook signing scheme can vary by account setup; if verification fails in production, align header names with the Resend dashboard sample.
- Push “sent” means the push service accepted the message, not that the device displayed it.
- `prisma migrate dev` may ask to reset because older migration files were edited in history; this feature used `migrate diff` + `migrate deploy` instead.

## Tests run

```text
node --test models/notification-rules.test.ts models/email-template-rules.test.ts models/resend-webhook.test.ts
# 17 pass (routing, quiet hours, leap day, reminders, sanitize, Bangla, webhook HMAC)
```

## Security notes

- Secrets only from env; never log API keys or raw document references (masked + hash stored).
- Cron requires `Authorization: Bearer CRON_SECRET`.
- Template updates use optimistic `updateToken` so one admin cannot silently overwrite another.
