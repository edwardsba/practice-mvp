# Round FD.3 — every field uses its one template

Branch: `test/fd3-field-templates` from `test/fd2-central-fields` at `7c39ea6`. No migration. No database writes. Not merged to `main`.

`main` (`a6afeff`) is the reference for which fields there are, their order, labels, help text, choices, starting values, checks and saving. This round applies the approved templates. Dates were not touched.

## 1. What changed

- **Shared kit** (`components/shared/fields/`): `SingleChoiceField` applies the 6 / 7 cut-off (and `grows`). Optional rows clear on a second tap and on Backspace / Delete / Escape. `TickField` shows its words once beside the box. New `SearchField`, `FileField`, `LockedField`, `ListField`, and one `TickBox`. `ChoiceButtons` removed. Red `*` is `requiredMark`, separate from `required`. `NumberField` uses a decimal keypad when the step allows decimals. Layout `className` sits on the field wrapper.
- **Forms:** short fixed lists became rows; 7+ and growing lists stay dropdowns. “Not recorded” is no longer a form choice; dropdowns use “Select…”. Meaningful empties stay (“No default”, “No limit”, “None”, “Not asked”, “No funding approval (private)”, “No specific requirement”).
- **Particular places:** send-assessment chips → tick rows (at least one stays selected); attach-to-claim → `SingleChoiceField`; start-assessment choosing one → radio circle on the existing row (status kept); parents’ relationship (8) → dropdown; interview relationship status (10) → dropdown, client answer in the help line; background Yes / No rows and stressors → `InterviewYnLine`; SMART goals, plan Other items, assessment short-answer list → `ListField`; WorkCover / Private → rows; signature and SAGE-SR PDFs → `FileField`; report appointment ticks → shared `TickBox`, 44 px row.
- **FD.2 faults:** stars only on the Medicare referrer (the one non-date star on `main`); fee / tax decimal keypad; age on arrival is a text box with a number keypad and the same checks; session notes `readOnly`, expanded editor `autoFocus` and full height; Medicare card 10 and IRN 2; report import “None” can show selected; crisis Phone / Email plain text; appointments attended `LockedField`; row groups named by the visible label.
- **Guide, AGENTS.md, guard, selftest.** Change log row for FD.3. Guard also catches search, file and `ChoiceButtons`.

## 2. Completeness check

Searched for `ChoiceButtons`, `type="search"`, `type="file"`, `type="radio"`, `type="checkbox"`, `<select`, form “Not recorded”, and hand-built choice buttons.

- Tap buttons and chips that were fields are gone. `ChoiceButtons` is deleted.
- Left as they were, with reasons below: dates; report / letter / session writing areas (session notes only got the FD.2 fault fixes); `TreeInlineSelect`; calendar / history view switches; choosing a client, professional, organisation or claim.
- Assessment radios still go through `SingleChoiceField`. Answers that could not be cleared on `main` pass `clearable={false}`.

## 3. Form comparison with `main`

Attributes checked: kind before / now, label, help, placeholder, choices and order, starting value, `name`, `type`, `required`, `readOnly`, `disabled`, `maxLength`, `min`, `max`, `step`, `inputMode`, `autoFocus`. Differences below are the ones this prompt asked for. Other attributes match `main` unless noted.

### Dropdowns and tap lists that became rows

| Form | Field | Before (`main` / FD.2) | Now | Why |
| --- | --- | --- | --- | --- |
| Edit person | Sex, Parent, Supportive, Conflict, Type when ≤6 | tap buttons | rows | FD-4 / FD-5 |
| Edit person | Health (4), Living (5), Dependency (4), Caregiver (6) | dropdown + Not recorded | rows, nothing selected when empty | FD-5, FD-8 |
| Edit person | Parent | showed Mother when empty | nothing selected when empty | Prompt. Save of a new parent still requires mother or father; the old display did not write Mother into the draft. |
| New person placement | Relationship | taps ≤4 / dropdown ≥5, “Choose…” | `SingleChoiceField` with `grows` | cut-off in one place |
| Demographics | Sex (4), Who lives in the home (3), Housing stability (3), financial Yes / No, lives with client | dropdown / taps + Not recorded | rows | FD-5, FD-8 |
| Demographics | Sexual orientation (9), Housing type (7), Education (7), Work status (10) | dropdown + Not recorded | dropdown, “Select…” | 7+; FD-8 |
| Personal details | Yes / No and ATSI questions | tap buttons | rows | FD-4 |
| Personal details | Age on arrival | number input on `main`; NumberField on FD.2 | text box, `inputMode="numeric"`, `pattern="[0-9]*"`, same whole-number checks | fault 4 |
| Relationship block | Children | dropdown Select… / Yes / None / Not asked | rows; Not asked kept | 3 choices; Not asked is a saved answer |
| Relationship block | Arrangement (6) | dropdown + Not recorded | rows | FD-5 |
| Relationship block | Status | dropdown + Not recorded | `SingleChoiceField` (7+ → dropdown), “Select…” | 7+ |
| Biological parents | Relationship (8) | dark taps | dropdown | 7+ |
| History | About, self-harm type, admission type, resolved, substance status, ended / ongoing, treatment type, smart event kind | dropdown / wrapping buttons | rows | 2–6 |
| History | Event type | dropdown, always valued | `SingleChoiceField` (list is 7+) | 7+ |
| Appointment | Duration, Mode | dropdown, always valued | rows, cannot clear | 2–3 |
| Appointment type | Mode (incl. No default), Status | dropdown | rows | 2–3; No default kept |
| Appointment type | Fee status | dropdown | rows | 2 |
| Approval type | Duration (No limit / 12 / 24) | dropdown | rows | 3; No limit kept |
| Funding approval | Type, Referral source, Status | taps / dropdown | rows | 2–4 |
| Claim | Plan management | already rows | rows | unchanged kind |
| Practitioner | Time interval | dropdown, always valued | rows | 3 |
| Membership | Availability Mode | dropdown | rows | 3 |
| Report type settings | Template (4) | dropdown | rows | 4 |
| Report | Address report to | dropdown | rows | 2–3 |
| Report | SAGE-SR import | rows, None value `""` | `SingleChoiceField` `grows`; None stays a choice | growing imports |
| Medical supervision | Taking medication | taps | rows | 2 |
| Intake link | WorkCover or Private | two tap buttons | rows | 2 |
| Attach to a claim | Claim | custom tap rows | `SingleChoiceField` | rows while ≤6; 7+ follows the cut-off |
| Send email | Assessments | chips | tick rows, at least one selected | prompt |
| Yes / No detail | Disability, studying, disruption | dropdown | rows | 2 |

### Fields whose kind stayed, with a prompt reason

| Form | Field | Note |
| --- | --- |
| Login, practice, contacts, funding text | text / long text | shared boxes; labels, names, required, placeholders unchanged |
| Fee, Tax | number | `step="0.01"` kept; keypad is decimal |
| Medicare card / IRN | text | `maxLength` 10 and 2 restored |
| Crisis contacts Phone / Email | text | `tel` / `email` removed so save checks match `main` |
| Appointments attended | locked | `main` used `readOnly` and did not name the field; still not sent |
| Fee Total | locked | computed display, same as FD.2 |
| Clients search, record-panel search | `SearchField` | accessible name is the existing label |
| Signature, SAGE-SR PDFs | `FileField` | accept and multiple unchanged |
| SMART goals, plan Other, assessment text list | `ListField` | names `smart_goals` / `*_other` kept; blank assessment lines still not saved |
| Session notes | writing area | `readOnly`; expanded `autoFocus` and full height |
| Assessment Yes / No and radio | `SingleChoiceField` | `clearable={false}` |
| Interview relationship status | dropdown | 10 choices. Help line uses `Client: …`. Picking still calls the same save. Other still asks for the detail before save. |
| Interview Yes / No | `InterviewYnLine` | row name, colours and held taps kept |
| Start assessment choosing one | existing row + radio circle | ordinary link list unchanged |
| Report appointments | table + `TickBox` | stayed in the table |

### Left as they were

- All date and time tools.
- Report draft editor, letter editor, session-note writing surface (fault fixes only).
- `TreeInlineSelect` (Yes / No / Not asked on the tree).
- Choosing a client, professional, organisation or claim: still a dropdown.
- Lists that grow: appointment types, templates, Who, referrers, claim types, funding approvals, report types, email templates.
- Filters with 7 or more (assessments table).
- History chronological / interview order switch.
- Structured lists that are not a list of text boxes (emergency contacts, fee rows, availability, suicide attempts, others in the home).
- Insert-variable chips on the send panel (they insert text; they are not a stored field).

## 4. Choices and assumptions

- “None” with value `""` stays a real choice. `SingleChoiceField` does not also add “Select…” when that choice exists.
- Attach to a claim uses `SingleChoiceField`, so a client with 7 or more claims gets a dropdown. The prompt asked for rows; the cut-off lives in one place and that screen does not decide.
- Interview relationship status has 10 choices, not 11. It is a dropdown. Confirming still saves on pick. The client’s answer is the help line `Client: {label}`.
- ListField’s add button reads “+ Add another”, as the template says. Earlier buttons said “Add SMART goal” and “Add other”.
- Assessment short-answer lists start with one empty box and use Remove / “+ Add another”, not a trailing empty row.
- Parent: showing nothing selected does not change save. A new parent still cannot save until mother or father is chosen.

## 5. Anything unsure

- Attach to a claim with many claims: rows vs the 7+ cut-off. I followed the cut-off.
- Interview status count is 10. Claude should confirm Ben’s “11” was counting the Other text box or a label.
- Start assessment choosing one keeps the status text on the row and adds a radio circle, rather than replacing the row with `SingleChoiceField` (that would drop status).
- Send-email To still uses `readOnly` on `TextField` when it cannot be edited. It is not `LockedField`.

## 6. Checks

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed (includes `fields.selftest.ts`)
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: passed (142 others; the tom file was skipped)
- `npx eslint .`: 23 errors, 69 warnings
- Phone (375 px): the app cannot open here. `/login` returns 500 because Supabase URL and key are not set, and there is no database. No signed-in form was opened. Layout relies on full-width 44 px shared controls and `min-w-0` wrappers.

## 7. Noticed outside the round

- Send-email To is still a disabled-looking text field rather than `LockedField`.
- Structured growing lists (fee rows, emergency contacts) are not `ListField`.
- Default buttons are still under 44 px (known gap PH-1).

## Privacy

No new field, column or log. No client details in URLs, commits or fixtures. No database writes. Privacy impact: none.

# FD.3.1 — seven small fixes

Same branch, on top of `3e69fae`. No migration. No change to what is saved.

## What changed

- `SingleChoiceField`: an unanswered dropdown shows “Select…”, required or not, controlled and uncontrolled. A required dropdown that already has an answer does not offer empty again. An existing empty choice is not doubled.
- Funding form Type: `required` and `clearable={false}`. No red star.
- Assessment tick: `requiredMark={showRequiredMark}` so the star shows at the end of the words.
- Treatment plan: the outer “SMART Goals” label is removed. The list label is “SMART Goals”, as on `main`.
- Interview Yes / No inline rows: empty left text when the client skipped, answered in person, or gave no Yes / No. `row.note` still shows with “Client skipped” or “Client: in person”.
- Interview relationship status: client answer uses `ClientAnswer` in purple, not a grey help line.
- WorkCover or Private: label kept for screen readers only (`hideLabel`).
- Row and tick words: `text-base lg:text-sm` in the three shared parts.

## Completeness check

Searched `includeEmpty`, `form_kind`, `showRequiredMark`, `SMART`, `leftText`, `insurer_kind`, and `text-sm leading-snug` in the shared field parts. The seven items above were the only matches in scope.

## Checks

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: 142 passed
- `npx eslint .`: 23 errors, 69 warnings
- Phone (375 px): signed-in forms still cannot open here (no Supabase keys or database).

## Privacy

None.

# FD.3.2 — rows or dropdown, and dropdown height

Same branch, on top of `71bc6b3`. No migration. No change to what is saved.

## 1. What changed

- `lib/ui/field-choice.ts`: `singleChoiceUsesDropdown` returns only `grows`. `SINGLE_CHOICE_ROW_MAX` and `realChoiceCount` are deleted.
- `components/shared/fields/single-choice-field.tsx`: a fixed set of answers is always rows. `grows` is a dropdown. Nothing counts choices.
- `components/client-background/demographics-section.tsx`: Sexual orientation, Housing type, Level of education and Work status are `SingleChoiceField`. Same id, label, choices, order, values, client line and `onChange`. Clearing saves `""`, the same empty value Select… saved. Clearing Sexual orientation hides “Another term”. Clearing Work status hides Role and Other work status.
- `components/shared/fields/select-field.tsx` and `select-class.ts`: `appearance-none`, `h-11` and `min-h-11`, right padding, one lucide `ChevronDown`. The native select still opens. Date and time dropdowns, and `TreeInlineSelect`, were not touched.
- `docs/design-guide.md`: FD-5 replaced and renamed. FD-7 adds 44 px on iPhone with its own arrow. Change log row FD.3.2.
- `AGENTS.md`: the choice line is “Choice rows, or a dropdown for a list that grows”.
- `lib/ui/fields.selftest.ts`: the old “7 choices become a dropdown” check is replaced.

Removing the count switch, with no per-screen change, returns these to rows: Mental State Examination Behaviour (9), Background self-report work / relationship status / education / housing, Interview Relationship status (10), Background relationship status and Event type. Attach to a claim stays `SingleChoiceField` with no `grows`, so it is rows for any number of claims. Fields that already pass `grows` stay dropdowns.

Assessment rows still confirm a pre-filled answer on tap (`onActivate`), and a required question still cannot be cleared (`clearable={false}`).

## 2. Completeness check

Searched the repo, `.cursor/rules` included, for `7 or more`, `2 to 6`, `2–6`, `6 / 7`, `SINGLE_CHOICE_ROW_MAX`, `realChoiceCount`, `dropdown by count` and `7+`. Living guide and `AGENTS.md` are updated. `.cursor/rules` had no match. Left as they are: earlier round notes (`FD.1.md`, `FD.3.md` sections above this one) that record what those rounds did. This section replaces that rule.

Searched every `<SelectField`. Only the four Background fields above were converted.

## 3. Unknown saved values

- Sexual orientation, housing type and work status are dropped on load if the stored value is not in the list (`sanitizeIdentity`, `housingTypeFrom`, `workStatusFrom`). The field then opens empty, and Save writes empty unless a choice is made. That was already true before this round. The unknown wording is not shown.
- Level of education keeps any stored string (`sanitizeEducation`). If it is not in the list, no row is selected while editing, so the stored wording is not shown on the rows. The value stays in the form. Save writes it back unless the practitioner picks or clears a row. The read-only view still shows that string.

## 4. SelectFields left as dropdowns

Fixed lists, left until Ben has looked at them:

| File | Label | Choices |
| --- | --- | --- |
| `app/clients/[client_id]/assessments/assessments-table.tsx` | Assessment Type | 8 |
| `components/practitioner/membership-form.tsx` | Day | 7 |
| `components/funding/funding-approval-form.tsx` | Relationship | 11 |

Practice or growing lists, no fixed count: Client, Claim, Claim type, Appointment type, Location, Funding approval, Funding approval type, Profession, Referrer, Who, Professional, Organisation, Prescribed or supervised by, Treating professional, Plan manager, Insurance organisation, Report type, Outstanding required reporting, Email Template, Known clinic addresses, Practice.

## 5. Choices and assumptions

- The four Background fields are not required, so tapping the selected row clears it. That is the existing `SingleChoiceField` default.
- The custom arrow fades with the select when the field is disabled, so the disabled look stays.
- Historical round notes were not rewritten.

## 6. Anything unsure

- iPhone height was not measured here. Claude should check a `SelectField` on Ben’s iPhone: about 44 px, one arrow, and the native picker still opens.
- An unknown education level is kept, but while editing no row shows that wording.

## 7. Checks

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: 142 passed
- `npx eslint .`: 23 errors, 69 warnings
- Phone (375 px) and iPhone: this machine has no Supabase keys or database, so signed-in forms could not be opened. Dropdown height on iPhone was not measured.

## 8. Noticed outside the round

- Earlier FD.3 note still says Attach to a claim with 7 or more claims gets a dropdown. That is no longer true. The picker is rows at any count.
- `TreeInlineSelect` and the date and time dropdowns still use their own short selects, as this round asked.

## Privacy

None.

# FD.3.3 — a button never squeezes a field

Same branch, on top of `13412f0`. No migration. No change to what is saved.

## 1. What changed

- `components/funding/funding-approval-form.tsx`: Claim and Referrer no longer sit in a flex row with their add button. Each dropdown is full width. The Referrer help line stays directly under the dropdown. "+ Add claim" and "+ Add professional" sit on their own line underneath, left-aligned. Same button, words, size and `onClick`.
- `docs/design-guide.md`: FD-10 adds the button rule. Change log row FD-10, FD.3.3.
- `lib/ui/fields-guard.selftest.ts`: fails when a shared field is given a `className` containing `flex-1`. Allowed, each with a reason: `professions-manager.tsx`, `claim-types-manager.tsx`, and the full-height session notes editor.

## 2. Completeness check

Searched every shared field `className` for `flex-1`. After the Claim and Referrer fix, the guard found only the three allowed files. Nothing else was changed.

Also searched `flex flex-wrap items-end` beside a field. Left as they were, as asked:

- `components/contacts/professions-manager.tsx`: Profession name, with Add profession.
- `components/funding/claim-types-manager.tsx`: Claim type name, with Add claim type.

## 3. Choices and assumptions

- The Claim / Funding approval type grid on a wide screen was left. This round only moved the add buttons.
- Date and time selects were not scanned. Dates stay paused, and those selects are parts of one date.

## 4. Anything unsure

- Signed-in funding forms could not be opened here. Claude should check Claim and Referrer at phone width: full-width dropdown, help line under Referrer, button on the next line.

## 5. Checks

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: 142 passed
- `npx eslint .`: 23 errors, 69 warnings
- Phone (375 px): this machine has no Supabase keys or database, so the funding form could not be opened.

## 6. Noticed outside the round

- `components/funding/claim-types-manager.tsx` edit row puts Save and Cancel beside Claim type name. The field has `max-w-xs`, not `flex-1`, so the new guard does not flag it.
- `components/funding/approval-type-form.tsx` puts a Remove icon beside Appointment no. and Report type on a wide screen. Those fields have no `flex-1`.

## Privacy

None.

# FD.3.4 — the shared field owns its layout

Same branch, on top of `0135966`. No migration. No change to what is saved.

## 1. What changed

- `components/shared/fields/field.tsx`: optional `action`, shown after the help line or error, left-aligned. The field is full width whether or not it has an action. `className` stays for shared fields only. `Field` is no longer exported to pages.
- Every shared field that uses `Field` passes `action` through. `className` and `controlClassName` are gone from those props, so a page that passes them fails `tsc`.
- `LongTextField` has one layout setting, `fullHeight`, used only by the session notes editor. `"inline"` keeps the borderless look. `"expanded"` keeps the bordered look. A plain true/false could not keep both looks.
- Pages: Claim, Referrer, Practice, Who, profession, claim type, clients search, assessment filter, Medicare IRN, email Message, send-panel To and Message, treatment-plan Notes, session notes.
- Send-panel To, when it cannot be edited, is `LockedField`. The address sent is still `fields.to`.
- `lib/ui/fields-guard.selftest.ts`: no page passes a layout class to a shared field; no shared field shares a flex row with a `Button`; only the session notes editor uses `fullHeight`. No allowlist for these checks.
- Guide FD-2 and FD-10, and `AGENTS.md`, say the same. Change log row FD.3.4.

## 2. Buttons moved into `action`

- Claim: "+ Add claim"
- Referrer: "+ Add professional"
- Practice: "Create new practice" / "Cancel new practice"
- Smart-history Who: "+ Add person"
- Funding Who: "+ Add person"
- Appointment Client: "+ Add new client"
- Profession name: "Add profession"
- Claim type name: "Add claim type"
- Claim type edit: Save and Cancel together

Left as they were: a form's own Save / Cancel footer; Remove in `ListField`; Remove on a whole availability block or reporting-requirement row; "+ Add professional" links in the sentence "Need someone new?"; session-note Expand and Done, which belong to the note, not the field.

## 3. Completeness check

Searched every shared field for `className` and `controlClassName`. The uses matched the round's table. No other use was found.

When Who is "Other", Describe used to sit between Who and "+ Add person". The button is now the Who action, so it sits under Who and Describe follows. That is the one order change, and it comes from putting the button on the field.

## 4. Choices and assumptions

- `fullHeight` takes `"inline"` or `"expanded"` so both session-note looks stay exact.
- Clients search and the assessment filter keep their max width on a wrapper. On a phone the wrapper is still full width.
- Medicare IRN width is now the grid column `6rem`, the same as `sm:w-24`.

## 5. Anything unsure

- Signed-in forms could not be opened here. Claude should check session notes inline and expanded, and that Add profession and Add claim type still submit.

## 6. Checks

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: 142 passed
- `npx eslint .`: 23 errors, 69 warnings
- Phone (375 px): this machine has no Supabase keys or database, so the forms could not be opened.

## 7. Noticed outside the round

- Reporting-requirement rows and availability blocks still put a Remove icon beside their fields on a wide screen. Those rows are a grid, not a flex row, and the Remove belongs to the whole row.

## Privacy

None.

# FD.3.5 — every client answer sits on the Yes / No line

Same branch, on top of `63b91d1`. No migration. No change to what is saved.

## 1. What changed

- `lib/client-background/interview-yn-line.ts`: `ynLineFromRowClient` is the only place a section row builds a Yes / No line. `ynLineModel` uses the same skipped and in-person words. `clientKind` is on the model, so warnings no longer read the sentence. History still stays yellow until the practitioner confirms, and `hasEntries` / `noDisabled` are unchanged.
- `components/client-background/interview-section-row.tsx`: both hand-built lines are gone. A Yes / No row whose client skipped or chose in person keeps Yes and No. Other skipped or in-person rows keep the grey line.
- `components/client-background/interview-yn-line.tsx`: when the line has no colour, Yes and No use `border-input`.
- Shared words live in `interview-yn-line.ts`: skipped and in person. Used by the Yes / No line, the section row, `form-client-answer-line.tsx`, and `interview-section-5.ts` (still with “· tap to confirm or change”).
- `lib/client-background/interview-warnings.ts`: an in-person warning reads `clientKind`.
- FM-9 updated. IV-5 still says blank or in person are yellow lines. That agrees while Yes or No is not yet recorded. FM-9 now also says the line turns green once Yes or No is recorded.
- `lib/ui/yn-line-guard.selftest.ts` added to `npm run test:guards`.

## 2. Places that use the shared line or the shared words

- `interview-section-row.tsx`: Current stressors inline lines, and section Yes / No rows.
- `interview-section-8.ts`: Client history and Significant other history, through `ynLineModel`.
- `form-client-answer-line.tsx`: skipped and in-person words on the form line. That line stays grey.
- `interview-section-5.ts`: relationship status, Married before, and Children.
- Client forms still say “I'd rather talk about it in person”.

## 3. Completeness check

Searched for hand-built `YnLineModel`, “Client: in person”, “Client skipped”, “Client: not answered”, and “I'd rather talk about it in person” in the interview. The guard passed with no page exceptions.

## 4. Choices and assumptions

- Section rows turn green as soon as Yes or No is recorded. History stays yellow until this interview confirms, as before.
- A Yes / No row with no self-report still shows no client line, as now.

## 5. Anything unsure

- The interview could not be opened here. Claude should check an in-person Yes / No on the phone: the words sit on the same line as Yes and No.

## 6. Checks

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: 143 passed
- `npx eslint .`: 23 errors, 69 warnings
- Phone (375 px): this machine has no Supabase keys or database, so the interview could not be opened.

## Privacy

None.

# FD.3.6 — a chosen row must stay chosen

Same branch, on top of `4300b57`. No migration. No page changes.

## 1. What changed

- `components/shared/fields/radio-option-list.tsx`: the row uses `onClickCapture`. A click whose target is the hidden radio input is ignored, so Radix's form click cannot clear the row it just selected. Clearing the selected optional row also stops the click, so tapping the circle clears it too.
- `lib/ui/fields.selftest.ts`: checks those three points.
- FD-8 adds that clearing works the same inside a form with a Save button. Change log row FD-8, FD.3.6.

## 2. Completeness check

The fault is only in the shared radio list. Every optional `SingleChoiceField` uses it. No page was changed.

## 3. Checks

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: 143 passed
- `npx eslint .`: 23 errors, 69 warnings
- Browser: this machine has no Supabase keys or database, so a form with Save could not be opened. Claude should tap an optional row inside a form, on the words and on the circle.

## Privacy

None.
