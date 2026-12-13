# Product

<!-- impeccable:product-schema 1 -->

> Written from `Assignment 01 Functional Requirements.docx.pdf` without a product interview.
> Lines marked (assumed) are inferences to confirm with the group.

## Platform

web

## Users

- **Citizens** of Bangladesh dealing with a government service (passport, birth certificate,
  licence, tax, land). They can search and browse without an account; registered, they save
  progress, use checklists and the fee calculator, keep documents in a vault, set reminders, track
  applications, pay fees and file complaints. Often on a phone (assumed).
- **Government employees** who manage their own department's services and offices, propose changes
  that go live after admin approval, update application stages and answer complaints.
- **Admins** who run the platform: approve employee registrations and changes, manage categories
  and the scam / official-domain watchlist, moderate crowd-reported data, manage users.

## Product Purpose

Government services are scattered across websites and offices with confusing rules, fees and
forms, so people lose days to paperwork, queues and middlemen. CitizenDesk is one guide that
answers four questions for any service: What do I need? What will it cost? Where do I go? What
happens next?

## Positioning

A single, official-source-backed guide across every agency, with exact fees and document lists,
so a citizen does not need a middleman.

## Capabilities and Constraints

- Built so far: sign-up, log-in, Google sign-in, role-based dashboard, admin approval of
  government employee registrations.
- Planned (see the PDF): service directory and search, step-by-step walkthroughs, document
  checklist, fee and timeline calculator, office locator (Geoapify), appointments, encrypted
  document vault, fee payments (SSLCOMMERZ sandbox), form guide, plain-language translator (Gemini),
  prerequisite analyzer, scam shield and complaints, queue tracker, FAQ, deadline reminders
  (Resend).
- Access rules: government employees cannot see citizens' vault documents or other departments'
  data. Employee accounts need admin approval. Admin accounts are never self-registered.
- Stack fixed by the assignment: Next.js, TypeScript, Tailwind CSS, PostgreSQL, Prisma, Railway.

## Brand Commitments

Name: CitizenDesk. Green palette fixed by the group (see `DESIGN.md`).

## Evidence on Hand

No real service data, fees, offices, user numbers or testimonials exist yet. Do not invent any.

## Product Principles

1. Answer the citizen's question before asking for anything.
2. Exact over approximate: real fees, real document names, real offices, with their source.
3. The citizen's documents belong to the citizen.
4. Plain language first; official jargon only alongside its explanation.

## Accessibility & Inclusion

WCAG 2.2 AA as the target (assumed). Bangla language support is expected later (assumed).
