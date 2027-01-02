<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This project uses **Next.js 16** (App Router) with breaking changes vs older docs/training data.
APIs, conventions, and file structure may differ. Before changing routing, caching, request
APIs, Proxy, or Server Actions, check the installed package docs under
`node_modules/next/dist/docs/` (when present) or the current Next.js 16 docs. Heed deprecation notices.

Notable Next 16 conventions already used here:

- Root `proxy.ts` exports `proxy` (not `middleware.ts` / `middleware`)
- `params`, `searchParams`, and `cookies()` are async — always `await` them
- Lint via `npm run lint` (ESLint directly); do not use removed `next lint`
<!-- END:nextjs-agent-rules -->

# practice-mvp — Agent Guide

> **Reuse first (GU-8).** Never build something new before checking what exists in the design guide and the shared code. Use it, extend it, never copy it. Anything new needs Ben's confirmation first, through Claude's prompt. See `.cursor/rules/reuse-first.mdc`.

> **Shared parts (GU-9, GU-10).** Every part of a page has one shared component, listed in the design guide. Use it. A look fault is fixed in the shared part, never on one page. See `.cursor/rules/shared-parts.mdc`.

> **Design guide first.** Before any UI work, read [`docs/design-guide.md`](./docs/design-guide.md), the single source of truth for how the app looks and behaves. It wins over anything in this file that disagrees. Cite its rule IDs (e.g. FM-3).

> **Pages and the back arrow.** Every page has a type and a registry entry (design guide section 13, NV-1 to NV-10). Read NV before adding, moving or linking pages. The guard test `lib/navigation/page-registry-guard.selftest.ts` must pass.

> **Assessment forms.** Every assessment uses one of four templates (Questionnaire, Practitioner assessment, Client form, Imported), and the Background interview is the one exception. Read design guide section 15 (AT-1 to AT-27) before working on any assessment form, results page or client link page.

> **Assessment names.** Get an assessment's name only through `lib/assessments/assessment-names.ts` (`nicknameOf`, `clientFacingNameOf`, `formalNameOf`). The old columns `assessment_name`, `client_display_name`, `client_intro` and `assessment_type` were dropped in migration 0106 (CL.2); the guard `assessment-names-guard.selftest.ts` stops them coming back.

> **Assessment form parts.** Questionnaire (AT-14), Practitioner assessment (AT-15) and Client form (AT-16) templates are built from the shared parts in `components/assessments/form/` (header, instructions, question panel / section form core, details card, form actions, submit error line) and numbered by `lib/assessments/question-numbers.ts`. Practitioner submit/leave helpers: `lib/assessments/practitioner-form-shared.ts`. Client form helpers: `lib/assessments/client-form-shared.ts`. Don't build template layouts any other way.

> **What a document says.** A crisis plan, treatment plan, session note, report or SAGE-SR report has one file of words and sections (`lib/**/sections.ts`, `lib/reports/sage-sr-sections.ts`), used by its form, page and PDF. Never type a heading in any of them (DP-13).

> **Privacy first.** This app holds health information. Every change follows design guide section 14 (PV-1 to PV-10): Australian privacy law, with HIPAA's safeguards as the benchmark. Privacy wins over every other rule. State the privacy impact of each change in your final message. The first rule is to collect less: no new field, column or log entry without a named use (PV-1).


Australian mental-health **clinical practice management** app for practitioners: clients,
appointments, psychometric assessments, session notes, treatment/crisis plans, reports,
funding (Medicare/NDIS/insurer), contacts, and communications.

Feature status lives in [`PROJECT_MAP.md`](./PROJECT_MAP.md): what's built, partial,
deferred, or a known limitation. Keep that map current when you add, change, or
deliberately defer a feature.

Treat all client and clinical data as sensitive health information.

## Stack

| Area | Choice |
|------|--------|
| Framework | Next.js 16.2.x, React 19, TypeScript (strict), App Router |
| DB | PostgreSQL + Drizzle ORM (`pg` pool in `lib/db.ts`) |
| Auth / storage | Supabase Auth (email/password) + Supabase Storage |
| UI | Tailwind CSS 4, shadcn (radix-nova), Lucide, CVA, `cn()` |
| Email | Resend |
| PDF | PDFKit (server), PDF.js (browser preview) |
| Rich text | Tiptap (report letter body) |
| Dates | `date-fns` + `date-fns-tz`; practice TZ `Australia/Sydney` |
| Locale | `en-AU` formatting; Medicare / NDIS / AHPRA-oriented fields |

## Directory map

| Path | Purpose |
|------|---------|
| `app/` | Routes, route-local UI, Server Actions (`actions.ts`), API Route Handlers |
| `components/` | Shared UI by domain; `components/ui` = shadcn primitives |
| `lib/` | Domain logic, loaders, PDF/email helpers, shared actions |
| `db/schema/` | Numbered Drizzle schema modules (`01-…`–`17-…`), re-exported from `index.ts` |
| `db/migrations/` | Numbered SQL migrations (written by the agent; applied by Claude after review) |
| `db/seed-*.ts` | Seed scripts (never run by the agent) |
| `scripts/` | Install/build helpers (e.g. PDF.js worker copy) |
| `public/` | Static assets; `public/pdfjs/` is **generated** — do not edit or commit |
| `proxy.ts` | Session refresh + auth gate for non-public routes |

Prefer putting reusable business logic in `lib/<domain>/`, not in pages or route handlers.

## Auth and tenancy (critical)

- Identity: Supabase user → app `users` row **by email** → first active `practitionerProfiles` → first active `practitionerPracticeMemberships`.
- Entry point: `requirePractitionerContext()` / `getPractitionerContext()` in `lib/auth.ts`.
- Context fields: `userId`, `practiceId`, `practitionerProfileId`, `email`.
- **Check every record id a form sends** with `missingFromPractice` in `lib/practice/in-practice.ts` before saving (PV-13).
- **Scope every tenant-owned read/update/delete by `context.practiceId`.** Do not trust a client-supplied `practiceId` or bare entity ID without verifying practice ownership.
- Tenant isolation is enforced in application queries — do not assume DB RLS covers a missing filter.
- `lib/supabase/admin.ts` (service role) is server-only **by convention only** — unlike `lib/db.ts`, it has no build-time `import "server-only"` guard, so a bad import wouldn't be caught until runtime (missing env var). Never import it from client code.
- Public routes in `proxy.ts`: `/login`, `/q`, `/q/*`, `/api/assessments/submit`, `/api/assessments/submit-form`, `/api/cron/*`. Preserve these when changing the proxy.
- Questionnaire access uses hashed, expiring tokens. `/q/[token]` opens a client link and `/q` is the client page (PV-11).
- Cron: `Authorization: Bearer ${CRON_SECRET}` on `/api/cron/*` (see `vercel.json`).

Current limitation: first active membership only; effectively single-practice / single-timezone deployment. See `lib/dates/practice-time.ts` before multi-timezone work.

## Data layer and migrations

- Schema: camelCase TS properties ↔ snake_case Postgres columns/tables.
- UUID PKs with `defaultRandom()`; most tenant tables have `practiceId`.
- Statuses are usually text (not PG enums); clinical payloads often `jsonb`.
- Soft delete commonly via `isActive`. Clinical records use finalisation + versioning (`versionNumber`, `isCurrentVersion`, `previousVersionId`) — **do not overwrite finalised history**.
- Set `updatedAt` on updates; use transactions when mutating clinical data + audit/links/versions together.
- Write `auditEvents` for significant mutations (especially deletes and clinical state changes).

**Migrations are numbered SQL files in `db/migrations/`, written by the agent and applied by Claude after review. Agents never run migrations, seeds or any script that touches the database.**

1. Update the relevant numbered file under `db/schema/`.
2. Add numbered SQL under `db/migrations/` (prefer idempotent where practical).
3. Stop — Claude reviews and applies the SQL. Do not add apply scripts or run `db:*` against a live database.

Do **not** assume `drizzle-kit migrate` / `db:push` reflects production history.

## Server Actions vs API routes

**Server Actions** (`"use server"`, often `actions.ts`) — authenticated UI mutations:

- Call `requirePractitionerContext()` inside the action.
- Parse/validate `FormData`; form field names are snake_case.
- Return small state: `{ error?: string; success?: boolean }`.
- `revalidatePath` after mutations; `redirect` after finalise/delete when appropriate.
- Client forms: `useActionState(action, {})` + `<SaveForm action={formAction}>`. A record form takes `onSaved(id)`, uses `RecordFormButtons` and is an entry in the record panel's list (PN-2): the action returns the saved id and never redirects.

**Route Handlers** (`app/api/**/route.ts`) — HTTP boundaries:

- Public assessment submit, PDF downloads, email send, signature upload, cron, fetch-driven modals.
- Authenticated handlers still use practitioner context + practice scoping.
- Return explicit JSON status codes for API errors.

Shared mutations that span multiple routes may live under `lib/actions/`.

## UI conventions

- Pages are Server Components by default; `"use client"` only at interactive boundaries.
- Titles: write them in sentence case; the shared parts add the capitals with `titleWords` (TX-5). A typed name goes in as `asTyped(name)`.
- A client filling something in on the practitioner's device: only through `SendOrOpenHere` and `/api/assessments/open-here`, which signs the practitioner out first (CP-14).
- Links: `Link` from `components/shared/page-link.tsx`, never `next/link`. It keeps the page in place when a side panel opens (PN-2).
- What a side panel shows comes from the page underneath (PN-9): `components/shared/panel-place.tsx`. Never a setting on a record or a page.
- Shell/headers: `AppShell`, `PageHeader`. Not found, failed and loading: `components/shared/page-message/` (PG-10); a new folder with pages below it needs the one-line `loading.tsx`.
- A document written on its own page (session note, SAGE-SR report) uses `useDraftWords` and `DraftWordsRow`: a draft saves itself, a finalised version never does (DP-14).
- A practice list people look things up in: an entry in `lib/lists/find-lists.ts`, drawn by `FindList` (LS-7). A menu: `Menu` (LS-8). Small headings: `GroupHeading`, `SubHeading` (TX-7).
- Use existing `components/ui` primitives and `cn()` from `lib/utils.ts`; do not introduce a parallel UI kit.
- Await params then alias: `const { client_id: clientId } = await params`.
- Tiptap: set `immediatelyRender: false` to avoid SSR/CSR mismatches.
- PDFKit is server-only (`serverExternalPackages` in `next.config.ts`).

## Domain quick map

| Domain | Routes / UI | Logic | Schema |
|--------|-------------|-------|--------|
| Clients | `app/clients/` | `lib/delete/`, client actions | `01-core` |
| Appointments / calendar | `app/appointments/`, `app/calendar/` | `lib/appointments/` | `08`, `14` |
| Assessments / batteries | `app/clients/...`, `app/q/` | `lib/assessments/`, `lib/assessment-summary/` | `02`, `03`, `05`, `17` |
| Session notes | `app/session-notes/` | `lib/session-notes/` | `09` |
| Reports | `app/clients/.../reports/`, `app/reports/` | `lib/reports/` | `04`, `16` |
| Funding | `app/funding/` | `lib/funding/`, `lib/actions/funding.ts` | `12` |
| Contacts | `app/contacts/` | `lib/contacts/`, `lib/actions/contacts.ts` | `10` |
| Treatment / crisis plans | under `app/clients/[client_id]/` | `lib/treatment-plans/`, `lib/crisis-plans/` | `06`, `07` |
| Communications / email | `app/communications/`, client communications, `EmailPanel`; one history of sent and received (PG-12) | `lib/email/`, `lib/communications/` | `13`, `15` |
| Practice / practitioner | `app/practice/`, `app/practitioner/`, `app/settings/` | `lib/practitioner/` | `11` |
| Agreement | client form `AGREEMENT` on `/q`; card on `app/clients/[client_id]/`; PDF `GET /api/documents/agreement/[id]/pdf` | `lib/agreement/` (versions, accept, PDF, chain); bucket `agreement-pdfs` | `21-agreements` |

Assessment instruments are data-driven (definitions/elements/options). Seed via `npm run seed:*` scripts. Batteries can append modules from DB trigger rules.

### Assessments: one shared form, one shared results view

Every assessment, client-facing or practitioner-facing, is defined as data (definitions, elements, options) and is completed in the shared form (`components/assessments/form/`) and shown in the shared results view (`components/assessments/answers/`). Never build an assessment-specific page, form, answer control or results layout, and never lay out answer options differently. If an assessment needs something the shared form can't do, add it to the shared form as a general, data-driven rule. Each assessment may add only its own scoring rule (`lib/assessments/scoring/`) and summary box (`lib/assessments/result-summaries.ts`).

### Assessment form elements: one look

Rules: design guide section 4; this section is the code map. An assessment is added only in the Add assessment panel, opened with `addAssessmentHref` (AS-7).

Every assessment — practitioner or client — uses only these shared element types (`components/assessments/form/`, `lib/assessments/form-rules.ts`). Do not invent a parallel control.

| Type | Look |
|------|------|
| **yes_no** | `SingleChoiceField` rows (Yes / No), full-width bordered rows (FD-4) |
| **radio** | Same rows via `SingleChoiceField`; option labels from `assessment_options` |
| **checkbox** | `MultiChoiceField` bordered tick rows |
| **tick** | `TickField` single bordered tick row; answer value `ticked` |
| **short_text** | `TextField` (`min-h-11`) |
| **long_text** | `LongTextField` |
| **date** | Date input (`YYYY-MM-DD`) |
| **month_year** | Shared `MonthYearField`: Month then Year. Stored `YYYY-MM`. |
| **text_list** | Growing short-text boxes; trailing empty row; blanks ignored |
| **person_list** | Collapsed bordered lines (name + muted " · " facts + Edit); open editor "Person N" / Remove / Done; dashed "+ Add …" from `list_config_json`. Optional `labels` map for field wording; optional `passedAway` tick (hides/clears age; collapsed shows "passed away") |
| **history_list** | Same list pattern; collapsed "What · from when"; fields `what` / `when`; optional `labels` for those keys |
| **note** | Muted text (text-sm text-muted-foreground); no control, no answer; skipped by progress counts and left out of the results answer table |

Shared chrome (all types):

- **In-person option:** on `yes_no` / `radio` when `allow_in_person` is true, last row is "I'd rather talk about it in person" (`in_person`). Counts as answered; scoring and `show_when` / triggers ignore it unless they list that value.
- **Follow-up indent:** child elements sit under a **2px grey** left border (`border-l-2 border-muted`) with left padding.
- **Pre-filled tag:** amber text "Pre-filled" (`PrefilledTag`, `attentionPrefilledTagClass`) beside the question while the answer is pre-filled and not yet confirmed.
- **Error state:** destructive outline on the question block, destructive border on the control where applicable, and a red alert line under the control.
- **Form buttons:** at the end of the form, never fixed (design guide FM-14). One-section forms have no progress chips or section card (FM-15).

### Fields: one look

Every field uses `components/shared/fields/` (design guide section 16, FD). Dates use `components/shared/date-fields/` (DT-8). A fixed set of answers is rows; a list that grows is a dropdown. A client, a professional or an organisation is always chosen with `RecordPicker` (FD-16). A button that goes with a field is passed as its `action`; pages never set a field's width or place a button beside it.

| Piece | Where |
|-------|--------|
| Anatomy (label, *, help, error) | `components/shared/fields/field.tsx` |
| Text / long text / number | `TextField`, `LongTextField`, `NumberField` |
| Dropdown | `SelectField` (FD-7) |
| Client, professional or organisation | `RecordPicker` in `components/shared/record-picker/` (FD-16); who can be chosen: `lib/pickers/` |
| Choice rows, or a dropdown for a list that grows | `SingleChoiceField` (FD-4, FD-5) |
| Multiple choice / tick | `MultiChoiceField`, `TickField` (FD-6) |
| Search / file / locked / list | `SearchField`, `FileField`, `LockedField`, `ListField` |
| Assessment wiring | `components/assessments/form/element-control.tsx` |
| Guard | `lib/ui/fields-guard.selftest.ts` |

### Colours: one meaning each

Rules: design guide section 7; this section is the code map.

Status and meaning colours are defined once in [`lib/ui/status-colours.ts`](./lib/ui/status-colours.ts). Use those exports; never write Tailwind palette colour classes (`amber-`, `orange-`, `emerald-`, `blue-`, `red-`, `sky-`, `indigo-`, etc.) elsewhere under `app/`, `components/`, or `lib/`. Orange is not used. Links keep existing link / primary styles and are outside this palette. Guard: `lib/ui/status-colours-guard.selftest.ts`.

| Name | Colour | Means | Used for |
|------|--------|-------|----------|
| **neutral** | white / very light grey, grey outline, muted text | Not started; nothing to flag | Sections with no answers yet (assessment form and interview chips, status pills); empty states |
| **attention** | amber | Needs your attention | Started but not finished; pre-filled answers to confirm; Worth checking; Not placed; needs badges; funding running low / ending / pending; Badge `warning` |
| **done** | green (emerald) | Done or active | Sections done; confirmed; active claims and approvals; Badge `success` |
| **problem** | red | Problem or risk | Errors, failed saves, Badge `destructive`, urgent risk items. Delete buttons keep the existing `destructive` theme colour. |
| **client** | purple (violet) | The client's own words (self-report), always with the label "Client:" | Self-report "Client: …" lines and their Use client's / Keep controls |
| **links** | blue | Navigation and actions that open something | Primary link / underline link styles (not a status-colours export) |

Tree left-bar colours (`treeBarColours` / selected surface) also live in `lib/ui/status-colours.ts` — they are hierarchy tokens, not status meanings. Blue is for links only.

### Trees and panels: one look

Rules: design guide sections 5/6; this section is the code map.

Relationship and history trees share one visual system and one add control:

| Piece | Where |
|-------|--------|
| Tree lines (left bars, typography, hover/selected) | `components/client-background/tree-levels.tsx` |
| ⊕ button + choice row | `components/client-background/tree-add-control.tsx` (`TreeAddControl`, `TreeAddChoiceRow`, `TreeLineRow`) |
| Which lines get ⊕ / which choices | `lib/client-background/tree-add.ts` |
| Side panel shell (slide-in, backdrop, title, summary, leading, close, context, footer) | `components/shared/side-panel.tsx` (`SidePanel`, `SidePanelFooter`) |
| Record panel process and the list of record types (every New and Edit form that isn't longer writing, PN-1) | `components/shared/record-panel/`, `lib/record-panels/load.ts`; open one with `panelHref` (`lib/navigation/panel-url.ts`) |
| Info-page field lists (every field, empty → Not recorded) | `lib/client-background/panel-info.ts` |
| Info-page layout + Connected + Edit footer | `components/client-background/panel-info-view.tsx` |

**Flow:** tap a line → info page → **Edit** → form → **Save** → back to that item's info page. ⊕ → form for a new item → **Save** → the new item's info page. Cancel on an existing item returns to its info page; Cancel on a new item closes the panel. Outside click / × / Escape closes (with the existing discard dialog when the form is dirty).

**Info page:** header is avatar (people) or tag (events) or nothing (relationships, issues) + large title + one summary line + ×. Body groups use a thin rule and a small uppercase grey heading; each field is label (~40%) / value, with empty values as grey italic "Not recorded". Last group is **Connected** (tappable links). Footer is **Edit** only.

**Form:** same groups and order as the info page; **one field per line** (full width). Choices follow FD-4 and FD-5. A flexible date follows design guide DT-8: Year ⇄ Age, then Month and Day on the next line. Footer fixed at the bottom: **Remove** (existing only) · **Cancel** · **Save**. New items keep the grey "Adding to: …" context strip. Do not put **Add another** or **Add step** in the panel; add the next item or a sub-step with ⊕ on the tree.

Left bars are straight with square corners at every level; hover/selected soft fills sit inside the bar and must not bend it.

Do not add a second tree look, a second ⊕ control, a second side-panel shell, or a second info/form layout. Interview sections 11, 12, 13 and 14 and the Client Background page must use these.

New panels use the shared process; the guard `lib/ui/record-panel-guard.selftest.ts` enforces it.

### Background interview: confirm by section

> Rules: design guide section 12 (IV-1 to IV-10). Code map: the 15 sections `lib/client-background/interview-answers.ts`, `lib/client-background/interview-section-rows.ts`, `components/client-background/interview-section-row.tsx`; the interview's view `components/client-background/background-sections-view.tsx`; Background's three parts `components/client-background/client-background-page.tsx` and `lib/client-background/background-parts.ts`; the forms both use `components/client-background/background-editors.tsx`; detail lines `components/shared/details/`; client fields and comparisons `lib/client-background/interview-client-fields.ts`; held taps `lib/client-background/interview-held-taps.ts`; Current stressors `lib/client-background/interview-stressors.ts`; tree headings `lib/client-background/interview-tree-headings.ts`; confirm on the server `lib/client-background/mutations.ts` (`confirmInterviewSection`, `acceptInterviewClientChangesAndConfirm`), with presence read from the stored file (`lib/client-background/interview-confirm-load.ts`, `lib/client-background/interview-confirm-presence.ts`).

### Navigation: one back arrow

Rules: design guide section 13 (NV-1 to NV-10); this section is the code map.

| Piece | Where |
|-------|--------|
| Page types and NV-2 parent rules | `lib/navigation/page-types.ts` |
| Every page's route, type, default parent and label | `lib/navigation/page-registry.ts` |
| Per-tab remembered parent (`sessionStorage`, NV-3) | `lib/navigation/parent-memory.ts` |
| Shared back arrow (ghost, above header; no address/label props) | `components/ui/back-button.tsx` |
| Guard: every page registered; no `router.back` / hand labels | `lib/navigation/page-registry-guard.selftest.ts` |

Appointment automations: `lib/appointments/run-automations.ts` via daily cron (`08:00 UTC`).

## Naming

- Files/dirs: kebab-case. Components/types: PascalCase. Functions/values: camelCase.
- Route params: snake_case (`[client_id]`, `[report_id]`, …).
- Imports: `@/` alias.
- Loaders often named `load…ForPractice` / `load…ForClient`.
- Constants for statuses/codes: UPPER_SNAKE where existing code does.

## Dates and localisation

- Use helpers from `lib/dates/practice-time.ts` (`todayDateString`, `practiceLocalToUtc`, etc.).
- Write every date or time with `lib/dates/format.ts` (DT-1): short months, plain dates never move, stored times in Sydney time. The guard `lib/dates/format-guard.selftest.ts` fails `toLocale…`, `Intl.DateTimeFormat`, date-fns `format` and `toISOString()` day cuts anywhere else.
- The calendar's Day and Week grids are placed by `layoutCalendarGrid` in `lib/calendar/layout.ts` (DT-9).
- Any year, month, day or time entry uses the shared date tools: see design guide DT-8.
- Enter dates and times only with `components/shared/date-fields/` and `lib/dates/` (DT-7).
- Do not casually parse date-only strings as UTC.
- `PRACTICE_TIMEZONE` is hardcoded; multi-TZ needs cron/query changes, not only this constant.
- Prefer existing appointment/format helpers for display.

## Environment

No committed `.env.example`. Typical vars (from code usage):

- `DATABASE_URL`
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server only)
- `NEXT_PUBLIC_APP_URL`
- `RESEND_API_KEY`, `EMAIL_FROM_ADDRESS`
- `CRON_SECRET`

Never log or return secrets, raw assessment tokens, or unnecessary clinical payloads.

Storage buckets include report/session-note/treatment/crisis/agreement PDFs and practitioner signatures — use existing helpers in `lib/`.

## Testing and validation

No Jest/Vitest/Playwright suite. Ad hoc self-tests (`*.selftest.ts`) under `lib/` use `node:assert/strict`; run with `npx tsx <file>`.

After substantive changes:

1. `npm run lint`
2. `npm run build`
3. Relevant `*.selftest.ts` if assessment/summary logic changed
4. Manual check for DB, email, PDF, or clinical workflows touched

## Scripts agents use often

```bash
npm run dev
npm run build
npm run lint
npm run copy:pdf-worker   # also runs on postinstall
```

Domain seeds are one-off `seed:*` / `db:seed-*` / `db:fix-*` scripts in `package.json`. Agents never run them. Prefer reading the matching `db/seed-*.ts` when you need to understand seed data.

## Do / don't

**Do**

- Authenticate and practice-scope at every protected entry point.
- Preserve soft-delete guards, finalisation, versioning, and audit logging.
- Keep pages server-rendered; colocate route-specific actions next to the route.
- Match existing form (`useActionState`) and header/shell patterns.
- Follow the schema + numbered SQL migration convention (Claude applies SQL after review).

**Don't**

- Trust browser-supplied ownership of practice-scoped entities.
- Edit or commit `.next/` or `public/pdfjs/`.
- Overwrite finalised clinical records in place.
- Add dependencies when an existing util/pattern already covers the need.
- Introduce `middleware.ts` alongside `proxy.ts`.
- Expose the Supabase service-role client to the browser.
