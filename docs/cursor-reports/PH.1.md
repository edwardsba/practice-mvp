# Round PH.1 — one list of page types, one page header, Edit in the card corner, one document menu

Branch: `test/ph1-headers` from `main` at `83a8d6652ec4014fd31d35a5021259b534daf4b8`. `main` had not moved. No migration. No database writes. Not merged to `main`.

## 1. What changed

### Step 0 — guard gaps
- `lib/ui/guard-tools.ts` — `as`, `satisfies` and brackets no longer hide a renamed shared part or a raw element. A class name joined from known parts, or built with `+`, is flagged.
- `lib/ui/guard-tools.selftest.ts` — broken examples for those hides and for joined class names.
- `lib/ui/plain-error-guard.selftest.ts` — `Error("x")` without `new`, `throw "text"`, and `class X extends Error` outside `lib/ui/user-message.ts`. The one remaining subclass is `AgreementAcceptanceNotFoundError`: PDF download uses the name for 404, and the message is never shown.
- `lib/ui/user-message-guard.selftest.ts` — a service error returned without a `catch`. Named exceptions, because Ben still needs to choose the wording: `app/login/page.tsx`, `app/api/practitioner/signature/route.ts`, `lib/agreement/store-agreement-pdf.ts`.
- `lib/ui/client-decision-undo-guard.selftest.ts` — a client decision written by hand (`clientDecisions: { …, [key]: { choice } }`) outside the shared save.

### Step 1 — page types
- `lib/navigation/back-arrows.baseline.json` — snapshot of all 78 routes from the unchanged registry, committed before the labels changed. Sample ids only. Never regenerated.
- `lib/navigation/back-arrows-snapshot.ts` — rebuilds the same snapshot from the live registry.
- `lib/navigation/page-types.ts`, `page-registry.ts`, `parent-memory.ts` — the eight old type names are gone. Each page has one label from the seven types.
- `components/ui/back-button.tsx` — no `className`. Tap area at least 44 px. Same words as before.
- `lib/navigation/page-registry-guard.selftest.ts` — all 78 routes must match the baseline exactly.

### Step 2 — page header
- `components/shared/page-header/` — `PageHeader` takes the registry key and sets the layout from the page's type. Pages pass words.
- Deleted `components/ui/list-page-header.tsx` and `components/ui/entity-page-header.tsx`.
- `components/app-shell.tsx` — no `title` and no hand-written heading.
- Every main-app page uses `PageHeader`, except the assessment form, results and interview headers, and the two appointment redirects.

### Step 3 — Edit in the card corner
- `components/ui/card.tsx` — `CardAction`.
- `components/shared/card-corner/` — `CardCorner` and `CardEditLink`. Tap area 44 px, heading height unchanged.
- `components/clients/client-panel.tsx` — uses `CardCorner`. "Edit ›" is "Edit".
- Edit moved from the page header onto the named card on professional, organisation, appointment type, report type, funding approval type, practice, practitioner, claim, funding approval, treatment plan, crisis plan, report and session note.

### Step 4 — document menu
- `components/shared/document-menu/` — `DocumentMenu` and `MenuTriggerButton`. Same hamburger as the Client details Summary card. Send opens the shared send panel. Status line shows under the card, then clears after 4 seconds, as on the Summary card.
- Treatment plan, crisis plan, report, SAGE-SR report and session note use it. The four old toolbars are deleted.
- Client details Summary menu uses the same trigger. Accessible name "Client menu".

### Documentation and guard
- `docs/design-guide.md` — NV-1, NV-2, 13B, Appendix A, PG-1, PG-2, PG-5, PG-7, PG-8, NV-9, GU-9, change log.
- `lib/ui/page-header-guard.selftest.ts` — added to `npm run test:guards`.
- This round note.

## 2. Completeness check

Searched for `ListPageHeader`, `EntityPageHeader`, hand-written `<h1>` in the main app, the eight old type names, `className` on `BackButton` or `PageHeader`, Edit in a page header, and Send / Download PDF outside `DocumentMenu`.

- Old headers and old type names are gone from the app and the guide. `AGENTS.md` still names `ListPageHeader` and `EntityPageHeader`. Left alone: the prompt said not to commit a `next dev` change to `AGENTS.md`, and did not ask to edit that file.
- Assessment form, results and interview headers still have their own headings. Left, as the prompt asked.
- Client agreement card still has its own Download PDF. Left: it is not one of the document pages in this round.
- Nav labels such as "All Session Notes" and "Email Templates" stay in capitals. The wording table was about page titles and main buttons.
- Appointment Details still has its own Edit button in that card. It was already in the card on `main`, and the appointment page was not in the Step 3 card list. Left, and listed below.
- Practitioner membership Edit buttons stay on each membership, as the prompt asked.
- Step 0 scan found no extra real breach beyond the named exceptions.

## 3. Choices and assumptions

- Find / Reference on each list follows the prompt's examples. The other practice lists are Find. Professions, email variables and claim types are Reference. The client's claims page is the only client Reference list.
- Start assessment now uses `PageHeader`: small words "Start assessment", the client's name large. New assessment, edit assessment, results and the interview keep their own headers.
- New claim and new funding approval show "New …" as the large title, even when a client is already known. The prompt's exact words were "New claim", "New referral" and "New funding approval".
- Settings assessments title is "Assessment definitions", the sentence-case form of "Assessment Definitions".
- Calendar button "New Appointment" is "New appointment", so the main button is sentence case. The phone calendar still hides the visible title and the button, and keeps a title for screen readers.
- Send labels are "Send to client" and "Send report". Download stays available when there is no email. Send is disabled and the reason is in the menu.
- SAGE-SR still does not open the send panel by itself. A successful SAGE send still says "Email sent."
- Session note keeps "Edit / Create new version". Download PDF on a finalised note still shows even when no PDF path is stored, as on `main`.
- Treatment plan active status is "Active". Superseded stays "Superseded". Crisis plan inactive stays "Inactive".
- Report draft keeps "Continue editing". A finalised current report says "Edit".
- Document menu status is placed under the card by the shared menu, the same place as the Summary card's line.
- Agreement PDF upload no longer returns the storage message. It stays a named exception because the prompt listed it.

## 4. Anything unsure

- New claim opened from a client still shows "New claim" large, with no small words. PG-1's "new page with a name to show" would put the client's name large. The exact-words table asked for "New claim". Claude should confirm which wins when a client is already chosen.
- Appointment Details Edit is not on `CardCorner`. It was already in the card. Confirm whether the next round should move it onto the shared corner.
- `AGENTS.md` still lists the deleted headers.
- The signed-in screens were not opened. There is no database or sign-in in this environment.

## 5. Checks run, with results

- `npx tsc --noEmit` — pass.
- `npm run test:guards` — pass, including the new page-header guard and the back-arrow baseline for all 78 routes.
- `npm run build` — pass.
- Every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts` — 166 files, all pass.
- `npx eslint .` — 23 errors, 68 warnings. At or below 23 and 69.
- Phone-width check at 375 px and 1200 px — not run. The app needs a database and a signed-in practitioner, and neither is available here. Screens not opened: Clients, a client's appointments, client, professional, funding approval, treatment plan, crisis plan, report (draft and finalised), session note (draft, and finalised with a previous version), new claim, edit claim.

## 6. Noticed outside the round

- `AGENTS.md` still says pages use `ListPageHeader` and `EntityPageHeader`.
- Appointment Details Edit is still a page-local button, not `CardCorner`.
- Client agreement card still has its own Download PDF button.
- Side-menu labels are still in capitals.
- Unused imports that were already on `main` are still there: crisis-plan new and edit `Link`, practice edit `Link`, practitioner edit `Link`, email templates `EmailTemplateForm`, reports list `reportsListUrl`, client appointments `returnTo`.

## 7. All 78 pages

Words use made-up stand-ins: the client, the professional, the organisation, the practice, the practitioner. No real names.

| Route | Label | Header before | Header now | Buttons |
| --- | --- | --- | --- | --- |
| `/dashboard` | `overview:home` | Welcome, or Welcome and the practitioner's first name | Same words | None |
| `/calendar` | `overview:calendar` | Calendar. Button "New Appointment" | Calendar. Button "New appointment". On a phone the title is for screen readers only and the button stays hidden | Main button stays in the header, hidden on a phone |
| `/clients` | `list:practice-find` | Clients. "Add Client" | Clients. "Add client" | Main button stays in the header |
| `/appointments` | `list:practice-find` | Appointments. "Add Appointment" | Appointments. "Add appointment" | Main button stays in the header |
| `/session-notes` | `list:practice-find` | Session Notes | Session notes | None |
| `/reports` | `list:practice-find` | Reports | Reports | None |
| `/funding/claims` | `list:practice-find` | Claims. "Add Claim" | Claims. "Add claim" | Main button stays in the header |
| `/funding/approvals` | `list:practice-find` | Funding approvals. "Add Funding Approval" | Funding approvals. "Add funding approval" | Main button stays in the header |
| `/contacts/professionals` | `list:practice-find` | Professionals. "Add Professional" | Professionals. "Add professional" | Main button stays in the header |
| `/contacts/organisations` | `list:practice-find` | Professional organisations. "Add Organisation" | Professional organisations. "Add organisation" | Main button stays in the header |
| `/settings/professions` | `list:practice-reference` | Professions | Professions | None |
| `/settings/appointment-types` | `list:practice-find` | Appointment Types. "Add Appointment Type" | Appointment types. "Add appointment type" | Main button stays in the header |
| `/settings/email-templates` | `list:practice-find` | Email Templates. "Add Template" | Email templates. "Add template" | Main button stays in the header |
| `/settings/email-variables` | `list:practice-reference` | Email Variables | Email variables | None |
| `/settings/report-types` | `list:practice-find` | Report Types. "Add Report Type" | Report types. "Add report type" | Main button stays in the header |
| `/settings/assessments` | `list:practice-find` | Assessment Definitions | Assessment definitions | None |
| `/funding/claim-types` | `list:practice-reference` | Claim types | Claim types | None |
| `/funding/approval-types` | `list:practice-find` | Funding approval types. "Add Funding Approval Type" | Funding approval types. "Add funding approval type" | Main button stays in the header |
| `/practice` | `details:entity` | Practice / practice name / address or ABN. Edit in the header | Small words "Practice", practice name large, same grey line | Edit moved to the Practice details card |
| `/practitioner` | `details:entity` | Profile / practitioner name / registration. Edit in the header. "Add Practice" | Small words "Profile", practitioner name large, same grey line. "Add practice" | Edit moved to the Practitioner details card. Each membership keeps its own Edit |
| `/clients/[client_id]` | `details:entity` | Client details / client / date of birth | Same words | Summary menu stays. Trigger is now the shared hamburger |
| `/contacts/professionals/[professional_id]` | `details:entity` | Professional / name / profession. Edit in the header | Same words, no Edit in the header | Edit moved to the Details card |
| `/contacts/organisations/[organisation_id]` | `details:entity` | Professional organisation / name / type. Edit in the header | Same words, no Edit in the header | Edit moved to the Details card |
| `/clients/[client_id]/edit` | `form` | Edit details / client | Edit client / client | Save and Cancel stay on the form |
| `/clients/[client_id]/emergency-contacts/[contact_id]/edit` | `form` | Emergency contact edit / client / contact name | Edit emergency contact / client / contact name | Save and Cancel stay on the form |
| `/contacts/professionals/new` | `form` | Add professional | New professional | Save and Cancel stay on the form |
| `/contacts/professionals/[professional_id]/edit` | `form` | Professional edit / name | Edit professional / name | Save and Cancel stay on the form |
| `/contacts/organisations/new` | `form` | Add organisation | New organisation | Save and Cancel stay on the form |
| `/contacts/organisations/[organisation_id]/edit` | `form` | Professional organisation edit / name | Edit organisation / name | Save and Cancel stay on the form |
| `/practice/edit` | `form` | Practice edit / practice name | Edit practice details / practice name | Save and Cancel stay on the form |
| `/practitioner/edit` | `form` | Profile edit / practitioner name | Edit practitioner profile / practitioner name | Save and Cancel stay on the form |
| `/practitioner/memberships/new` | `form` | Add practice | New practice membership | Save and Cancel stay on the form |
| `/practitioner/memberships/[membership_id]/edit` | `form` | Practice membership edit / practice name / role | Edit practice membership / practice name / role | Save and Cancel stay on the form |
| `/clients/[client_id]/appointments` | `list:client-find` | Appointments / client / count. "Add Appointment" | Same small words, client large, count. "Add appointment" | Main button stays in the header |
| `/clients/[client_id]/session-notes` | `list:client-find` | Session notes / client / count. "New Session Note" | Same, "Add session note" | Main button stays in the header |
| `/clients/[client_id]/assessments` | `list:client-find` | Assessments / client / count. Start assessment menu | Same | Main control stays in the header |
| `/clients/[client_id]/reports` | `list:client-find` | Reports / client / count. "Create Report" | Same, "Add report" | Main button stays in the header |
| `/clients/[client_id]/claims` | `list:client-reference` | Client / Claims, referrals and funding / client | Small words "Claims, referrals and funding", client large | None in the header |
| `/clients/[client_id]/communications` | `list:client-find` | Communications / client / count. "Send Communication" | Same, "Send communication" | Main button stays in the header |
| `/clients/[client_id]/background` | `details:section` | Client background / client / intake line. Interview button | Same | Interview button stays in the header |
| `/clients/[client_id]/assessments/feedback` | `details:section` | Feedback / client / post-session line | Same | None |
| `/clients/[client_id]/background/interview` | `assessment:fill` | Interview header | Unchanged | Unchanged |
| `/clients/[client_id]/assessments/start` | `assessment:fill` | Assessments / Start assessment | Small words "Start assessment", client large | None in the header |
| `/clients/[client_id]/assessments/new/[assessment_code]` | `assessment:fill` | Assessment header | Unchanged | Unchanged |
| `/clients/[client_id]/assessments/edit/[instance_id]` | `assessment:fill` | Assessment header | Unchanged | Unchanged |
| `/appointments/[appointment_id]` | `details:record` | Appointment / client / date and time. "View Session Note" or "Create Session Note" | Same words. "View session note" or "Add session note" | Main button stays in the header. Details card Edit stays where it was |
| `/session-notes/[session_note_id]` | `document:read` | Session note / client / date. Status badge | Same | "Edit / Create new version" stays, now in the Status card corner. Download PDF and View previous version moved into the session note menu. The Session note line keeps "Version N" |
| `/clients/[client_id]/results/[result_id]` | `assessment:results` | Results header, Edit beside the title | Unchanged | Unchanged |
| `/clients/[client_id]/reports/[report_id]` | `document:read` | Report / client / title. Continue editing, or Edit / Create new version. Toolbar Send Report and Download PDF | Same words, no buttons in the header | Draft: Continue editing and the report menu on the Status card. Current finalised: Edit and the menu. Older version: menu only. Send report and Download PDF are in the menu |
| `/clients/[client_id]/reports/sage-sr/[report_id]` | `document:read` | Report / client / title. Toolbar Send Report and Download PDF | Same words | Send report and Download PDF moved into the report menu on the Status card. The panel still does not open by itself |
| `/clients/[client_id]/treatment-plan/[plan_id]` | `document:read` | Treatment plan / client / "vN - Created date". Badge "Current version" or "Superseded". Edit in the header. Toolbar | Small words "Treatment plan", client large, "Version N · date". Badge "Active" or "Superseded" | Edit moved to Meta details. Send to client and Download PDF moved into the treatment plan menu |
| `/clients/[client_id]/crisis-plan/[plan_id]` | `document:read` | Crisis plan / client / "vN - Created date". Active or Inactive. Edit in the header. Toolbar | Small words "Crisis plan", client large, "Version N · date". Active or Inactive | Edit moved to Crisis plan details. Send to client and Download PDF moved into the crisis plan menu |
| `/funding/claims/[claim_id]` | `details:record` | Claim / client / claim type. Edit in the header. "Add Funding Approval" on the approvals card | Same header words. "Add funding approval" | Edit moved to the Overview card. Add funding approval stays on the approvals card |
| `/funding/approvals/[approval_id]` | `details:record` | Funding approval / client / type. Edit in the header | Same words, no Edit in the header | Edit moved to Approval details, not Status |
| `/settings/appointment-types/[type_id]` | `details:record` | Appointment type / name / duration. Edit in the header | Same words | Edit moved to the Details card |
| `/settings/report-types/[type_id]` | `details:record` | Report type / name / template. Edit in the header | Same words | Edit moved to the Details card |
| `/settings/assessments/[assessment_code]` | `details:record` | Assessment definition / nickname | Same | No Edit, as today |
| `/funding/approval-types/[type_id]` | `details:record` | Funding approval type / name / claim type. Edit in the header | Same words | Edit moved to the Details card |
| `/appointments/new` | `form` | Redirect only | Redirect only | None |
| `/appointments/[appointment_id]/edit` | `form` | Redirect only | Redirect only | None |
| `/clients/[client_id]/reports/new` | `document:write` | Report / client / New report | Small words "New report", client large | Form buttons stay on the form |
| `/clients/[client_id]/reports/[report_id]/edit` | `document:write` | Report edit, or Report edit new version / client. New-version line kept | Edit report / client. New-version line kept | Form buttons stay on the form |
| `/clients/[client_id]/treatment-plan/new` | `document:write` | Treatment plan / client / New treatment plan | Small words "New treatment plan", client large | Form buttons stay on the form |
| `/clients/[client_id]/treatment-plan/[plan_id]/edit` | `document:write` | Treatment plan edit / client / saving line. Version badge | Edit treatment plan / client / "Version N · Saving creates version N+1 and archives prior versions." | Form buttons stay on the form |
| `/clients/[client_id]/crisis-plan/new` | `document:write` | Crisis plan / client / New crisis plan | Small words "New crisis plan", client large | Form buttons stay on the form |
| `/clients/[client_id]/crisis-plan/[plan_id]/edit` | `document:write` | Crisis plan edit / client / saving line. Version badge | Edit crisis plan / client / "Version N · Saving creates version N+1 and archives prior versions." | Form buttons stay on the form |
| `/funding/claims/new` | `form` | Add claim | New claim | Save and Cancel stay on the form |
| `/funding/claims/[claim_id]/edit` | `form` | Claim edit / client / claim type | Edit claim / client / claim type | Save and Cancel stay on the form |
| `/funding/approvals/new` | `form` | Add referral, or Add funding approval | New referral, or New funding approval | Save and Cancel stay on the form |
| `/funding/approvals/[approval_id]/edit` | `form` | Funding approval edit / client / type | Edit funding approval / client / type | Save and Cancel stay on the form |
| `/settings/appointment-types/new` | `form` | Add appointment type | New appointment type | Save and Cancel stay on the form |
| `/settings/appointment-types/[type_id]/edit` | `form` | Appointment type edit / name | Edit appointment type / name | Save and Cancel stay on the form |
| `/settings/report-types/new` | `form` | Add report type | New report type | Save and Cancel stay on the form |
| `/settings/report-types/[type_id]/edit` | `form` | Report type edit / name | Edit report type / name | Save and Cancel stay on the form |
| `/funding/approval-types/new` | `form` | Add funding approval type | New funding approval type | Save and Cancel stay on the form |
| `/funding/approval-types/[type_id]/edit` | `form` | Funding approval type edit / name | Edit funding approval type / name | Save and Cancel stay on the form |
| `/settings/email-templates/new` | `document:write` | Add email template | New email template | Save and Cancel stay on the form |
| `/settings/email-templates/[template_id]/edit` | `document:write` | Email template edit / name | Edit email template / name | Save and Cancel stay on the form |

Outside the registry, and left alone: `/`, `/login`, `/q`, `/q/[token]`, and the intake-interview redirect.

## Privacy

None. No new field, column or log entry. The baseline and this note use sample ids and stand-in words, not client names.

## PH.1.1

Branch still `test/ph1-headers`, from `5e6cf21feef9cf430210dd663f506f574f5b7cea`. That commit was still the head. Not merged to `main`. No migration. No database writes. The back-arrow record was not changed.

### What changed
- `MenuTriggerButton` passes on every property it is given. The menu's own ref sits on `DropdownMenuTrigger`. The ☰ menu opens again on plans, reports, session notes and the client page.
- `lib/ui/guard-tools.ts` and `lib/ui/as-child-guard.selftest.ts` — the child of `asChild` must be a plain element, or a component that spreads the properties it is given.
- `lib/testing/real-dom.tsx` and `components/shared/document-menu/document-menu.dom.selftest.tsx` — added as written, then the same test also taps a report with a chosen recipient, a session note's items, and checks that closing the send panel puts focus back on ☰. No check was loosened. No import or type change was needed.
- `jsdom` is a dev dependency, for tests only. The existing test-database guard also fails if app code imports `jsdom` or `lib/testing/`.
- `CardCorner`, `CardEditLink` and `CardEditButton` — Edit and ☰ are 28 px. The tap area stays 44 px and the two tap areas do not overlap. "Edit / Create new version" can wrap. Appointment Details Edit now uses the shared corner.
- `ClientPanel` uses the shared corner controls and no longer passes its own button classes.
- The disabled reason in the menu uses the same inset as the item above it.
- `page-header-guard.selftest.ts` — Edit is looked for inside the header action; document Send and Download PDF are checked on every `document:read` page and the components it draws; the old-type and list-label examples run through the real check; a `className` or a plain `Button` inside `CardCorner` fails.
- `PageHeader` treats the calendar by its label `overview:calendar`.
- `AGENTS.md` — the header line now names `PageHeader`.
- Page header blocks were lined up. No other change on those pages.
- Design guide PG-7, PG-8, GU-9, GU-10 and the change log.

### Completeness check
Searched for `MenuTriggerButton`, `asChild`, `min-h-11` inside card corners, plain `Button` inside `CardCorner`, and `ListPageHeader`.

- The menu button now spreads its properties. The new guard passed across `app/` and `components/`.
- "New claim" stays the large title when a client is already chosen.
- Practitioner membership Edit buttons stay on each membership, as in PH.1. They are not in `CardCorner`.

### Choices
- Client panel Open and Expand use shared corner controls, so the corner guard can reject a plain `Button` without changing those words.
- The tap layer grows only above and below, so Edit and ☰ can sit 8 px apart without their 44 px areas overlapping.
- A component imported from outside the repo, such as `Link`, is taken to pass properties on. A component in this repo must spread them.
- `lib/testing/real-dom.tsx` stayed exactly as written. The user-message guard already leaves test helpers alone in the plain-error guard; it now also leaves `lib/testing/` and `*.selftest.tsx` alone, because that file reads a caught error's message to report a failed find. App code still cannot import it.

### Checks
- `npx tsc --noEmit` — pass.
- `npm run test:guards` — pass, including the asChild guard and the menu tap test. The back-arrow baseline still matches all 78 routes.
- `npm run build` — pass.
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts` — 168 files, all pass.
- `npx eslint .` — 23 errors, 68 warnings.
- Phone-width check — not run. This environment has no database or sign-in.

### Noticed
- Some `data={{` lines inside a page header still indent their inner lines by four spaces, left from the earlier block. The attributes themselves line up.

### Privacy
None. The tap test uses sample ids and `sample@example.com`. No client record is read.

