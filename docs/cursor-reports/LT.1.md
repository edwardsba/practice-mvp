# Round LT.1 — one shared list, set by the type of page

Branch: `test/lt1-lists` from `main` at `c3cf84a55d54469d46fc46997b7ddbb287867856`. `main` had not moved. No migration. No database writes. Not merged to `main`.

## 1. What changed

### Step 0
- `components/ui/card.tsx` and `components/shared/card-corner/card-corner.tsx` — the corner centres on the card heading. Heading height is unchanged. ClientPanel was not given its own alignment.
- `lib/ui/page-header-guard.selftest.ts` — a `document:read` page fails if it passes any `action` to `PageHeader`. A class passed by spread inside the card corner fails.
- `lib/ui/guard-tools.ts` — class names passed by spread are read, including `{...{ className: "h-11" }}`.

### Step 1
- `components/shared/record-list/` — `RecordList`. The page label sets slim rows, cards or a table. It takes no look.
- `lib/ui/record-list.ts` — the design for each label. Home is cards at every width. The client's claims label is not drawn by `RecordList`.
- `components/shared/details/record-card.tsx` — a card can show a status under the facts, a second status with its label, and a problem state using the shared red.
- `lib/testing/real-dom.tsx` — `listView` finds the phone or table view.
- `components/shared/record-list/record-list.dom.selftest.tsx` — taps the real list for each label.

### Steps 2 to 4
Find, Reference, and nested lists that fitted the rules now use `RecordList`. Search, filters, empty messages, links and permissions stay. The client's claims page is unchanged.

### Documentation and guard
- `docs/design-guide.md` — LS-1, LS-5, LS-6, NV-1, GU-9, DP-6, DP-8, change log. The client's claims exception is written with its reason: approvals sit inside their claim.
- `lib/ui/record-list-guard.selftest.ts` — added to `npm run test:guards`.
- This round note.

## 2. Completeness check

Searched for `components/ui/table`, raw `<table>`, list pages without `RecordList`, and status words shown as plain text.

Still tables, left as they are:
- Score tables: results, reports, session notes (risk, ongoing assessments, targets) and assessment summaries.
- The calendar.
- The lists in section 4 below, stopped for Ben.

The client's claims page still uses its folding cards.

## 3. Choices and assumptions

- Clients keep First name and Last name as table columns. On a phone the name is last name, first name. The next appointment shows the date only, with its label. Time is a hidden column so the table still has the time.
- On Appointments, Session notes and other practice lists, Client is the first table column. The other columns keep their order after that.
- Reports now use `StatusBadge` with `REPORT_STATUS_CONFIG`. The words stay Finalised and Draft. Draft was an outline badge; the map uses the attention colour. Claude should confirm that colour change.
- Claim approvals on the claim page now use `StatusBadge` with `FUNDING_APPROVAL_STATUS_CONFIG`. The words stay Active, Expired, Exhausted and Cancelled. They were plain text.
- Professionals keep organisation names as a fact. Address is a hidden column, so the table now has an Address column. Profession is shown before organisation names, matching the phone fact order.
- Organisations show type as the fact. Address is hidden, so the table columns are Name, Organisation type, Address.
- Assessment questions show the options line as an Options fact, because a card shows everything and the old table used a second row.
- Communication preferences sit on the client's Communications page, whose label is `list:client-find`. `RecordList` therefore draws slim rows on a phone, not the larger cards used on Overview and Details pages.
- Feedback over time marks a session with negative feedback as a `problem`. The shared list uses the red from `lib/ui/status-colours.ts`. Scores keep their labels on the card.
- A client's session note PDF stays in the table. On a phone it is left out; the note's menu still has Download PDF.
- SAGE-SR reports show "—" for funding approval on the list, and the SAGE-SR report page has no funding approval line. The list was still converted, because the hidden value is empty.

## 4. Left alone, for Ben

| List | Why it was left |
| --- | --- |
| Appointment types | Status is plain Active / Inactive. No status map has those words for this list. Hidden details do show on the type page: Name, Claim type, Reference number. |
| Email templates | Status is plain Active / Inactive, with no map. Has action button is not shown on the edit form for system templates. |
| Assessment settings | Status is plain Active / Inactive, with no map. Code, questions, and who can complete it do show on the definition page. |
| Client communications | Status is plain Sent / Failed, with no map. To and subject do show in the dialog the row opens. |
| Claim page: appointments | Each row has two links: the appointment, and the approval. |
| Claim page: reports | Status is the raw stored word. The row's link is View. |
| Funding approval: reporting | Each row has View or Create report. The rest of the row opens nothing. |
| Appointment type: fees | Status is plain Active / Inactive, with no map. End date shows Current when there is no end. |
| Client claims | The approved exception. Folding cards stay. |

The record-list guard names those leftover tables, with the reason, so the guard can pass while they wait for Ben.

## 5. Lists converted

Sample wording only. No client names.

| Page | Label | Phone | Shows | Hides on a phone | Where the hidden detail shows |
| --- | --- | --- | --- | --- | --- |
| Clients | `list:practice-find` | Slim rows | Last name, first name; Next appointment date; status | Time, email, phone, date of birth | Client page: next appointment, contact email and phone, date of birth in the header |
| Appointments | `list:practice-find` | Slim rows | Client; date, time, duration; status; Session note | Location | Appointment Location |
| Session notes | `list:practice-find` | Slim rows | Client; date, time; status | PSQ, ASQ | Session note Status card |
| Funding approvals | `list:practice-find` | Slim rows | Client; approval type; Progress; Reporting | Start and end dates | Approval details |
| Claims | `list:practice-find` | Slim rows | Client; start date, claim type | End date | Claim Overview |
| Reports | `list:practice-find` | Slim rows | Client; date, type; status | Funding approval | Simple report: Linked funding approval. SAGE-SR: always empty on the list |
| Professionals | `list:practice-find` | Slim rows | Name; profession, organisation names | Organisation address | Professional organisation Address |
| Organisations | `list:practice-find` | Slim rows | Name; type | Address | Organisation street and postal address |
| Funding approval types | `list:practice-find` | Slim rows | Name; claim type | Sessions, duration | Approval type details |
| Report types | `list:practice-find` | Slim rows | Name; template | Nothing | — |
| Client appointments | `list:client-find` | Slim rows | Date and time; mode; status; Session note | Funding approval | Appointment Claim card |
| Client session notes | `list:client-find` | Slim rows | Date and time; status | PSQ, ASQ, PDF | Status card; Download PDF in the note menu. Table keeps Download |
| Client assessments | `list:client-find` | Slim rows | Date; type, Score, severity or risk | Nothing | — |
| Client reports | `list:client-find` | Slim rows | Date; type; status | Funding approval | Same as practice reports |
| Email variables | `list:practice-reference` | Cards | Variable; description, example | Nothing. Opens nothing | — |
| Professions | `list:practice-reference` | Cards | Profession | Nothing. Opens nothing | — |
| Claim types | `list:practice-reference` | Cards | Claim type name | Nothing. Tap opens the edit form in place | — |
| Home, Today's appointments | `overview:home` | Cards at every width | Time and client; location; PSQ | Nothing | — |
| Communication preferences | on `list:client-find` | Slim rows | Type; modality, opted out | Nothing | — |
| Feedback over time | `details:section` | Cards | Date; Positive, Negative | Nothing. Negative feedback is a problem state | — |
| Appointment fees and claim | `details:record` | Cards | Every fee and claim value | Nothing | — |
| Claim approvals | `details:record` | Cards | Start, type, sessions, status | Nothing | — |
| Funding approval appointments | `details:record` | Cards | No., date, time, status, PSQ, session note | Nothing | — |
| Professional referrals | `details:entity` | Cards | Date, client, approval type, claim type | Nothing | — |
| Organisation people | `details:entity` | Cards | Name, phone, email | Nothing | — |
| Approval type requirements | `details:record` | Cards | Appointment no., report type | Nothing | — |
| Assessment questions | `details:record` | Cards | Number, question, type, required, options | Nothing | — |
| Practitioner hours | `details:entity` | Cards | Day, start, end, mode | Nothing | — |

## 6. Checks run, with results

- `npx tsc --noEmit` — pass.
- `npm run test:guards` — pass, including the record-list guard, the tap test, and the back-arrow baseline for all 78 pages.
- `npm run build` — pass.
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts` — 170 files, all pass.
- `npx eslint .` — 23 errors, 68 warnings.
- Phone-width check at 320, 375 and 1200 px — not run. The app needs a database and a signed-in practitioner, and neither is available here. The shared list wraps long text and uses CSS at 640 px. The screens were not opened.

## 7. Noticed outside the round

- Appointment types still show the No-show label under the nickname, as a plain outline badge.
- Client appointments still has an unused `returnTo`.
- Reports list Draft was an outline badge before this round.

## Privacy

None. No new field, column or log entry. Tests and this note use sample ids and stand-in words. No client names.
