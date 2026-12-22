# Round DP.1 — saved information is shown one way, everywhere

Branch: `test/dp1-details` from `main` at `ab653f3` (FD.3 merged). `main` had not moved. No migration. No database writes. Not merged to `main`.

`main` is the reference for which details there are, their labels, values, order, links, buttons and permissions. This round changes how saved information looks, and the empty wording named in the prompt.

## 1. What changed

- **Shared kit** (`components/shared/details/`): `DetailList` / `DetailLine`, `EmptyValue`, `ValueLink`, `ValueButton`, `LongTextValue`, `AnswerList`, `RecordCard`. None takes `className`, `style` or width. `wideLabel` is only for the results view. `indent` keeps assessment follow-ups indented. An action beside a value uses the `action` slot.
- **Link colour:** `linkTextClass` in `lib/ui/status-colours.ts` (blue, links only, with a dark-mode value). `--primary` is unchanged.
- **Pages and panels** now use those parts for saved details: client page and contact card, practice, practitioner, organisation, professional (including each organisation’s six details), appointment, claim, funding approval, approval / appointment / report types, assessment settings, claims and funding cards, saved report status, SAGE-SR report status, session note status, communications dialog, communication preferences, treatment plan view, crisis plan view, assessment details card, results summary, results answers, SAGE-SR metrics, PSF summary, interview and Background rows, side-panel info, demographics and history reading views, emergency and medical contacts.
- **Old copies removed:** `ClientPanelField`, `ClientPanelFields`, `ReadOnlyField` (shared and the communications copy), `LinedValue`, `Facts`, `PersonCard`, `TappableContactCard`, `InterviewLinedRow`. `PanelInfoFields` now draws `DetailLine` rows.
- **Forms:** the locked Client line on Assessment details, and the locked Practice name on Edit membership, are `LockedField` (FD-9).
- **Guide:** section 17 Details (DP-1 to DP-8), GU-9 shared parts list, GU-10, and updates to LS-1, LS-3, LS-4, TX-3, BT-5, BT-6, IV-1, AT-4, AT-23. Change log row for DP.1. Always-on rule `.cursor/rules/shared-parts.mdc`. One pointer in `AGENTS.md`.
- **Guard:** `lib/ui/details-guard.selftest.ts`, included in `npm run test:guards`. No allowlist. `lib/ui/details.selftest.ts` covers empty wording, bullets, a card with and without an arrow, and both tappable values.

## 2. Completeness check

Searched for `<dt>` / `<dd>`, `ReadOnlyField`, `ClientPanelField`, `LinedValue`, `TappableContactCard`, `PersonCard`, `Facts`, `InterviewLinedRow`, and hand-written “Not recorded” / “None recorded” in `app/` and `components/`.

- After the changes, `<dt>` / `<dd>` remain only in `components/shared/details/detail-line.tsx`.
- Hand-written empty wording remains only inside `EmptyValue`. Pages that still compare a summary string do so through constants in `lib/`.
- Left alone, as the prompt asked: tables of many records (including dashes in those tables), page headers, Edit buttons, card folding, status colours, tree lines, dates, and report / plan / session note documents with PDFs and emails. `lib` formatters that still return “Not recorded” or “—” for documents and summaries were not rewritten.
- Session note operational cards (MSE, LRAMP, crisis plan, treatment plan progress) are action blocks, not label-and-value details. Left as they are and listed below.

## 3. Comparison with `main`

Only looks and empty wording differ, except the items named under Choices. Labels, value sources, link targets, buttons and permissions match `main`.

### Client page

| Label | Value source | Link / action | Empty on `main` | Empty now |
| --- | --- | --- | --- | --- |
| Client status | `ClientStatusControl` | unchanged | — | — |
| Next appointment | next appointment date, time, location | `/appointments/{id}` | No upcoming appointment | Not recorded |
| Attendance | attendance badge | — | — | — |
| Notes | `client.notes` | — | None recorded, in a scroll box | Not recorded, full text, no box |
| Phone, Email, Address | contact record | — | None recorded | Not recorded |
| Communication | `formatCommunicationSummary` | opens Personal details panel | — | same, as `ValueButton` |
| Emergency contacts | each contact’s name, role, phone, email | none on this page | None recorded | None recorded, as cards with no arrow |
| Main GP | main contact name and organisation | — | Not recorded | Not recorded |
| Prescribing doctor | supervisor names; “No medication” when taking none | — | Not recorded / No medication | same; names are bullets |
| Crisis plan | active plan summary | plan page, or Create crisis plan | Create crisis plan was the value | Not recorded, with Create crisis plan beside it |
| Risk | latest ASQ | — | No ASQ on file | Not recorded |
| Relationship, Children, Living situation, Occupation | background summary | — | Not recorded | Not recorded |
| History | background summary | — | None recorded | None recorded |
| Intake interview | background summary | — | Not yet completed | Not yet completed |
| Diagnosis | placeholder | — | Diagnosis — coming soon | same |
| Therapeutic target | active plan | — | None recorded | Not recorded |
| SMART goals | count of goals | — | No SMART goals set | None recorded |
| Treatment plan | no active plan | — | No treatment plan | Not recorded |
| Feedback | latest PSF | — | No PSF on file | Not recorded |
| Stressors | stressors summary | — | None recorded | None recorded |

### Other details pages

| Page | Labels kept | Empty wording |
| --- | --- | --- |
| Practice | Practice name, Location nickname, Timezone, ABN, Phone, Fax, Email, Website, Address | — → Not recorded |
| Practitioner | Name, Registration, Phone, Email, Calendar hours, Desktop interval; membership Practice, Role, Medicare provider number. Report signature and introduction are long text | — → Not recorded |
| Organisation | name, type, phone, fax, fax email, email, secure messaging, website, street, postal. Linked professionals stay a table | — → Not recorded |
| Professional | Name, Profession. Each organisation: Organisation (link), Address, Medicare provider no., Secure messaging, Direct phone, Direct email. Referrals stay a table | — → Not recorded |
| Appointment | Client (link), Date & time, Mode, Location, Status control, Cancelled, Reminder, Pre-session battery, Post-session feedback, Welcome email. Notes are long text. Fees and Claim stay tables | Notes — → Not recorded. “Reminder not yet sent”, “Online”, “Not sent” kept |
| Claim | Client (link), Claim type, Medicare / NDIS / insurance fields, Start date, End date | — → Not recorded |
| Funding approval | Reporting status, Appointment progress, Expiry; Client (link), type, Referrer, dates, appointments; claim fields | — → Not recorded. “No requirements” and “No end date set” kept. “No limit” kept on the approval type |
| Appointment type, report type, approval type, assessment settings | same labels | — and “None” → Not recorded. Instructions and Description are long text |
| Saved report / SAGE-SR status | Linked funding approval, Linked reporting requirement, Report status, Report date | — → Not recorded |
| Session note status | Client, Session note actions, Appointment, Next appointment, Questionnaires | missing next appointment → Not recorded, with Schedule appointment beside it |
| Communications dialog | Template type, Sent at, Status, To, CC, BCC, Subject; Message is long text; Error message kept | Message — → Not recorded |
| Communication preferences | Global contact opt-out, Online booking permitted. The type table stays | — |
| Treatment plan view | Start date, End date, Report date; Diagnosis and Therapeutic target as long text; SMART goals, modalities, tools as bullets; suicide attempts, medication, crisis plan | — and None selected → Not recorded / None recorded. “No suicide attempts recorded” and “No current crisis plan” → empty wording |
| Crisis plan view | Client, Date of plan. Emergency contacts are cards (name, role, phone, email), not a table, and do not open anything. Section lists are bullets | — and None selected and “No emergency contacts.” → empty wording |
| Assessment details card | client name, date, and on results “Completed by …” | — |
| Results | summary lines; each question and answer, with reference, indent and folding; “Not answered” kept | — |
| Interview / Background | same rows, client lines, Use, Keep, Confirm. Yes / No lines unchanged. Emergency contacts and other professionals are cards that open the same editor | Not recorded / None recorded via `EmptyValue` |
| Side panel info | every field, empty or not; Connected cards open the same item | Not recorded |
| Demographics and history reading views | same labels and order. History Description is long text | empty → Not recorded |

## 4. Choices and assumptions

- Emergency contacts on the client page became cards so they use the person template. They still do not open a contact, because nothing opened one on `main`.
- Crisis plan contacts left the table because the prompt names them as record cards. Empty role, phone and email are left off the grey line.
- Interview and Background rows now use the left-label detail line. Client lines, colours and 44 px taps stay. Yes / No rows keep their own layout.
- A professional’s organisations stay as detail lines under the organisation name, so all six details remain.
- `ValueButton` is a keyboard-operable control that can hold a list of answers without nesting a list inside a button.
- `indent` is a named results setting, alongside `wideLabel`, so follow-up questions stay indented without a page class.
- Membership Practice name on the edit form is `LockedField`, because it is inside a form.
- Guard has no allowlist. Documents were left with their own wording, and the guard only flags the quoted empty phrases in pages and components.

## 5. Anything unsure

- Client page Notes now say “Not recorded” rather than “None recorded”, because notes are one detail.
- Therapeutic target, SMART goals, treatment plan, risk and feedback empty phrases were treated as empty detail values.
- Crisis plan section pairs now stack in one column. They used to sit side by side from a large screen.
- Who raised you still uses its own interview line; only the empty words use `EmptyValue`.
- Claude should open a client, a result, the interview and a crisis plan on a phone and check wrapping.

## 6. Checks

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed, including the new details guard and selftest
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: 145 passed
- `npx eslint .`: 23 errors, 69 warnings
- `npm run build`: passed
- Phone width: practitioner pages could not be opened. This machine has no database URL or Supabase keys, and the prompt forbids database writes. A 375 px render of the shared parts, using the built CSS, showed a 60-character email, a long address and a 120-character word wrapping, with no sideways overflow. Screenshot: `/opt/cursor/artifacts/dp1-details-375.png` (not committed).

## 7. Noticed outside the round

- Session note page cards for MSE, LRAMP, crisis plan and treatment plan progress still use their own lines and links.
- Many list tables still use `text-primary` for row links. Tables were left for a later round.
- `lib` summaries still produce “Not recorded”, “None recorded” and “—” for documents and for a few page comparisons.
- Header subheadings still say things like “No claim type” and “No profession set”. Headers were left alone.

## Privacy

None. No new field, log, URL or store. The same details are shown to the same signed-in practitioner.

# DP.1.1 — fix the shared details parts

Continued on `test/dp1-details` from `dec0f23`. `main` was not merged. No migration. No database writes.

Claude’s 375 px check found layout faults in the shared parts. Those parts were fixed. Page edits only moved content into the right slot, or put long text back in its order on `main`.

## What changed

- `DetailList` drops the top padding on the first line and the bottom padding on the last.
- `DetailLine` accepts only a label or only a value, and that line spans both columns. An action sits on its own line underneath, across the row. Outside a `DetailList`, the line wraps itself in a `<dl>`.
- `ValueLink` and `ValueButton` line up with the label. The 44 px tap area is an invisible layer, so the row stays its normal height.
- `LongTextValue` is a line of the list, with `<dt>` and `<dd>`. Its label can be left out.
- `EmptyValue` is 14 px everywhere.
- The results section box has its own padding. Interview rows keep `space-y-1.5` and bottom padding.
- The two remaining treatment-plan bullet lists use `AnswerList`.
- DP-1, DP-3 and DP-4 were updated. The guard still has no allowlist, and now also catches a button or form in a detail value, empty wording written as text, and `list-inside` in a view.

## Detail lines whose content moved

| Place | Before DP.1.1 | Now |
| --- | --- | --- |
| Appointment, Pre-session battery | Status words, button and message were all in `value` | Status words are the `value`. The button and its message are the `action` |
| Session note, Session note | Download PDF, Edit / Create new version, Version and View previous version were all in `value` | `Version N` is the `value`. Download PDF, Edit / Create new version and View previous version are the `action` |
| Appointment, Welcome email | Already in `action` | Unchanged. The action now sits under the value |
| Session note, Next appointment | Already in `action` when there is no next appointment | Unchanged |
| Client page, Crisis plan | Already in `action` when there is no plan | Unchanged |

Long text put back inside its list, in the order on `main`: client Notes, appointment Notes, assessment Instructions and Description, claim-card Comments, sent Message, history Description, practitioner Report signature and Report introduction, treatment-plan Diagnosis and Therapeutic target. The Diagnosis card leaves out the “Diagnosis” label, because the card title already says it.

## Checks

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: 145 passed
- `npx eslint .`: 23 errors, 69 warnings
- `npm run build`: passed
- Phone width: practitioner pages still could not be opened (no database). A 375 px render of the fixed parts showed “Not sent” on one line, the welcome and pre-session buttons under their values, long text inside the list, a full-width subheading and summary line, and no sideways overflow.

## Privacy

None.

# DP.1.2 — one status per detail line

Continued on `test/dp1-details` from `281495a`. `main` was not merged. No migration. No database writes.

On a session note, the Questionnaires line put PSQ and ASQ side by side in one value, set never to wrap. At phone width the second badge ran off the card. DP-1 now says one detail per line.

## What changed

- The session note status card shows two ordinary lines, in the same place: **PSQ**, then **ASQ**. Each value is that questionnaire's status badge. The badges, their words and their colours are unchanged.
- When there is no status, `PsqStatusBadge` and `AsqStatusBadge` still decide that from the same check they already used (`not_sent` and `not_done`). On a detail line they show `EmptyValue` ("Not recorded"). In tables, the calendar, the dashboard, the funding approval page and the report form they still show "—".
- Download PDF, Edit / Create new version and View previous version stay where DP.1.1 put them.
- DP-1 gained the one-detail rule. The guard, still with no allowlist, fails when a `DetailLine` value holds more than one status badge or status control, or a `flex`, `grid`, `gap-`, `nowrap`, `w-` or `min-w-` class.

## Search

Every `DetailLine`, `LongTextValue` and `RecordCard` was searched again for content that sets its own row, gap, width or no-wrap.

| Place | What was found | What was done |
| --- | --- | --- |
| Session note, Questionnaires | Two labels, two badges, `flex`, `gap` and `nowrap` in one value | Split into the PSQ and ASQ lines |
| Funding approval, Appointment progress and Expiry | Each progress bar used `w-full` on the value | The class was removed. A block already fills the value column, so the bar still spans it. Nothing else on those lines changed |
| Other detail lines, long text and record cards | None | — |

Nothing was left for Ben.

## Checks

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: 145 passed
- `npx eslint .`: 23 errors, 69 warnings
- `npm run build`: passed
- Phone width: the session note page could not be opened (no database). A render of the status card at 375 px and 320 px covered every PSQ status (not sent, Sent, Completed) with every ASQ status (not done, Completed), including both Completed and both empty. Empty lines said “Not recorded”. No badge left the card and the page did not slide sideways.

## Privacy

None. No new field, log, URL or store. The same statuses are shown to the same signed-in practitioner.

# DP.1.3 — one card for each professional, and no bullet for one answer

Continued on `test/dp1-details` from `17a098f`. `main` was not merged. No migration. No database writes.

Treating professionals were drawn three ways. They now use one shared component, `TreatingProfessionals`. Emergency contacts use the same record card, with the role above the name. One answer in `AnswerList` is plain text.

## What changed

- `RecordCard` accepts an optional `role`: 12 px, muted grey, sentence case, above the name. With a role and no name, the card shows `EmptyValue`, or a real answer such as "No medication", in place of the name. A screen reader reads role, name, then details. A card with no role looks as it did.
- `TreatingProfessionals` decides who is shown, in order, and with which role. Client details, Background and the edit form use it. The old summary, the two detail lines, the "Other professionals" heading, and the separate name lookups are gone.
- One person who is both main GP and prescribing doctor shows once, first, as "Main GP · Prescribing doctor". Each further prescribing doctor gets a card. Client details still shows only the main GP and the prescribing doctors.
- "Supervises medication" is no longer on the grey line. The role says it. The edit form still uses that fact to block removal.
- Emergency contacts on Client details, Background, the edit form and the crisis plan put the saved role above the name. Phone and email stay on the grey line. With no role, there is no role line. Family tree and connected people cards are unchanged.
- `AnswerList` shows one item as plain text. Two or more keep a bullet each.
- "Add treating professional" on Background is unchanged.
- The interview's medical-contacts form now receives the medication record, so its cards use the same prescribing doctors as the Background summary. What is saved is unchanged.
- DP-5, DP-6 and DT-6 were updated. The shared component is on the GU-9 list. The guard, with no allowlist, fails when a file outside that component writes those role words.

## Facts shown

### Treating professionals

| Place | Before | Now |
| --- | --- | --- |
| Client details, Main GP | Detail line. Name and profession, then organisation. Not tappable. Empty: Not recorded | Card. Role Main GP. Name and profession. Grey line: organisation and phone. Not tappable. Empty: role with Not recorded |
| Client details, Prescribing doctor | Detail line. Names and professions, as bullets when there were two or more. Empty: Not recorded, or No medication | Card for each prescribing doctor. Role Prescribing doctor, or Main GP · Prescribing doctor when that person is also the main GP. Name and profession. Grey line: organisation and phone. Empty: role with Not recorded, or No medication |
| Client details, anyone else | Not shown | Not shown |
| Background, Main GP | Detail line. Name and profession, then organisation. Opens the section form. Empty: Not recorded, and the line opens the same form | Card. Role Main GP. Name and profession. Grey line: organisation and phone. Opens the section form. Empty card opens the same form |
| Background, Prescribing doctor | Detail line. Names only. Opens the section form. Empty: Not recorded or No medication | Card for each prescribing doctor. Name and profession. Grey line: organisation and phone. Opens the section form |
| Background, everyone else | Heading Other professionals. Card: name and profession, organisation, phone. Opens the section form. None: None recorded | Card. Role Other professional. Name and profession. Grey line: organisation and phone. Opens the section form. None: nothing |
| Edit form, Main GP | Detail line. Name and profession. Not tappable. Empty: Not recorded | Card. Role Main GP. Name and profession. Grey line: the note. Opens that contact's form. Empty card does not open a form |
| Edit form, Prescribing doctor | Detail line. Names and professions. Empty: Not recorded or No medication | Card for each prescribing doctor. Name and profession. Grey line: the note. Opens that contact's form |
| Edit form, each saved contact | Card. Name and profession. Grey line: Supervises medication, and the note. Opens that contact's form | One card per person, in the order above. Grey line: the note only. Opens that contact's form |
| Edit form, Add | + Add medical contact | Unchanged |

Phone was already shown for other professionals on Background. It is now on the grey line of every professional card on Client details and Background, because that is the fact set for those places. Profession stays in the name, as it did.

### Emergency contacts

| Place | Before | Now |
| --- | --- | --- |
| Client details | Card. Name. Grey line: role, phone, email. Not tappable | Card. Role above the name when a role is saved. Name. Grey line: phone and email. Not tappable |
| Background | Card. Name. Grey line: role, phone, email. Opens the section form | Card. Role above the name when a role is saved. Name. Grey line: phone and email. Opens the section form |
| Edit form | Card. Name. Grey line: role, phone, email. Opens that contact's form | Card. Role above the name when a role is saved. Name. Grey line: phone and email. Opens that contact's form |
| Crisis plan | Card. Name. Grey line: role, phone, email. Not tappable | Card. Role above the name when a role is saved. Name. Grey line: phone and email. Not tappable |

A contact with no role saved has no role line. Empty phone and email are left out, as before.

## Checks

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: 146 passed
- `npx eslint .`: 23 errors, 69 warnings
- `npm run build`: passed
- Phone width: practitioner pages could not be opened (no database). A render at 375 px and 320 px covered no professionals, main GP only, prescribing doctor only, the same person as both, two prescribing doctors, no medication, several others, and a contact with no role, including long names and organisations. Nothing ran off a card.

## Privacy

None. No new field, log, URL or store. The same professionals and emergency contacts are shown to the same signed-in practitioner. Phone numbers already held for those professionals are now on the Client details cards as well as on Background.

# DP.1.4 — one emergency contacts part, and shared spacing around cards

Continued on `test/dp1-details` from `d74e8aa`. `main` was not merged. No migration. No database writes.

Pages were spacing record cards themselves, so the gaps differed and the Crisis plan line sat against the last professional card. Groups of cards now use `RecordCardList`. Groups inside one card use `DetailStack`. Emergency contacts use one shared component.

## What changed

- `RecordCardList` stacks record cards with an 8 px gap, as a real list. No dividing lines and no extra space above or below.
- `DetailStack` puts a 16 px gap between groups inside one card. No other look. Neither takes a class, a style or a size.
- `EmergencyContacts` draws each emergency contact: role above the name, then phone and email on the grey line. It formats the phone number. Client details, Background, the edit form and the crisis plan use it. A blank name shows Unnamed, as Background already did.
- Tapping is unchanged: the section form on Background, that contact's form in the edit form, nothing on Client details or the crisis plan.
- The add buttons, the small Emergency contacts label on Client details, and the empty wording in each place are unchanged.
- Client details, Emergency details: emergency contacts, professionals and the detail lines are three groups in one `DetailStack`. The `mt-3` and `space-y-2` wrappers are gone. The Crisis plan line now has a 16 px gap under the last professional card.
- Background section 3 has no dividing lines between cards. Section 4 still has a line between the professional cards and Medication.
- DP-6 was updated. Emergency contacts are on the GU-9 list. The guard, with no allowlist, fails when a record card is looped outside `RecordCardList`, when a file outside the shared emergency contacts component builds an emergency contact card, or when a card list and a `DetailList` share a card without `DetailStack`.

## Search

| Place | What was found | What was done |
| --- | --- | --- |
| Client details, Emergency details | `space-y-2` around the emergency cards, and `mt-3` above the professionals. The Crisis plan line touched the last card | Three groups in `DetailStack`. Cards use the shared lists |
| Background, section 3 | `divide-y` and `py-2.5` between emergency cards | Shared emergency cards, no dividing lines |
| Background, section 4 | `divide-y` between the professional cards and Medication | The cards are one group. The line before Medication stays |
| Edit form, emergency contacts | `space-y-3` between cards | Shared emergency cards, 8 px gap |
| Crisis plan | `space-y-2` around emergency cards | Shared emergency cards |
| Treating professionals | The shared component spaced its own list with `space-y-2` | `RecordCardList` |
| Family tree cards | `space-y-2` lists of record cards | `RecordCardList` |
| Connected people | `space-y-2` list of record cards | `RecordCardList` |
| Version history lists on reports, session notes, treatment plans and crisis plans | `space-y-2` lists of version links | Left. They are not record cards |
| Treatment plan Therapeutic target card | `space-y-4` between a detail list and the goals | Left. The goals are not a record-card group, and the gap is already 16 px |

## Checks

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: 147 passed
- `npx eslint .`: 23 errors, 69 warnings
- `npm run build`: passed
- Phone width: practitioner pages could not be opened (no database). A render at 375 px and 320 px covered Client details with and without emergency contacts, professionals and a crisis plan; Background sections 3 and 4; both edit forms; the crisis plan; and a connected person, including long names, organisations and emails. The Crisis plan line sat 16 px under the last professional card. Nothing ran off.

## Privacy

None. No new field, log, URL or store. The same emergency contacts and professionals are shown to the same signed-in practitioner.
