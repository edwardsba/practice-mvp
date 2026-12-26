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
- A client's session note PDF is the action column. On a phone the Find list leaves it out; the note's menu still has Download PDF. The table shows Download.
- SAGE-SR reports show "—" for funding approval on the list, and the SAGE-SR report page has no funding approval line. The list was still converted, because the hidden value is empty.

## 4. Left alone, for Ben

LT.1.1 moved the eight lists that this section had left as tables. The client's claims page is still the approved exception. Folding cards stay.

| List | What LT.1.1 did |
| --- | --- |
| Appointment types | RecordList. Nickname, with the word No-show after it. Duration and Current Fee. Active / Inactive from `ACTIVE_STATUS_CONFIG`. Name, Claim Type and Item No. stay hidden on a phone; the type page shows Name, Claim type and Reference number. |
| Email templates | RecordList. Name, Subject, Has action button, status. Opens the edit form. |
| Assessment definitions | RecordList. Name and Template. Code, Questions, Client completable and Practitioner completable stay hidden on a phone; the definition page shows them. |
| Client communications | RecordList. Date, Type, Sent / Failed. To and Subject show in the dialog the row opens. The dialog uses `COMMUNICATION_STATUS_CONFIG`. |
| Claim page: appointments | RecordList. Date, Time, Location, Approval as plain text, appointment status. The approval is no longer a second link. The same page lists the approvals, and each opens. |
| Claim page: reports | RecordList. Date, Report, report status. The row opens the report. The PDF column, which only said View, is gone. |
| Funding approval: reporting | RecordList. Session, Report Type, Requirement Status, Report Status. A linked report opens. With no report, the row opens nothing and the action is Create report. |
| Appointment type: fees | RecordList. The table keeps Fee, Tax, Total, Start Date, End Date, Status. Start Date is the name. End Date shows Current when there is none. The row opens nothing. |
| Client claims | The approved exception. Folding cards stay. |

The record-list guard no longer names leftover tables.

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

## LT.1.1 — finish the one shared list

Branch stayed `test/lt1-lists` at `fbcf6b65bae0ebc69e8ee10426afb8bba481df49`. Not merged to `main`. No migration. No database writes.

### What changed

- `components/shared/record-list/record-list.tsx` — a status cell is `{ status, statusMap }`. `RecordList` draws `StatusBadge`. No status is left out on a phone or a card, and stays "—" in the table. A fact that is Yes, No, a number, money, a progress count or a status gets its label once. A name that is only a number gets its label. `part: "action"` is a table column and the card button. A Find list leaves the action out on a phone. `phoneName` sets the phone name order. A fact is text, a number or a status.
- `lib/session-notes/format.ts` — `psqListStatus` and `asqListStatus` turn "not sent" and "not done" into no status.
- `lib/status/index.ts` — `ACTIVE_STATUS_CONFIG`, `COMMUNICATION_STATUS_CONFIG`, and the treatment and crisis plan maps. Status words live here.
- The eight leftover lists now use `RecordList`. See section 4.
- Score tables moved out of the results page and the session note page, into `components/assessments/answers/assessment-result-page.tsx` and `components/session-notes/btp-targets-table.tsx`. The look is unchanged. The results page re-exports that component.
- `lib/ui/record-list-guard.selftest.ts` — catches a hand-built record list, a role table, a Table re-export, another page's address, a table on a page file, unread columns, a badge in a cell, and a status map or Active badge written on a page. `LIST_PAGE_EXCEPTIONS` keeps only the client's claims page.
- Appointment, professional and organisation details take `page` from the page or the record panel, because those details open on more than one page.
- Design guide LS-1, LS-6, CL-7, GU-9 and the change log.
- `components/shared/record-list/record-list.dom.selftest.tsx` — empty status, labels, a number name, the action, and Create report.

### Completeness check

Searched for table imports, `PsqStatusBadge` and `AsqStatusBadge` in lists, `part: "hidden"`, leftover "left:" lines, status maps outside `lib/status`, and mapped lists of links.

The eight lists are converted. Hidden details checked: appointment type Name, Claim type and Reference number; assessment Code, questions, Client completable and Practitioner completable; communication To and Subject. Each shows on what the row opens.

Still not record lists, left as they are: menus, answers, family trees, document text, Start assessment, version history, and the client's claims folding cards.

`components/clients/referral-funding-quick-view.tsx` is a repeated item that links to a claim or approval. It was not changed. Claude should say whether it becomes `RecordList`.

### Choices and assumptions

- The No-show word follows the nickname. A badge cannot sit in a list cell.
- Fee table columns keep their old order. Start Date is the name.
- A linked reporting row opens the report. The Linked Report column no longer says View. Create report is the action when there is no report.
- Claim report status uses `REPORT_STATUS_CONFIG`, so the word is Draft or Finalised.
- The results page file re-exports the results component, so the page file is not a table exception.
- The record panel passes the record's own page address, so a list inside those details keeps the record's design when the panel opens from another page.

### Anything unsure

- Claude should check the No-show word beside the nickname, and the referral quick view.
- Claim report Draft now uses the report status map.

### Checks

- `npx tsc --noEmit` — pass.
- `npm run test:guards` — pass, including the record-list guard, the tap test, and the back-arrow baseline for all 78 pages.
- `npm run build` — pass. The results route still builds from the re-exported page.
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts` — 170 files, all pass.
- `npx eslint .` — 23 errors, 67 warnings.
- The client's claims page keeps its folding cards. The claim status pill still says Active or Inactive, with the same colours.
- Phone-width check at 320, 375, 700 and 1200 px — not run. The app needs a database and a signed-in practitioner, and neither is available here. The screens were not opened.

### Noticed outside the round

- Appointment types still showed No-show as an outline badge before this round. A list cell cannot hold a badge.
- Client appointments still has an unused `returnTo`.

## LT.1.2 — a status always sits beside its own label

Branch stayed `test/lt1-lists` at `b986287169d5431d4ecc7b4fa4c2c630f18f8472`. Not merged to `main`. No migration. No database writes.

### What changed

- `components/shared/record-list/record-list.tsx` — a fact is text or a number. A status or second-status column takes a status, or nothing. Each second-status column draws its own line, in column order, after the main status. A status is not drawn in the facts line.
- `components/shared/details/record-status-line.tsx` — the shared line used by the slim row and the card. The label and the status stay together.
- `components/shared/details/record-card.tsx` — takes a list of extra status lines.
- `app/funding/approvals/[approval_id]/page.tsx` — PSQ is a second status. It was the only list that passed a status as a fact.
- `lib/session-notes/format.ts` — `psqListStatus` and `asqListStatus` return the whole cell, or nothing.
- The results page is back in `app/clients/[client_id]/results/[result_id]/page.tsx`. Only the score tables moved, into `components/assessments/answers/assessment-result-score-tables.tsx`.
- `lib/ui/record-list-guard.selftest.ts` — catches a status on a card fact, a hand-built record list in a component, `export *` from the table, a status map under any name, a Badge status word including through a variable, and a drawn cell forced with `as never`, `as any` or a spread. A table exception cannot be a page or the default export of one.
- `components/clients/referral-funding-quick-view.tsx` stays. Reason: decided with cards and sections.
- Design guide LS-1, LS-6, GU-9 and the change log.
- The tap test checks that a status is not in the facts line, that two extra statuses each have their own labelled line, and that an empty one leaves none.

### Completeness check

Searched every list for a status passed as a fact, name or card column. Only the funding approval appointments list did that, and PSQ is now a second status. Hidden PSQ and ASQ on the session note Find lists stay hidden, because only the table shows them.

Searched components for a repeated item that links to a record. `referral-funding-quick-view.tsx` is one. It was left, and named with its reason. The client's claims folding cards stay, as the approved exception.

### Choices and assumptions

- The record panel and the appointment details keep the same extra status lines, because they use the shared list.
- Score tables that shared the same item-and-response table use one component, so the look stays the same.
- Reporting status maps stay in `lib/funding/reporting-status.ts`. The new map check covers pages and components.

### Anything unsure

- Ben should confirm the referral quick view stays as cards and sections.
- The results page was compared by keeping the same table markup. The screens were not opened here.

### Checks

- `npx tsc --noEmit` — pass.
- `npm run test:guards` — pass, including the back-arrow baseline for all 78 pages.
- `npm run build` — pass.
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts` — 170 files, all pass.
- `npx eslint .` — 23 errors, 67 warnings.
- The back-arrow baseline for all 78 pages did not change.
- Phone-width check — not run. The app needs a database and a signed-in practitioner.

### Noticed outside the round

- Client appointments still has an unused `returnTo`.

## Privacy

None. No new field, column or log entry. Tests and this note use sample ids and stand-in words. No client names.
