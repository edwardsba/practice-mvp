# Round NM.1 — one rule for client names, one rule for the status chip

Branch: `test/nm1-names-chips` from `main` at `01f34a199eb1c8032756d9e72e9acc00af011cb6`. `main` had not moved. No migration. No database writes. Not merged to `main`.

## 1. What changed

### Client names
- `lib/clients/client-name.ts` — `clientNameOnScreen`, `clientNameToGreet`, `clientNameOnRecord`. Also `clientFirstNameOnScreen` for the Clients first-name column, and `clientNameMatchesSearch`. `preferredName` is required, as a value or null.
- `lib/clients/display-name.ts` and `formatClientNameLastFirst` are gone.
- Loaders that feed a screen or a greeting now load `preferredName` / `clientPreferredName`.
- Screens, pickers, lists, the calendar, Home, panels and back labels use the screen name. Records, PDFs, claims documents and emails to anyone other than the client use the record name. `{client_first_name}` uses the greeting. The variable name is unchanged. Email variables now say it uses the preferred name when there is one.
- Clients on a computer keep First name and Last name. The preferred name shows in brackets after the first name. On a phone the list shows one name. `phoneName` is removed from `RecordList`. Clients stay in surname order. Search finds first, last, preferred, and first last without brackets.
- Home: the name is the client. The time is at the start of the grey line. PSQ is `second-status`.
- A saved report still uses the name in its snapshot. New snapshots may store `preferredName`; the record name never uses it.
- Professionals, emergency contacts and other people were not changed.

### Status chip
- `NameWithStatus` in `components/shared/details/` draws a name and its chip.
- `RecordCard`: the item's own status sits beside the name. A role line stays above both.
- `SlimRow`: the chip is level with the name. The arrow stays centred on the row.
- `PageHeader`: on `details:entity` the chip sits on the title. On every other label it stays beside the small words.
- Home PSQ is a second status with its label.
- Tables on a computer are unchanged.

### List guard
- A hand-built list in an `app/` file that is not a page now fails.
- A `Badge` whose text is not written in place fails, unless it is a named use that is not a status. Results alerts are that named use.
- Version lists are still not record lists.

### Guards and tests
- `lib/clients/client-name-guard.selftest.ts`
- `lib/clients/client-name.selftest.ts`
- `lib/ui/name-status-guard.selftest.ts`
- `components/shared/details/name-with-status.dom.selftest.tsx`
- `docs/design-guide.md` — TX-6, LS-1, LS-6, DP-6, PG-1, PG-2, CL-7, GU-9, change log.

## 2. Completeness check

Searched for `formatClientDisplayName`, `formatClientNameLastFirst`, `display-name`, `phoneName`, `${firstName} ${lastName}`, last-name-first joins, and `{client_first_name}` fills.

Left, because they fit neither of the three name rules:
- PDF file names still use surname then first initial. They are file names, not a name on screen, a greeting, or a record line.
- Report and interview sentences that use the first name only. Those are not a joined full name.
- Professionals, emergency contacts and other people. Out of this round.

The name guard now fails if any of those leftover full-name joins come back for a client.

## 3. Choices and assumptions

- `clientFirstNameOnScreen` lives in the same file so the Clients first-name column does not join names itself.
- `details:entity` puts the chip on the title for every entity page, not only the client page. The page label decides. Professional and organisation pages have no chip today.
- A related client chosen after Add client is stored as the screen name in the first-name field, with no last name, so the picker can show it without splitting on a comma.
- Snapshot `preferredName` is optional so an old saved report still reads.
- Results alerts stay a named Badge use that is not a status.

## 4. Anything unsure

- Claude should check Home after the name became the client and the time moved to the grey line.
- Claude should check a session note header: Finalised stays on the small words, not beside the client's name.
- Claims sent to a funder: this round changed the practitioner screens. Any later export that still writes last name first should be checked.
- The appointment picker after adding a client shows the saved screen name. The option does not keep first, preferred and last as separate fields.

## 5. Checks run, with results

- `npx tsc --noEmit` — pass.
- `npm run test:guards` — pass, including the new name and chip guards and the tap test.
- `npm run build` — pass.
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts` — 172 files, all pass.
- `npx eslint .` — 23 errors, 67 warnings.
- Phone-width check at 375 px — not run. The app needs a database and a signed-in practitioner, and neither is available here.
- Back arrows: the registry guard passed. Sample back labels are unchanged. A live client's name in a label may now include the preferred name.

## 6. Where each client name is written

| Place | Function |
| --- | --- |
| `app/reports/page.tsx` | `clientNameOnScreen` |
| `app/appointments/page.tsx` | `clientNameOnScreen` |
| `app/session-notes/page.tsx` | `clientNameOnScreen` |
| `app/clients/clients-table.tsx` | `clientFirstNameOnScreen`, `clientNameMatchesSearch` |
| `app/dashboard/page.tsx` | `clientNameOnScreen` |
| `app/funding/claims/page.tsx` | `clientNameOnScreen` |
| `app/funding/approvals/page.tsx` | `clientNameOnScreen` |
| `app/funding/claims/[claim_id]/page.tsx` | `clientNameOnScreen` |
| `app/funding/claims/[claim_id]/edit/page.tsx` | `clientNameOnScreen` |
| `app/funding/approvals/[approval_id]/page.tsx` | `clientNameOnScreen` |
| `app/funding/approvals/[approval_id]/edit/page.tsx` | `clientNameOnScreen` |
| `app/session-notes/[session_note_id]/page.tsx` | header `clientNameOnScreen`; document `clientNameOnRecord` |
| `app/clients/[client_id]/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/reports/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/appointments/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/edit/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/communications/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/assessments/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/session-notes/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/background/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/crisis-plan/actions.ts` | `clientNameOnRecord` |
| `app/clients/[client_id]/reports/[report_id]/page.tsx` | header `clientNameOnScreen`; email `client_name` `clientNameOnRecord`; greeting to the client `clientNameToGreet` |
| `app/clients/[client_id]/reports/new/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/reports/new/report-form.tsx` | `clientNameOnRecord` |
| `app/clients/[client_id]/reports/[report_id]/edit/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/reports/sage-sr/[report_id]/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/assessments/start/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/assessments/feedback/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/assessments/edit/[instance_id]/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/assessments/new/[assessment_code]/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/results/[result_id]/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/emergency-contacts/[contact_id]/edit/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/background/interview/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/crisis-plan/new/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/crisis-plan/[plan_id]/page.tsx` | title `clientNameOnScreen`; document `clientNameOnRecord`; greeting `clientNameToGreet` |
| `app/clients/[client_id]/crisis-plan/[plan_id]/edit/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/treatment-plan/new/page.tsx` | `clientNameOnScreen` |
| `app/clients/[client_id]/treatment-plan/[plan_id]/page.tsx` | title `clientNameOnScreen`; greeting `clientNameToGreet` |
| `app/clients/[client_id]/treatment-plan/[plan_id]/edit/page.tsx` | `clientNameOnScreen` |
| `app/api/reports/[report_id]/send-email/route.ts` | `clientNameOnRecord`; greeting to the client `clientNameToGreet` |
| `app/api/treatment-plans/[plan_id]/send-email/route.ts` | `clientNameToGreet` |
| `app/api/sage-sr-diagnostic-reports/[report_id]/send-email/route.ts` | `clientNameOnRecord` |
| `app/api/sage-sr-diagnostic-reports/[report_id]/pdf/route.ts` | `clientNameOnRecord` |
| `app/api/crisis-plan/send-email/route.ts` | PDF `clientNameOnRecord`; greeting `clientNameToGreet` |
| `app/api/crisis-plan/[plan_id]/pdf/route.ts` | `clientNameOnRecord` |
| `lib/reports/generate-letter-body.ts` | `clientNameOnRecord` |
| `lib/reports/generate-pdf.ts` | `clientNameOnRecord` |
| `lib/reports/generate-background-report.ts` | full name `clientNameOnRecord` |
| `lib/appointments/prepare-battery-email.ts` | `clientNameToGreet` |
| `lib/appointments/run-automations.ts` | `clientNameToGreet` |
| `lib/treatment-plans/generate-pdf.ts` | `clientNameOnRecord` |
| `lib/funding/load-claims-page.ts` | `clientNameOnScreen` |
| `lib/session-notes/build-pdf-data.ts` | `clientNameOnRecord` |
| `lib/client-background/interview-confirm-load.ts` | `clientNameOnScreen` |
| `lib/agreement/accept.ts` | `clientNameOnRecord` |
| `lib/calendar/time-slots.ts` | `clientNameOnScreen` |
| `lib/email/link-response.ts` | `clientNameToGreet` |
| `components/appointments/appointment-form.tsx` | `clientNameOnScreen` |
| `components/appointments/appointment-details.tsx` | `clientNameOnScreen` |
| `components/funding/funding-approval-form.tsx` | `clientNameOnScreen` |
| `components/funding/claim-form.tsx` | `clientNameOnScreen` |
| `components/contacts/professional-details.tsx` | referred client `clientNameOnScreen` |
| `components/report/report-document.tsx` | `clientNameOnRecord` |
| `components/client-background/interview-item-editors.tsx` | `clientNameOnScreen` |
| `components/client-background/client-background-page.tsx` | `clientNameOnScreen` |
| `components/client-background/interview-page.tsx` | `clientNameOnScreen` |
| `components/clients/client-record-form.tsx` | `clientNameOnScreen` |
| `components/shared/record-panel/record-types.tsx` | `clientNameOnScreen` |

## 7. Status chips not covered by the new guard

| Where | Where the chip sits now |
| --- | --- |
| Tables drawn by `RecordList` | The status column |
| Detail lines | The value side of the line |
| `ClientPanel` headings | The card corner |
| The client's claims folding cards | Beside the approval kind, in the folding header |
| Calendar timed grid | Under the appointment, after the location |
| Report form appointment picker | In the PSQ and ASQ columns of that picker |
| Client claims quick view | At the right of each claim line |
| Session note MSE block | Beside View MSE, not beside a name |

## 8. Noticed outside the round

- Appointment types still show No-show as a plain outline badge.
- Client appointments still has an unused `returnTo`.
- PDF file names still put the surname first.
- Interview trees still take the first word of the screen name, so a preferred name in brackets is not the word they use.

# Round NM.1.1 — checks that really guard the two rules

Branch `test/nm1-1-checks` from `main` at `275e2aeb5afe2dcfeda5b842bc0f69e7488d7ddd`. `main` had not moved. Pushed only. No pull request. Not merged. No migration. No database writes.

## What changed

- `RecordList` joins a date and a following time with ", ". Other name parts still join with a space. The page sets nothing.
- The client name guard fails by default. It follows `trim()`, `??`, `||`, destructuring and simple constants, and nested tags in one element. Other people's names and PDF file names are allowed by file and expression.
- The chip guard fails by default. A status badge may only be the status of `NameWithStatus` or `RecordStatusLine`, the badge of `PageHeader`, the value of a `DetailLine`, in a table cell, or in a `ClientPanel` heading. The calendar, the report form picker, the claims quick view, the claims folding cards and the session note MSE block are named, with a reason. Their look is unchanged.
- Adding a client from the appointment form carries first name, preferred name and last name. The label is written by `clientNameOnScreen`.
- `clientNameOnRecord` takes only first and last name. `preferredName` is out of the report snapshot.
- Design guide TX-6, LS-6, GU-9 and the change log. The name allow list is file and the exact expression. The chip allow list names the file and the badge, with the reason.

## Checks

- `npx tsc --noEmit` — pass.
- `npm run test:guards` — pass.
- `npm run build` — pass.
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts` — 172 files, all pass.
- `npx eslint .` — 23 errors, 67 warnings.
- Back arrows: the registry guard passed. Destinations are unchanged.
- Phone width was already checked by Claude on NM.1. This round did not open the app again.

## Choices

- A date is any name part with a digit that is not a time. A time is `2:30 pm` or `11:00 am`.
- The appointment form is the only form whose shared add-new choice adds a client. The three name fields travel with that choice.
- PDF file names are on the name guard's allow list, because they still put surname and first initial together.

## Completeness

Searched again for hand-written first and last names, and for status badges outside the allowed places. The guards now fail on the five planted name writes and the two planted chips.
