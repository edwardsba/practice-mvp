# Round CS.1 — one section card, one folding card

Branch `test/cs1-cards` from `main` at `acc951721b7bf558735913aee8438f00a3cdf8ec`. `main` had not moved. Pushed only. No pull request. Not merged. No migration. No database writes.

## 1. What changed

### Shared parts
- `components/shared/section-card/section-card.tsx` — `SectionCard`. ClientPanel look: 16 px padding, 16 px heading gap, 16 px semibold heading. Keeps `data-slot="card"`. Optional `title`, `corner`, `id`, `problem`, `screenOnly`, `highlighted`.
- `components/shared/section-card/section-cards.tsx` — `SectionCards`. 16 px between cards. `sideBySide` keeps Home's three small cards in a row on a wide screen.
- `components/shared/section-card/folding-card.tsx` — `FoldingCard`. Whole heading is the button. Body stays in the page and is hidden when closed.
- `components/shared/section-card/fold-heading.tsx` — shared heading button, `ChevronDown`, and hidden body used by `FoldingCard` and `FundingFoldingCard`.
- `components/shared/section-card/card-group.tsx` — `CardGroup`. Optional 14 px heading, thin line between groups.
- `components/shared/section-card/funding-folding-card.tsx` — approved funding exception. Same heading button, arrow and hidden body.
- `components/shared/section-card/index.ts` — exports.
- `lib/ui/section-folding.ts` — which page labels may fold.
- `components/clients/client-edit-expand-card.tsx` — client edit Expand only. Not a folding card.
- `components/client-background/interview-section-open.ts` — interview open-state storage, moved out of the deleted section card.

### Pages and components moved off `components/ui/card`
`app/practice/page.tsx`, `app/practice/practice-form.tsx`, `app/funding/claims/[claim_id]/page.tsx`, `app/funding/approval-types/[type_id]/page.tsx`, `app/funding/approvals/[approval_id]/page.tsx`, `app/session-notes/[session_note_id]/page.tsx`, `app/clients/[client_id]/reports/[report_id]/saved-report-view.tsx`, `app/clients/[client_id]/reports/new/report-form.tsx`, `app/clients/[client_id]/reports/sage-sr/[report_id]/page.tsx`, `app/clients/[client_id]/results/[result_id]/page.tsx`, `app/clients/[client_id]/emergency-contacts/[contact_id]/edit/page.tsx`, `app/clients/[client_id]/crisis-plan/[plan_id]/page.tsx`, `app/clients/[client_id]/communication-preferences-card.tsx`, `app/clients/[client_id]/treatment-plan/[plan_id]/page.tsx`, `app/settings/assessments/[assessment_code]/page.tsx`, `app/settings/appointment-types/[type_id]/page.tsx`, `app/settings/email-variables/page.tsx`, `app/settings/report-types/[type_id]/page.tsx`, `app/login/page.tsx`, `app/dashboard/page.tsx`, `app/practitioner/practitioner-form.tsx`, `app/practitioner/page.tsx`, `components/appointments/appointment-form.tsx`, `components/appointments/appointment-details.tsx`, `components/funding/funding-approval-form.tsx`, `components/funding/approval-type-form.tsx`, `components/funding/claim-form.tsx`, `components/appointment-types/appointment-type-form.tsx`, `components/contacts/professional-details.tsx`, `components/contacts/professional-form.tsx`, `components/contacts/organisation-details.tsx`, `components/contacts/organisation-form.tsx`, `components/session-notes/session-note-actions.tsx`, `components/session-notes/session-notes-editor.tsx`, `components/client-background/relationship-tree-section.tsx`, `components/client-background/history-tree-section.tsx`, `components/client-background/history-section.tsx`, `components/crisis-plan/crisis-plan-form.tsx`, `components/crisis-plan/crisis-plan-view.tsx`, `components/settings/report-type-form.tsx`, `components/email-templates/email-template-form.tsx`, `components/practitioner/membership-form.tsx`, `components/treatment-plan/treatment-plan-view.tsx`, `components/treatment-plan/treatment-plan-form.tsx`.

`components/ui/card` is now imported only by `components/shared/section-card/` and `components/shared/card-corner/`.

### ClientPanel
Replaced on the client page, client edit page, agreement card, contact details card, summary menu, and the document-menu selftest. `components/clients/client-panel.tsx` deleted. `ClientPanelHost` is the add-client side panel and was left alone.

### Folds replaced
- `CollapsibleFundingCard` → `FundingFoldingCard`
- `InterviewNumberedSection` → `FoldingCard`
- `CurrentStressorsSection` → `FoldingCard` on Background, `SectionCard` in the interview
- Background folding cards in `background-sections-view.tsx` → `FoldingCard`
- `practitioner-assessment-form.tsx` sections → `FoldingCard`
- `answer-sections.tsx` → `FoldingCard`
- Client edit Expand → `ClientEditExpandCard`
- `InterviewSectionCard` was unreachable: interview history always passes `groupFilter`, so the fold branch never ran. Deleted, with `interview-section-card.tsx` and `interview-numbered-section.tsx`.

### Boxes turned into groups
Communication Preferences (two), practitioner memberships, membership availability rows, professional organisations on details and form, funding approval Referral / Approval / new-person box, approval type rows, appointment type fee rows, attach-to-claim picker, crisis plan emergency contact rows, treatment plan suicide-attempt rows, demographics living-situation and job rows, history entry editor.

### Other
- Header buttons moved into `CardCorner`: Communication Preferences, claim Funding approvals, Practitioner notes Expand, professional Organisations.
- Card max-widths removed. Sign-in width moved to the page container.
- Sentence-only cards have no title. Loading preview and empty-result sentences keep the muted style.
- Dashed "Create new practice" is a normal `SectionCard`.
- Feedback over time boxes are section cards.
- `ResultSummaryBox` is a `SectionCard` titled Summary. Comparison tables are `CardGroup`s. Sideways scroll stays.
- SAGE-SR Alerts uses `problem`.
- Save highlight uses `highlighted` on the shared card, because pages may not pass `className`.
- `lib/ui/guard-tools.ts` now lists the new shared parts, and reads JSX inside props so a corner control is still seen.
- `lib/ui/page-header-guard.selftest.ts` reads DocumentMenu inside a corner prop.
- Guards: `lib/ui/section-card-guard.selftest.ts`, `components/shared/section-card/section-card.dom.selftest.tsx`, both added to `npm run test:guards`.
- `docs/design-guide.md`: PG-3, PG-4, PG-6, PG-9, TX-4, AT-8, AT-23, IV-10, DP-8, GU-9, known gaps, change log.

## 2. Completeness check

Searched for `@/components/ui/card`, `ClientPanel`, `CollapsibleFundingCard`, `InterviewSectionCard`, `InterviewNumberedSection`, `aria-expanded`, `<details`, fold arrow characters, and `rounded` + `border` + padding.

Left alone, with the reason:
- `AssessmentSummaryMethodologyNote` — waiting for Ben.
- Client form section and subgroup cards, question cards, entry cards — AT-7, CP-7, CP-9.
- RecordList, score tables, RecordCard, field controls, calendar, PDF viewer, document paper.
- Side panels and pop-ups, including questionnaire link panel, smart history forms, interview Yes/No buttons.
- One-section practitioner form panel — FM-15, no section card.
- Signature image preview — not a card.
- `HistorySection` is no longer imported. Its inner boxes were still converted because the file still draws section cards.

## 3. Choices and assumptions
- `SectionCard` title accepts a node, so SAGE-SR trait headings can keep the badge beside the name.
- `highlighted` is a boolean on the shared card. Pages used to pass a highlight class.
- Folding cards use `scroll-mt-36` so a sticky chip bar does not cover the heading. Open section cards use `scroll-mt-24`, as ClientPanel did.
- Answer-section letters use `SectionNumberBadge` with a neutral status, because results have no progress chip.
- Practitioner notes Expand moved to the corner. The words stayed "Expand".
- Membership Edit sits with its group heading action, because it edits one membership inside the card.
- Feedback trend and Completion stack as section cards. They were two boxes side by side. `SectionCards` only has the Home three-across option.
- AppShell stays `max-w-6xl`. Pages that already used `max-w-3xl` still do. I did not invent a page-column component.
- Today's appointments date line moved into the card body, because nothing but the corner may sit in the header.

## 4. Anything unsure
- Please check that removing the border around the summary comparison table is acceptable. Sideways scroll is unchanged. The table itself was left as a table.
- Please check practitioner assessment section titles, now 16 px rather than 14 px, and interview sections, which now use the section-card look rather than the old numbered border.
- `highlighted` applies the existing save-highlight token, which itself includes a rounded border. That is the same token the pages used before.
- Client edit Expand still uses "Expand ⌄" / "Collapse ⌃". Named exception.

## 5. Checks run
- `npx tsc --noEmit` — pass
- `npm run test:guards` — pass
- `npm run build` — pass
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts` — 177 files, all pass
- `npx eslint .` — 23 errors, 65 warnings
- Guard break checks, each restored afterwards:
  - real file imported `components/ui/card` — caught
  - real file imported `Card` under another name — caught
  - `className` on `SectionCard` — caught
  - `<details>` fold — caught
  - hand-made bordered card — caught
  - bordered box inside `SectionCard` — caught
  - `FoldingCard` on `/dashboard` — caught
  - nested `SectionCard` — caught
- Phone-width check: could not open the app. There is no Supabase or database environment here, and `/login` returned 500 for that reason. No screen was checked at 320, 375, 700 or 1200 px.
- Could not hand-check progress chips, `#check-stressors`, `background-section-…`, `interview-section-…`, `?open=` on client edit, save highlight, or print. The shared folding card keeps the ids and the hidden-but-present body those flows need.

## 6. Noticed outside the round
- AppShell content is still `max-w-6xl`, while PG-3 says the column is `max-w-3xl`.
- `HistorySection` is exported and unused.
- Interview page still uses `max-w-2xl`.
- Demographics forms still set `max-w-xl` on their own columns, not on cards.
