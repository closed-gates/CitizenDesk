# Automated Deadline Reminder & Notification — plan

## Assumptions

1. **Existing systems are wired, not rebuilt.** CitizenDesk already has applications, Stripe fee payments (`FeePayment` + webhook events), and appointments. This feature emits notification *events* after those commits succeed; it does not reimplement forms/payments/booking.
2. **Recipient identity** is `Profile.userId` (Neon Auth id). No foreign keys into `neon_auth`.
3. **Channels.** Email = Resend official SDK. Push = Web Push (`web-push`) + `public/sw.js` + `public/manifest.webmanifest`. Both implement one `NotificationChannel` interface; tests inject fakes.
4. **Routing is a pure table** in `models/notification-rules.ts` (tested). EMAIL only for major events; PUSH for expiry reminders and minor status updates. No hardcoded email subject/body in senders — DB templates only.
5. **Timezone.** Default `Asia/Dhaka`. Quiet hours apply to push expiry digests only — never delay event emails or appointment 24h/2h reminders.
6. **Cron.** A protected HTTP job every 5 minutes (`CRON_SECRET`), plus `npm run notify:tick` for local runs. We do **not** use Resend `scheduled_at`.
7. **Idempotency.** Unique key `(sourceKind, sourceId, notificationType, dueAtBucket, channel, recipientKey)`. Workers claim with `FOR UPDATE SKIP LOCKED`. Resend idempotency-key header (24h window); after that, rely on our unique key + delivery log.
8. **Payment success** is accepted only from verified Stripe webhook handlers that already mark `FeePayment` PAID — never from the browser alone.
9. **Env names** (empty in `.env.example`): `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `EMAIL_FROM` (alias of today’s `RESEND_FROM`), `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `DATABASE_URL`, plus `CRON_SECRET`.
10. **Scope cut for complaints/queue ad-hoc mail.** Existing `sendEmail` calls for queue and complaints are **removed or converted to push-only minor events** so email matches the routing table.
11. **MVC.** Models own Prisma + rules; controllers check session/role; views get props only; thin `app/` routes.
12. **Neon `dev` only** for migrate/seed. Production promote is schema-only later.

## Document types

| Type | Expiry push offsets (days before; Bangladesh practice) |
| --- | --- |
| `VEHICLE_FITNESS` | −30, −14, −7, −1 (BRTA renew before expiry) |
| `TRADE_LICENCE` | −60, −30, −14, −7, −3, −1 (fiscal year / ≥3 working days) |
| `PASSPORT` | −365, −180, −30, −14, −7, −1 (1-year reissue window + 6-month travel) |
| `DRIVING_LICENCE` | −60, −30, −14, −7, −1 (BRTA amateur/professional) |
| `CUSTOM` | −30, −14, −7, −1 |

Renewal creates a new document cycle id and **cancels** pending notifications for the old cycle.

## Email events (templates required)

- `FORM_ACCEPTED`
- `PAYMENT_SUCCESSFUL`
- `APPOINTMENT_CONFIRMED`
- `APPOINTMENT_RESCHEDULED`
- `APPOINTMENT_CANCELLED`
- `APPOINTMENT_REMINDER_24H`
- `APPOINTMENT_REMINDER_2H`
- `DOCUMENT_EXPIRY_FALLBACK` (optional; only if admin enables “email fallback for expiry”)

## Push-only events

- Document expiry offsets above
- `APPLICATION_SUBMITTED`, other application status updates not in the email list
- `PAYMENT_PENDING`, `PAYMENT_FAILED`
- `MISSING_INFORMATION` and other minor updates

## Schema (Prisma, `public`)

```prisma
enum TrackedDocumentType { VEHICLE_FITNESS TRADE_LICENCE PASSPORT CUSTOM }
enum TrackedDocumentStatus { ACTIVE EXPIRED RENEWED ARCHIVED }
enum NotificationChannelKind { EMAIL PUSH }
enum NotificationDeliveryStatus {
  PENDING SENDING SENT DELIVERED BOUNCED FAILED SKIPPED CANCELLED
}
enum EmailTemplateKey {
  FORM_ACCEPTED PAYMENT_SUCCESSFUL APPOINTMENT_CONFIRMED
  APPOINTMENT_RESCHEDULED APPOINTMENT_CANCELLED
  APPOINTMENT_REMINDER_24H APPOINTMENT_REMINDER_2H
  DOCUMENT_EXPIRY_FALLBACK
}

model TrackedDocument {
  id            String
  userId        String
  type          TrackedDocumentType
  title         String          // user label / type display
  referenceMasked String        // store masked; raw only transient at write
  referenceHash String          // for uniqueness checks without storing raw
  issueOn       DateTime @db.Date
  expiryOn      DateTime @db.Date
  status        TrackedDocumentStatus @default(ACTIVE)
  cycleId       String          // changes on renew
  renewedFromId String?
  createdAt     DateTime
  updatedAt     DateTime
  @@index([userId, status])
  @@index([expiryOn, status])
  @@index([cycleId])
}

model NotificationPreference {
  userId              String @id
  pushEnabled         Boolean @default(true)
  timezone            String  @default("Asia/Dhaka")
  sendHour            Int     @default(9) // local hour for expiry digests
  quietStartMinute    Int?    // minutes from midnight; null = off
  quietEndMinute      Int?
  emailExpiryFallback Boolean @default(false)
  updatedAt           DateTime
}

model PushSubscription {
  id        String @id
  userId    String
  endpoint  String @unique
  p256dh    String
  auth      String
  userAgent String?
  createdAt DateTime
  @@index([userId])
}

model NotificationOutbox {
  id               String @id
  uniqueKey        String @unique
  userId           String
  channel          NotificationChannelKind
  notificationType String
  sourceKind       String   // application | payment | appointment | document
  sourceId         String
  cycleId          String?  // document cycle or appointment id for cancel fan-out
  dueAt            DateTime
  payload          Json     // variables + rendered snapshot fields after claim
  status           NotificationDeliveryStatus @default(PENDING)
  attempts         Int @default(0)
  nextAttemptAt    DateTime @default(now())
  lockedAt         DateTime?
  lockedBy         String?
  lastError        String?
  providerMessageId String?
  templateKey      EmailTemplateKey?
  templateVersionId String?
  renderedSubject  String?
  renderedHtml     String?
  renderedText     String?
  createdAt        DateTime
  updatedAt        DateTime
  @@index([status, nextAttemptAt, dueAt])
  @@index([userId, createdAt])
  @@index([cycleId, status])
}

model NotificationDeliveryLog {
  id               String @id
  outboxId         String
  status           NotificationDeliveryStatus
  detail           String?
  providerEventId  String? @unique
  at               DateTime @default(now())
  @@index([outboxId, at])
}

model EmailSuppression {
  email     String @id // lowercased
  reason    String // bounced | complained
  at        DateTime
}

model EmailTemplate {
  key           EmailTemplateKey @id
  subject       String
  bodyHtml      String
  version       Int @default(1)
  updatedAt     DateTime
  updatedBy     String?
  updateToken   String   // optimistic concurrency
  versions      EmailTemplateVersion[]
}

model EmailTemplateVersion {
  id          String @id
  key         EmailTemplateKey
  template    EmailTemplate @relation(...)
  version     Int
  subject     String
  bodyHtml    String
  changedBy   String
  changedAt   DateTime
  note        String?
  @@unique([key, version])
}

model NotificationJobRun {
  id        String @id
  startedAt DateTime
  finishedAt DateTime?
  claimed   Int @default(0)
  sent      Int @default(0)
  failed    Int @default(0)
  detail    String?
}
```

## Architecture (MVC)

| Layer | Responsibility |
| --- | --- |
| `models/notification-rules.ts` | Routing table, due times, quiet hours, unique keys, backoff, stale recovery |
| `models/email-template-rules.ts` | Placeholders, sanitize, plain-text, validation |
| `models/tracked-document.ts` | Document CRUD, renew, mask reference |
| `models/notification-outbox.ts` | Enqueue, cancel by cycle, claim, mark status |
| `models/email-template.ts` | Admin edit/preview/restore/reset |
| `models/notification-preference.ts` / `push-subscription.ts` | Prefs + devices |
| `lib/notifications/channel.ts` | `NotificationChannel` + Resend/WebPush/Fake |
| `controllers/notification-*.ts` | Session gates, document CRUD, prefs, push subscribe, admin, cron |
| `app/api/cron/notifications` | Tick worker |
| `app/api/webhooks/resend` | Signature verify + delivery/bounce |
| `public/sw.js`, `manifest.webmanifest` | Web push + iOS PWA |

## Test plan (injectable clock, fakes, no real recipients)

### Routing
- [ ] Every EMAIL row sends email; every PUSH-only row never emails
- [ ] Passport includes 270/180; others do not
- [ ] Quiet hours skip/ defer expiry push only; emails + appointment reminders fire anyway
- [ ] Quiet hours spanning midnight

### Time
- [ ] Leap day expiry (29 Feb)
- [ ] Past / invalid issue/expiry dates rejected
- [ ] Month/year boundaries; Asia/Dhaka vs UTC
- [ ] Confirm &lt;24h or &lt;2h ahead → skip past reminder slots
- [ ] After downtime: no burst of old reminders; never remind a passed appointment

### Mutations while pending
- [ ] Edit document dates regenerates cycle offsets / cancels stale
- [ ] Renew cancels old cycle, schedules new
- [ ] Delete cancels pending
- [ ] Reschedule / cancel appointment cancels old reminders and schedules new if needed

### Concurrency / reliability
- [ ] Duplicate event enqueue → one row via unique key
- [ ] Repeated payment webhook → one PAYMENT_SUCCESSFUL
- [ ] Parallel workers + SKIP LOCKED
- [ ] Crash before send (row recoverable); crash after send (idempotent)
- [ ] Timeout, 429, 5xx → backoff; 401/403/quota permanent → failed
- [ ] DB outage surfaces failed job without partial unique violations leaking

### Push
- [ ] Push denied / no subscription → skipped
- [ ] 404/410 endpoint removed
- [ ] Several devices all targeted
- [ ] Shared browser two users → subscriptions scoped by userId
- [ ] Oversized payload truncated/failed safely

### Templates / security
- [ ] Admin-only edit; citizen 404
- [ ] Unknown / missing placeholders rejected
- [ ] Empty subject/body rejected; subject line breaks rejected
- [ ] HTML/script injection sanitized; values escaped
- [ ] Bangla text round-trips
- [ ] Preview === rendered send content for same variables
- [ ] Concurrent edit (stale updateToken) rejected
- [ ] Restore previous version; reset to default
- [ ] Retry uses frozen `templateVersionId` / rendered snapshot even if template edited mid-flight
- [ ] Cross-user document/outbox access denied
- [ ] Reference numbers masked in payloads/logs
- [ ] Bad / replayed Resend webhooks ignored; bounce → suppression

### Load
- [ ] 10,000 due reminders claimed in batches without duplicate sends

### Extra edge cases we add
- [ ] User disables push → expiry rows skipped, emails still send
- [ ] Suppressed email address → email skipped, push may still send
- [ ] Appointment reminder due exactly at quiet-hour boundary still sends
- [ ] Clock skew: dueAt in the future not claimed early
- [ ] `EMAIL_FROM` missing → email channel returns skipped, outbox marked skipped (not failed loop)

## Build order

1. Pure rules + tests (routing, templates, time)
2. Prisma migration on Neon `dev`
3. Channels (Resend SDK, web-push, fakes)
4. Outbox enqueue/claim worker + wire approve / paid / appointment
5. Document CRUD + prefs + SW/manifest
6. Admin templates + failed/upcoming retry UI
7. README + `.env.example` + known limitations
