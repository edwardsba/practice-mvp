# Round DA.1 — one way to write a date, and a calendar that never leaves anyone out

Branch `test/da1-dates-and-calendar` from `main` at `f37e3777572a818b4af3ae1795edecdf64e1aafa` (checked: `origin/main` was still there). Pushed only. No pull request. Not merged. No migration. No shared-database writes. No date or time field changed.

## 1. What changed

### The shared helper (Part A)
- `lib/dates/format.ts` — the only place that turns a date or time into words. `formatDate` (15 Feb 2027), `formatDateWithWeekday` (Mon, 15 Feb 2027), `formatDateTime` (15 Feb 2027, 9:00 am), `formatDateTimeWithWeekday`, `formatTime` (9:00 am, from a clock time or an instant), `formatMonth` (Feb 2027), `formatRange` (15 Feb – 21 Feb 2027 · 1 Jul 2026 – ongoing), `formatFlexibleDate` and `formatFlexibleDateParts` (2019 · Mar 2019 · 4 Jun 2010), `formatAcceptedTime` (18 Dec 2026, 8:21 am AEDT), `formatWeekday` and `formatDayOfMonth` for the calendar's column headings, and `WEEKDAY_LABELS` / `WEEKDAY_LETTERS`. Months come from `MONTH_LABELS` (the same list the date fields use), so every month is three letters, September included.
- `lib/dates/practice-time.ts` — `readDateValue` reads any value: a plain date stays its own day; a `Date`, ISO text with a time, or Postgres text (`2026-12-27 21:00:00+00`) is an instant read in Sydney with `Intl` and an explicit zone, so the server, Sydney and any browser agree. Also `practiceDayOf` (the Sydney day as `yyyy-MM-dd`), `addDaysToDate` and `addMonthsToDate` (plain-date sums done in UTC, right in every zone), `plainDateOf` (the day of a date-fns sum) and `currentPracticeYear`.
- `lib/dates/format.selftest.ts` — 68 answers, run three times (UTC, Sydney, Los Angeles) and compared.
- `lib/dates/format-guard.selftest.ts` — the date guard (Part C).

### Files moved onto the helper
Each line: the old local function or call, and what it uses now.
- `lib/appointments/format.ts` — `formatAppointmentDate`, `formatAppointmentTime`, `formatAutomationTimestamp` deleted. Callers use `formatDateWithWeekday`, `formatTime`, `formatDateTime`: `app/appointments/page.tsx`, `app/clients/[client_id]/appointments/page.tsx`, `app/clients/[client_id]/page.tsx`, `app/clients/[client_id]/reports/new/report-form.tsx`, `app/clients/clients-table.tsx`, `app/dashboard/page.tsx`, `app/funding/approvals/[approval_id]/page.tsx`, `app/funding/claims/[claim_id]/page.tsx`, `components/appointments/appointment-details.tsx`, `lib/appointments/prepare-battery-email.ts`, `lib/appointments/run-automations.ts`, `lib/email/link-response.ts`, `lib/calendar/time-slots.ts`.
- `lib/session-notes/format.ts` — `formatSessionNoteDate`, `formatSessionNoteTime` deleted. `formatNextAppointmentLine` kept (adds "at" and the place). Callers: `app/session-notes/page.tsx`, `app/session-notes/[session_note_id]/page.tsx`, `app/clients/[client_id]/session-notes/page.tsx`, `app/clients/[client_id]/client-summary-menu.tsx`, `components/session-notes/export-session-notes-button.tsx`, `session-date-time-editor.tsx`, `session-note-actions.tsx`, `session-note-document.tsx`, `lib/session-notes/generate-pdf.ts`.
- `lib/funding/format.ts` — `formatDisplayDate` deleted; `addMonthsToDateString` now uses `addMonthsToDate`. Callers: `app/funding/approvals/page.tsx`, `app/funding/approvals/[approval_id]/page.tsx`, `app/funding/claims/page.tsx`, `app/funding/claims/[claim_id]/page.tsx`, `app/reports/page.tsx`, `app/clients/[client_id]/reports/page.tsx`, `app/clients/[client_id]/reports/sage-sr/[report_id]/page.tsx`, `app/clients/[client_id]/reports/[report_id]/saved-report-view.tsx`, `components/appointments/appointment-details.tsx`, `components/contacts/professional-details.tsx`, `components/funding/claims-funding-page.tsx`, `lib/funding/load-claims-page.ts`, `lib/reports/load.ts`, `lib/client-background/interview-section-1-4-facts.ts`.
- `lib/appointment-types/format.ts` — `formatDisplayDate` deleted (`app/settings/appointment-types/[type_id]/page.tsx`).
- `lib/navigation/labels.ts` — `formatNavDate` deleted; `datedRecordLabel` kept (adds the kind). Callers: `app/clients/[client_id]/results/[result_id]/page.tsx`, `components/assessments/form/assessment-details-card.tsx`.
- `lib/practitioner/format.ts` — `formatTimeForDisplay` deleted (`app/practitioner/page.tsx`).
- `lib/reports/format-date.ts` — file deleted (`formatShortDate`); `lib/assessment-summary/crisis-plan-summary.ts` uses `formatDate`.
- `lib/agreement/format.ts` — `formatAgreementAcceptedAt` moved into the helper as `formatAcceptedTime`, same wording; `agreementAcceptedFilenameDate` replaced by `practiceDayOf`. Callers: `lib/agreement/card-state.ts`, `lib/agreement/generate-agreement-pdf.ts`.
- `lib/email/templates.ts` — `formatQuestionnaireExpiryDate` deleted. Callers: `lib/email/link-response.ts`, `lib/appointments/prepare-battery-email.ts`, `components/shared/send-email-panel/send-kinds.tsx`.
- `lib/treatment-plans/format-attempt-date.ts` — `MONTH_NAMES` and `formatAttemptDate` deleted; `formatFlexibleDateParts` in `components/treatment-plan/treatment-plan-view.tsx`, `lib/treatment-plans/generate-pdf.ts`, `lib/assessment-summary/self-harm-history.ts`.
- `lib/assessments/intake-prefill.ts` — `MONTHS` and `formatDobLong` deleted; `app/q/client-assessment-form.tsx` uses `formatDate`. The list was only used to show a date, never to read one in.
- `lib/assessments/stressors-summary.ts` — `formatStressorsDate` deleted. Callers: `lib/clients/stressors-summary.ts`, `components/client-background/current-stressors-section.tsx`, `components/client-background/interview-page.tsx`.
- `lib/assessments/answer-rows.ts` — `formatDateAnswer` deleted (`formatDate(value) || value`, so an unreadable answer still shows as typed).
- `lib/assessment-summary/sage-sr-introduction.ts` — local `formatDate` deleted.
- `lib/clients/emergency-details-summary.ts` — `formatLongDate` deleted.
- `lib/clients/background-summary.ts` — "Completed …" uses `formatDate`.
- `lib/client-background/load.ts` — `interviewDate` deleted.
- `lib/client-background/age.ts` — `formatPartialWhen` uses `formatMonth` / `formatDate` (keeps "Age …" and "– ongoing"); `formatPartialDateLabel` deleted (`components/client-background/demographics-section.tsx` uses `formatFlexibleDate`).
- `lib/client-background/interview-stressors.ts` — the interview's Sydney day from `practiceDayOf`.
- `lib/client-background/interview-section-1-4-facts.ts` — `formatDobWithAge` writes the date with `formatDate` (it showed `1990-05-04 (age 36)`).
- `lib/client-background/panel-info.ts` — "today" is `todayDateString()`.
- `lib/client-background/interview-history-entries.ts`, `lib/funding/claims-page.ts`, `app/clients/[client_id]/page.tsx`, `app/clients/[client_id]/background/page.tsx`, `app/clients/[client_id]/background/interview/page.tsx` — "this year" is `currentPracticeYear()`.
- `lib/reports/background-report-prose.ts` — `proseDate` deleted; `lib/reports/relationship-block-report.ts` uses `formatFlexibleDate`.
- `lib/reports/generate-background-report.ts` — `longDate`, `monthYear`, `displayDate` deleted.
- `lib/reports/load-background-report-source.ts` — `isoDate` deleted (`practiceDayOf`).
- `lib/reports/generate-pdf.ts`, `lib/reports/generate-sage-sr-diagnostic-pdf.ts`, `lib/treatment-plans/generate-pdf.ts`, `lib/crisis-plan/build-pdf-data.ts`, `components/report/report-document.tsx`, `components/report/results-table.tsx`, `components/report/btp-results-table.tsx`, `components/crisis-plan/crisis-plan-view.tsx`, `components/treatment-plan/treatment-plan-view.tsx`, `components/treatment-plan/treatment-plan-form.tsx` — their `formatDisplayDate` / `formatShortDate` / `formatPdfDate` copies deleted.
- `components/session-notes/session-note-document.tsx`, `lib/session-notes/generate-pdf.ts` — `formatDob` deleted.
- `components/session-notes/session-note-editor-panel.tsx` — "saved at" time uses `formatTime`.
- `components/email/questionnaire-link-panel.tsx` — `formatExpiry` deleted (`formatDateTime`).
- `components/assessments/answers/shared-practitioner-result.tsx` — `formatSessionDate` deleted.
- `app/clients/[client_id]/communications/communications-page-client.tsx` — `formatTableDate`, `formatTitleDate`, `formatSentAt` deleted.
- `app/clients/[client_id]/page.tsx`, `app/clients/clients-table.tsx`, `app/clients/[client_id]/assessments/assessments-table.tsx`, `app/clients/[client_id]/assessments/feedback/feedback-over-time-table.tsx` — local `formatDate` copies deleted.
- `app/clients/[client_id]/treatment-plan/[plan_id]/page.tsx`, `crisis-plan/[plan_id]/page.tsx`, `reports/[report_id]/saved-report-view.tsx` — `formatVersionDate` deleted.
- `app/session-notes/[session_note_id]/page.tsx` — the LRAMP "Completed …" time uses `formatDateTime`.
- `components/appointments/appointment-details.tsx` — `formatWelcomeSentDate` deleted; `formatAppointmentDateTime` kept (adds "at").
- `lib/session-notes/dates.ts` — uses `practiceDayOf` instead of date-fns `format`.
- `toISOString().slice(0, 10)`: `app/funding/claims/[claim_id]/page.tsx` (`formatDate(createdAt)`), `lib/client-background/panel-info.ts` and the four filename builders (`lib/crisis-plan/filename.ts`, `lib/treatment-plans/filename.ts`, `lib/reports/filename.ts`, `lib/reports/filename-sage-sr-diagnostic.ts`: `todayDateString()`), `lib/funding/format.ts` (`addMonthsToDate`), `lib/treatment-plans/commit.ts` (`addDaysToDate(start, -1)`), `lib/mse/load-report-results.ts` (`plainDateOf`, because its range dates are built as local wall-clock days).

### The calendar (Part B)
- `lib/calendar/layout.ts` — new. `layoutCalendarGrid` places every appointment for Day and Week, phone and computer: by its real start and length, side by side (booked first) or one with "+N" in a phone week, with the grid grown by whole hours for appointments outside calendar hours.
- `lib/calendar/time-slots.ts` — `buildTimedGridCells`, `TimedGridCell`, `getAppointmentSlotIndex`, `getAppointmentRowSpan`, `generateCalendarTimeSlotsFromSettings`, `CALENDAR_SLOT_HEIGHT_PX` and `formatSlotLabel` removed (nothing uses them now).
- `components/calendar/calendar-timed-grid.tsx` — draws `layoutCalendarGrid`: the same header, hour labels, colours, text sizes and empty-slot links, with each block placed absolutely inside its day column. "+N" is a link to that day's Day view.
- `lib/calendar/dates.ts` — headings from the helper (Day `Mon, 15 Feb 2027`, Week `15 Feb – 21 Feb 2027`, Month `Feb 2027`); date sums use `plainDateOf` instead of date-fns `format`; `formatDayColumnHeader`, `formatDayShortLabel`, `formatDayFullLabel` removed.
- `components/calendar/calendar-month-view.tsx` — weekday headings and day numbers from the helper. A busy week's row is now tall enough for its names and its "+N more" (see section 3).
- `components/calendar/calendar-layout.dom.selftest.tsx` — the calendar test (Part C).

### Guide, tests and scripts
- `docs/design-guide.md` — DT-1 (weekday and agreement rows, short months everywhere, plain dates never move, stored times in Sydney, helper and guard named), new DT-9 The calendar, BT-11 points to DT-9, two GU-9 rows, the DT-1 known gap removed, Change log row DA.1.
- `AGENTS.md` — the dates section names the helper, its guard and the calendar layout. `PROJECT_MAP.md` — the shared dates row says what DA.1 did.
- `package.json` — `test:guards` runs `lib/dates/format-guard.selftest.ts`, `lib/dates/format.selftest.ts` and `components/calendar/calendar-layout.dom.selftest.tsx`.
- Tests that expected a full month now expect the short one (date only changed): `lib/clients/emergency-details-summary.selftest.ts`, `lib/reports/generate-background-report.selftest.ts`, `components/shared/record-list/record-list.dom.selftest.tsx`, and the expected report `lib/reports/tom-example-report.txt`.
- Tests changed for another reason: `lib/agreement/agreement.selftest.ts` calls `formatAcceptedTime` and `practiceDayOf` because the agreement functions moved (expected values unchanged). `lib/assessments/imported-date.selftest.ts` and `lib/client-background/interview-stressors.selftest.ts` used date-fns `format` and `toLocaleDateString`, which the new guard fails in `lib/`; they now use `addDaysToDate` and `practiceDayOf` (expected values unchanged).

## 2. Completeness check

Searched `app/`, `components/` and `lib/` (outside `lib/dates/`) again for `toLocaleDateString`, `toLocaleTimeString`, `toLocaleString`, `Intl.DateTimeFormat`, imports from `date-fns` / `date-fns-tz`, `toISOString()` followed by a cut, month-name lists, local `format…Date/Time/Month` functions, and `getDate()` / `getMonth()` / `getFullYear()` / `getHours()` / `getDay()`.

What is left, and why:
- `toLocaleString` in `lib/appointment-types/format.ts` — money (`formatCurrency`). Allowed.
- `date-fns` sums (`addDays`, `startOfWeek`, …) in `lib/calendar/dates.ts`, `fromZonedTime` in `lib/appointments/attendance-score.ts`. Allowed: sums and zone conversion, not words.
- `toISOString()` without a cut (about 30 places): stored instants sent as JSON or into `formatDateForInput`. Not a day cut.
- `formatMedicareExpiry` (`lib/funding/format.ts`) — calls `formatMonth`, but keeps a "show the raw text" fallback and returns null for none; kept.
- Local functions that add words around a helper date: `datedRecordLabel`, `formatNextAppointmentLine`, `formatAppointmentDateTime` ("… at …"), `formatPartialWhen` ("Age …", "– ongoing"), `formatDobWithAge` ("(age …)"), `formatDateList` (joins dates with "and"), `formatCalendarPeriodLabel` (picks the heading by view).
- `formatTimeInput` in `components/practitioner/membership-form.tsx` — a time field's value. Fields are DA.2.
- `currentCalendarYear` in `lib/assessments/form-lists.ts` (`getFullYear`) — the upper bound of a list field's year. Fields are DA.2.
- `getDay()` in `lib/calendar/availability.ts` and `lib/appointments/resolve-mode.ts` — the weekday of a plain date parsed as a local day, used for availability rules, not shown. Right in every zone.
- `MONTH_LABELS` in `lib/dates/partial-date.ts` and `formatTimeLabel` in `lib/dates/time.ts` — inside `lib/dates/`, used by the helper and the field lists.
- `DAY_OF_WEEK_NAMES` in `lib/practitioner/format.ts` — names for availability days of the week, not dates.

The guard passes on the branch with no exceptions. Run against the files on `main` it reports 87 faults in 59 files (58 `toLocaleDateString`, 12 `toISOString` cuts, 4 `toLocaleString` on dates, 3 `toLocaleTimeString`, 4 date-fns `format`/`formatInTimeZone` imports, 1 `Intl.DateTimeFormat`, 3 date words built from parts, 2 month lists).

## 3. Dates that now show a different day, and why

The server runs in UTC. Anything that formatted a stored time without the Sydney zone showed the UTC day, which is the previous day from midnight to 10:59 am (AEST) or 11:59 am (AEDT) in Sydney. These now show the Sydney day:
- Version lists on treatment plans, crisis plans and reports (`createdAt`).
- "Created" on the treatment plan PDF.
- The report date on a claim's report list.
- The questionnaire link expiry in emails and the send preview (`formatQuestionnaireExpiryDate`, confirmed in the brief).
- The assessment date on results pages and the assessment details card (`formatNavDate`, confirmed in the brief), the client page's ASQ and PSF dates, and the client's assessments table.
- "Completed …" for the background on the client page.
- Today's date in the PDF file names of reports, plans and SAGE-SR reports.
- "Today" for a person's age on the background info panel, and "this year" for the funding summary and history ages, which used UTC.

Things that ran in the browser used the browser's zone. They now show Sydney time in any browser:
- The communications page (sent date and time), the questionnaire link expiry panel, the session note "saved at" time.
- Plain dates parsed as UTC midnight (`new Date("1990-05-04")`): date of birth on the clients list and the crisis plan date on emergency details showed the day before in a browser west of UTC. A plain date never moves now.

Date sums that were wrong in Sydney:
- The funding approval form's suggested end date (`addMonthsToDateString`) ran in a Sydney browser and landed one day early (local midnight cut as UTC). It's now right. This changes the end date the form suggests, not anything stored.
- The treatment plan "day before" (`commit.ts`) and the MSE report range were right on the UTC server and would have been wrong on a Sydney server; now right in every zone. No change in production.

The shared `formatDate` read only the first ten characters of ISO text, so `2026-12-27T21:00:00.000Z` gave 27 Dec; it gives 28 Dec now.

Other visible changes: every full month name is now three letters (reports, letters, plans, PDFs, emails, the intake's date of birth check). "Sept" (what `en-AU` wrote) is now "Sep". The Dashboard and the calendar Day heading read `Mon, 28 Dec 2026` instead of `Monday, 28 December 2026`. The Week heading loses its weekdays (`15 Feb – 21 Feb 2027`), as asked. The interview's date of birth line shows `4 May 1990 (age 36)` instead of `1990-05-04 (age 36)`. Text already saved in a report snapshot is not rewritten, but PDFs drawn from a snapshot format its stored dates when drawn, so they show short months.

## 4. Choices and assumptions

- **Sep, not Sept.** The month list the date fields already use is three letters, so the written date matches the field.
- **Text with a time and no offset is UTC.** Every stored time is `timestamptz`; text without an offset only comes from raw SQL.
- **Empty and unreadable both give "".** Pages that showed "—" or "Not recorded" add it themselves (`|| "—"`), so they look as before. An assessment answer that can't be read still shows as typed.
- **`addMonthsToDate` keeps the old roll-over** (31 Jan + 1 month = 3 Mar), so the suggested end dates don't change apart from the Sydney fix.
- **Phone week "+N".** Shown as plain muted text beside the block, the same look as Month view's "+N more". A cancelled appointment is drawn in a phone week only when no booked appointment overlaps it; any hidden appointment is counted on a drawn one it overlaps (or the nearest drawn one in its group).
- **Overlap groups.** Appointments are grouped by really overlapping times; within a group, booked ones take the left lanes first. Touching times (9:00–9:30 and 9:30) are separate.
- **Minimum height.** A block is at least 24 px tall unless the next block in its lane starts sooner; then it stops short so nothing is covered.
- **Grid hours.** Rows start at the practitioner's start time and run to their end time, exactly as before when nothing is outside. An appointment before the start moves the first row back to its whole hour; one ending after the last row moves the bottom to the next whole hour (capped at midnight).
- **Rows are 48 px including their line** (before, each row was 48 px plus a 1 px border), so an hour is exactly 48 px on a phone.
- **Month view.** Checking "+N more" showed that on a phone a six-week month cut off the second name and the whole "+N more" line, and on a computer a day with four or more names squashed them into slivers with no "+N more" visible. Each week row now has a minimum height that fits its busiest day's names and "+N more" on both layouts. Quiet weeks keep the old 3.5 rem. The grid already scrolled inside its box, so a busy month on a short screen now scrolls instead of hiding names. The look on a tall screen is unchanged.
- **Guards without exceptions.** The appointment block's classes are unchanged so the button guard's existing BT-11 entry still matches; "+N" is plain text so it isn't a hand-made button. Nothing was added to any allow-list.

## 5. Anything unsure — please check

- The Month view row heights (section 4): it's a fix to the shared component, but it makes busy weeks taller on short screens.
- "+N" in a phone week is small (about 10 px text, in a 46 px column). BT-11 keeps the calendar's own look, but it is under PH-1's 44 px.
- Two appointments under 30 minutes back to back on a phone (say 12:00 and 12:10, ten minutes each): the first is drawn as a thin sliver, because 24 px would cover the second. They don't overlap in time, so DT-9 point 5 says not to put them side by side.
- The Dashboard heading used the calendar's Day heading, so it changed to `Mon, 28 Dec 2026`. If the Dashboard should keep a long weekday, it needs its own rule.
- The guard reads `toLocaleString` as a date when its options are date options, its receiver is `new Date(…)`, or the receiver's name sounds like a date (`sentAt`, `createdAt`, `date`, …). A date in an oddly named variable with no options would get through. Date words built from parts are found by names (`day`, `month`, `year`, `dd`, …) joined by a space, comma, slash or dot.

## 6. Checks run, with results

All run after `rm -rf .next`, on the final code:
- `npx tsc --noEmit` — passes.
- `npm run test:guards` — passes, including the three new tests, `lib/ui/status-colours-guard.selftest.ts`, `lib/navigation/page-registry-guard.selftest.ts` and `lib/ui/date-fields-guard.selftest.ts`.
- Every self-test except `lib/reports/tom-example-db.selftest.ts`: 196 run, 196 pass.
- `lib/dates/format.selftest.ts` — 68 answers each with `TZ=UTC`, `TZ=Australia/Sydney` and `TZ=America/Los_Angeles`; all three identical.
- `npx eslint .` — 21 errors, 55 warnings: the same messages as `main`.
- `npm run build` — passes.

**Planted faults, guard 1** (each planted in an in-memory copy of `lib/funding/format.ts`, never written to disk): toLocaleDateString, toLocaleTimeString, toLocaleString with date options, toLocaleString on `sentAt`, toLocaleString on `new Date(…)`, Intl.DateTimeFormat, `format` from date-fns, `format as show` from date-fns, `formatInTimeZone` from date-fns-tz, `toISOString().slice`, `.split`, `.substring`, a cut through a named variable, a cut with a regular expression, a full month list, a short month list, a month map, `${day} ${month} ${year}`, `${p.day} ${NAMES[p.month - 1]}`, `${dd}/${mm}/${yyyy}`, `[day, monthName, year].join(" ")` — all 21 caught. Money, plain numbers, `addDays`, `fromZonedTime`, a bare `toISOString()`, `${year}-${month}`, durations and weekday lists are not flagged.

**Planted faults, guard 2** (each planted in `lib/calendar/layout.ts` in a temporary copy of the repo in `/tmp`, then the test run there):
| Row | Fault planted | Caught by |
| --- | --- | --- |
| 9:00 cancelled and 9:00 booked | booked no longer before cancelled | "9:00 cancelled then 9:00 booked" |
| 9:00 and 9:30 | touching times count as overlapping | "9:00 and 9:30, 30 minutes each" |
| 9:00 for 90, then 10:30 | length rounded up to whole hours | "9:00 for 90 minutes, then 10:30 for 50" (and two others) |
| 9:00 for 80 and 10:00 for 50 | a second lane is left out (the old fault) | "9:00 for 80 minutes and 10:00 for 50" (and three others) |
| Three at 9:00 | "+N" counts only one | "three at 9:00" |
| 6:30 with hours from 8:00 | grid never grows earlier | "6:30, with hours from 8:00" |
| 8:30 pm for 80 minutes | grid never grows later | "8:30 pm for 80 minutes, with hours to 8:00 pm" |
| None | one extra row | "none" |

**Phone-width check.** The calendar page needs sign-in and the database, which this VM doesn't have, so I drew the real `CalendarControls`, `CalendarTimedGrid` and `CalendarMonthView` to static HTML with the app's own Tailwind CSS (a temporary script, deleted) and opened them in Chrome at 320, 375, 700 and 1200 px: Week, Day (Mon, Thu, Fri, Sun) and Month, with every case above in one week, long made-up names, and two ten-minute appointments back to back. Nothing ran past the screen and no block covered another at any width. Phone week: 11 drawn + 4 counted = 15 given; computer week: 15 drawn. Month at 320×568, 375×667, 700×900, 1200×800 and 1200×1000 with six appointments on one day: no name or "+N more" cut off (before the fix, eight were). No other screens were opened in a browser.

## 7. Noticed outside the round

- `formatDateForInput` (`lib/dates/practice-time.ts`, used by date fields) can't read Postgres text with a space and returns "". For DA.2.
- `appointmentEndTimeUtc` builds a local `Date` from parts before converting; wrong on a server in a zone with a daylight saving gap at that time. Fine on UTC.
- `lib/funding/claims-page.ts` has a default date formatter `(v) => v ?? "—"` that shows raw `yyyy-MM-dd` if a caller forgets to pass one.
- The calendar's empty-slot accessible name reads `Add appointment on 2027-02-15 at 09:00` (raw date and time). Left, as the wording around a date doesn't change this round.
- `generateCalendarTimeSlots` in `lib/calendar/time-slots.ts` was already unused before this round.

## Privacy impact

None. No new field, column, log entry, service or data flow. Dates are formatted differently, nothing is stored differently. Tests, fixtures and screenshots use made-up names only.
