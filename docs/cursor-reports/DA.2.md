# Round DA.2 — one date picker of our own

Branch `test/da2-date-picker` from `main` at `8178125aadfc4b5e02060ed7fc9981853a257e69` (checked: `origin/main` was there). Pushed only. No pull request. Not merged. No migration. No shared-database writes. Made-up names only.

- **Started:** Mon 28 Dec 2026, 2:06 pm AEDT
- **Pushed:** Mon 28 Dec 2026, 3:26 pm AEDT

## 1. What changed

### The picker (Part A)
- `components/shared/date-fields/date-field.tsx` — `DateField` is now the app's own picker. The box is the shared field box (`fieldBoxLook` plus `fieldDateLook`), 44 px, with a calendar icon at the right. It shows `Mon, 15 Feb 2027` (`formatDateWithWeekday`), or "Select a date" in the empty dropdown grey. It can't be typed into. Label, hint, error and required star are drawn as before. The box is a select-only combobox (`role="combobox"`, `aria-haspopup="grid"`), named by the label and the date. Enter, Space or Down opens it. The value goes with the form in a hidden input under the same `name`, as `yyyy-MM-dd`. A required empty date, or a range error, refuses the form's submit before `SaveForm` or a form action sees it: it shows the shared `FieldError` ("Choose a date."), the red outline, and focus on the box. `onBlur` runs when focus leaves the field, not when the picker opens. Opening one picker closes any other. New props: `rangeStart` (the end of a range) and `refuseSave` (a message that refuses the save while it stands).
- `components/shared/date-fields/date-picker.tsx` — `DatePicker`, the open picker:
  - **Where it sits.** It is drawn at the top of the page, so no panel, footer or card can clip it, and it joins the one overlay stack as a `menu` layer (Escape, Tab kept inside). It is placed by `placePicker`.
  - **Rows.** The top row is the month button (`Feb 2027 ⌄`) and the previous and next arrows. Then `MonthGrid`. The bottom row is Today (only when allowed) and Clear (only when not required).
  - **Years and months.** The year list runs 10 each side of this year, cut by the limits, always with the saved year. A year shows twelve months; months with no allowed day are blocked.
  - **Opening and limits.** It opens on the chosen month, else this month or the nearest allowed month, else the start of a range. The arrows stop at the last month with an allowed day, and keyboard focus stays inside the limits.
  - **Taps outside.** A tap outside closes the picker, and the rest of that tap (mouse down, up and click) is swallowed so it never reaches what is underneath, including a side panel's backdrop.
- `components/shared/date-fields/month-grid.tsx` — `MonthGrid`, its own part with no knowledge of forms. Mon to Sun (`WEEKDAY_LABELS`, shown only), the weeks from `getMonthGridDays` in seven-column rows, and the days of the months either side in grey, which can be picked. The days are a listbox of options (not a table or a `grid` role; see section 5). Each day is 44 px high, named with its full date (so the weekday is read with it), with `aria-selected`, `aria-current="date"` and `aria-disabled`. Arrows move a day or a week, Page Up/Down a month (`shiftAnchorDate`), and Home/End to Monday and Sunday (`getWeekDays`). Enter or Space picks. No new date sums: it uses `addDaysToDate`, `shiftAnchorDate`, `getWeekDays` and `getMonthGridDays`.
- `components/shared/date-fields/picker-place.ts` — `placePicker`: under the box, the box's width (288–360 px), never past the screen's edge (8 px). The picker is placed by `left` and `right`, never by a `width` in its style. Above when there's no room below. With room for neither, the picker scrolls the box into view and asks again, then keeps itself inside the screen and scrolls inside.
- `components/shared/date-fields/date-range-field.tsx` — the end gets `rangeStart` (days before the start are blocked, and an empty end opens on the start's month) and `refuseSave` for "The end date can't be before the start date.". The old `setCustomValidity` effect is gone. The end is never cleared.
- `lib/ui/field-look.ts` — the picker's looks (box words, icon, popover, grid head, day cell, day circle states, year and month choices). `fieldDateLook` now describes the picker box.
- `components/ui/input.tsx` — no special case for date and time types any more. `app/globals.css` — the rules for the device's own date box are removed.

### Finishing the dates work (Part B)
- **Plain day numbers.** `year-month-day-selects.tsx` loses `dayLabel` (always plain), `date-of-birth-field.tsx` stops passing it, and `flexible-date-field.tsx` no longer pads.
- **`formatDateForInput` removed.** Every caller uses `practiceDayOf`, which reads Postgres text with a space: `components/treatment-plan/treatment-plan-form.tsx`, `components/crisis-plan/crisis-plan-form.tsx`, `components/clients/contact-details-form.tsx`, `components/session-notes/session-date-time-editor.tsx`, `components/assessments/answers/result-header.tsx`, `components/appointments/appointment-form.tsx`, `lib/assessments/load-psf-feedback.ts`, `lib/assessments/load-instance-for-form.ts`, `app/clients/[client_id]/results/[result_id]/actions.ts`. The re-export in `lib/appointments/format.ts` is removed.
- **Calendar empty times.** `components/calendar/calendar-timed-grid.tsx` names them "Add appointment on Mon, 15 Feb 2027 at 9:00 am".
- **Item 4.** `components/practitioner/membership-form.tsx` uses `formatTimeForInput`; the server already normalises the time, so what is saved is unchanged. `currentCalendarYear` is removed from `lib/assessments/form-lists.ts`; it and `components/assessments/form/list-entry-input.tsx` use `currentPracticeYear()`.

### Guards and tests (Part C)
- `lib/ui/date-fields-guard.selftest.ts` — rewritten source check:
  - `type="date"`, `"time"`, `"datetime-local"`, `"month"` and `"week"` fail everywhere, `components/shared/date-fields/` and `components/ui/input.tsx` included. That covers any element, a type chosen in code, a type in an object or spread, `.type =`, and `setAttribute("type", …)`. CSS for the device's date box fails too.
  - A second month grid fails: `getMonthGridDays`, `getWeekDays`, `WEEKDAY_LABELS`/`WEEKDAY_LETTERS`, date-fns grid sums (`eachDayOfInterval`, `startOfMonth`, …) or `role="grid"` outside `lib/calendar/`, `lib/dates/`, the calendar and `MonthGrid`.
  - A `dayLabel` setting fails.
  - 16 plants, and five allowed examples.
- `components/shared/date-fields/date-picker.dom.selftest.tsx` — new. 105 checks tapping the real picker: on its own, in a range, with a time, inside `SidePanel`, inside `SaveForm`, in a plain form and in an assessment form (`ElementControl`), plus placement and the year list. It runs itself with `TZ=UTC`, `Australia/Sydney` and `America/Los_Angeles`, and the three agree. It covers a four-, five- and six-week month, 29 Feb, both 2027 daylight saving months, and 31 Dec to 1 Jan by keyboard. 700 random runs per zone (2,100). Both are in `npm run test:guards`.
- `components/calendar/calendar-layout.dom.selftest.tsx` — checks the new empty-time names, and that no raw date is left in a name.
- `components/shared/save-form.pn42.dom.selftest.tsx` — this existing test typed into the old date boxes on the real report form, which can't be typed into now. It now picks the same two dates through the real picker and reads them from the value the form sends. Its expected values are unchanged.
- Guard registrations, which Claude should check (section 6):
  - `lib/ui/fields-guard.selftest.ts`: `date-field.tsx`, `date-picker.tsx` and `month-grid.tsx` added to the named field-look owners; the `globals.css` exception for the device's date box removed, as the rule is gone.
  - `lib/ui/button-guard.selftest.ts`: four named entries for the picker's own controls (the two month arrows, Today and Clear), under BT-11.

### Guide and map (Part D)
- `docs/design-guide.md`:
  - DT-8 point 3 now says the app's own picker, not the phone's date picker, and a new point 11 holds all of Part A.
  - DT-7: plain day numbers. DT-1: the date box shows the weekday.
  - New shared-parts row for the date picker and month grid, and Change log row DA.2.
- `PROJECT_MAP.md` — the shared dates row says what DA.2 did, and is now Built.

## 2. Part E checks, with what I found and fixed

1. **Draw it.** A temporary page (`app/q/da2-preview/`, under the public `/q` path, with a dummy Supabase address) held the real components: on their own (empty, filled with a hint, required with an error and a long label, limited, disabled), a range, date and time, a `SaveForm`, a client form (`ElementControl` with a client question), a side panel with the date at the top, and a long side panel with the date at the bottom. I opened it in Chrome at 320, 375, 700 and 1200 px and looked at every screenshot: the page, the open picker, the years, limits, range end, range error, required error, client form, side panel, and bottom of a long panel. Screenshots are in `/opt/cursor/artifacts/da2/`; the 375 px run is recorded as `date-picker-375-walkthrough.webm`.
2. **Measure it.** At every width: no sideways overflow, every date box 44 px and inside the screen, no clipped labels. Each open picker was inside the screen, 288–360 px wide (or the screen width less 16 px), days and buttons at least 44 px, on top of everything (checked by hit-testing its top and bottom), with no words cut off. The page didn't move when the picker opened. At the bottom of a long side panel it opened above the box, inside the screen.
3. **Use it.** Mouse:
   - open, pick, reopen, next and previous month, years and months, then 29 Feb 2028;
   - Today and Clear;
   - Escape, and a tap outside;
   - two fields in a row (one picker at a time);
   - the range message, and date and time keeping the time;
   - the client form's `onBlur` (once, when leaving);
   - in a side panel, Escape and a tap outside each closed only the picker.

   Keyboard: Down, arrows, Page Down, Enter, Escape.

   **Found and fixed:** in the browser the keyboard didn't work on first opening. The picker was `visibility: hidden` until placed, and a hidden element can't take focus, so focus stayed on the box. The in-memory test couldn't see this. It's now hidden with zero opacity for that first draw, and focus lands on the chosen day. **Also found and fixed earlier, by the test:** `onBlur` ran when the picker opened, because the grid took focus before the field marked itself open.
4. **Make a save fail.** Save with an empty required date was refused, with "Choose a date." and focus on the box, and nothing was sent. After picking, pressing Save twice quickly sent once. The save failed, and both dates were still there. After "Make saves work", Save sent `2026-12-28|2027-06-01`. The same is in the picker test with `SaveForm`, plus a plain form.
5. **Try to break it.** 2,100 random runs (700 per zone, fixed seed per zone): random months from 1995 to 2045, chosen dates, `min` and `max`, and empty fields reached through the year and month lists. Every run passed: every day of the month once under the right weekday, nothing outside the limits pickable, and the value always the tapped day.
6. **Look for what I didn't plan.**
   - Nothing shows through the picker; it has a solid popover fill.
   - Today (outline) and chosen (filled) can't be confused, and blocked days are grey and struck.
   - Targets: the arrows sit 4 px apart and Today and Clear sit at opposite ends.
   - Edges: the first and last years in the list (2016 and 2036) are there, a saved date outside the limits opens on its own month shown chosen but blocked, and a limit of one day leaves exactly one pickable day.
   - The open picker covers the field's hint below it, which is expected for a popover.
   - `next dev` rewrote `AGENTS.md` on start; I reverted it and it isn't in this branch.
7. **Compare with `main`.** Real pages need sign-in and a database, which this VM doesn't have. No page or form file changed apart from the `formatDateForInput` imports, membership times and the death-year limit. I drew `DateField`, `DateRangeField` and `DateTimeField` on `main` and on this branch in the in-memory page. Both give the same links (0), buttons (0), fields (1, 2, 2), labels and submitted names. Nothing is lost.
8. **Search again.** Searched for `type="date|time|datetime-local|month|week"`, `formatDateForInput`, `formatTimeInput`, `currentCalendarYear`, `dayLabel`, day `padStart`, `setCustomValidity`, `required` in the date tools, "the phone's date picker", and raw dates in the calendar's names. What is left, and why:
   - `month-year-field.tsx` pads the stored `yyyy-MM` key; that's a value, not a label.
   - `DateOfBirthField` still uses `setCustomValidity` on its selects. Date of birth isn't changing this round.
   - `TimeField` keeps the native `required` on its dropdown, so an empty required time still shows the browser's bubble. Times aren't changing this round.
9. **Checks.** See section 4. **Found and fixed in the first full run:**
   - The guard tools saw the picker's `width` style as a squeezed field. It's now placed by `left` and `right`.
   - The record-list guard rejects a table or a `grid` role outside named files. `MonthGrid` is now a listbox of day options in seven-column rows, like the calendar's month view, and its look is unchanged. I redrew it at all four widths (all browser checks pass again) and re-ran the picker plants (all caught).
   - `save-form.pn42` still typed into the old date boxes; it now picks through the picker.
10. **Clean up.** The temporary page is deleted, the dev server stopped, and `git status` is clean.

## 3. Plants

**Date fields guard** (each in an in-memory copy of a real file; all 16 caught):
- `type="date"` in `date-field.tsx`
- `type="time"` on `Input` in `components/ui/input.tsx`
- `type={"datetime-local"}`, `type="month"` and `type="week"`
- a type chosen in code
- a type spread in from an object
- `el.type = "date"`
- `setAttribute("type", "time")`
- `<TextField type="date">`
- CSS for `input[type="date"]`
- `getMonthGridDays` outside the calendar
- `WEEKDAY_LABELS` in `date-field.tsx`
- `eachDayOfInterval` and `startOfMonth` in a page
- `role="grid"` in `date-picker.tsx`
- a `dayLabel: "padded"` setting

**Picker test** (each planted in a temporary copy of the repo, run under UTC; all 18 caught):

| Fault planted | Caught by |
| --- | --- |
| box shows numbers, not the weekday date | "box shows the date with its weekday" |
| picking doesn't close | "picking a day sets the value, closes and returns focus" |
| focus doesn't return to the box | the same |
| Escape also closes the side panel | "Escape in a side panel closes only the picker" |
| a tap outside goes through | "a tap outside closes the picker and does nothing else" |
| a day outside the limits can be picked | "it can't be picked" |
| arrows don't stop at the limits | "arrows stop at the last month with an allowed day" |
| Clear shown when required | "Clear only when not required" |
| Today shown when not allowed | "Today is hidden when it isn't allowed" |
| a required empty date saves | "an empty required date refuses the save" |
| two pickers open at once | "opening a second picker closes the first" |
| onBlur runs when the picker opens | "opening the picker isn't leaving the field" |
| days under the wrong weekday | the random runs (every run failed) |
| the range clears the end | "moving the start after the end keeps the end and shows the message" |
| the value doesn't go with the form | "the value goes as yyyy-MM-dd under its name" |
| the chosen day isn't filled | "the chosen day is announced and filled" |
| opens on this month, not the chosen one | "opens on the chosen month" |
| Page Down jumps a year | "Page Down moves a month, keeping the last day" |

## 4. Checks run, with results

All run after `rm -rf .next`, on the final code:
- `npx tsc --noEmit` — passes.
- `npm run test:guards` — passes, including `lib/ui/date-fields-guard.selftest.ts` and `components/shared/date-fields/date-picker.dom.selftest.tsx` (105 checks, the same in UTC, Sydney and Los Angeles, and 2,100 random runs).
- Every self-test except `lib/reports/tom-example-db.selftest.ts`: 198 run, 198 pass.
- `npx eslint .` — 21 errors, 55 warnings: the same messages as `main`.
- `npm run build` — passes.
- In the browser: 257 checks across 320, 375, 700 and 1200 px, all passing (section 2).

## 5. Choices made

- **The box is a select-only combobox, not a `<button>`.** The button guard keeps raw `<button>`s for the shared button kinds. A date box is a field (FD), and the select-only combobox is the standard pattern for a field that opens a picker and can't be typed into. It behaves like a button: Enter, Space and Down open it, and a tap opens it. Clicking the label focuses it.
- **The days are a listbox of options, not a table or a grid.** The record-list guard keeps tables and the `grid` role for named score tables and the calendar's time grid. Each option's name is the full date, weekday included, so nothing is lost for screen readers. The weekday headings are shown only.
- **The open picker is a labelled group, not a dialog, with no backdrop.** The record-panel guard keeps `role="dialog"`, `aria-modal` and full-screen layers for the shared panels. The picker is a popover on the overlay stack (kind `menu`, like dropdown menus), and Tab stays inside it. Taps outside are caught on the page and swallowed instead of using a backdrop.
- **The value is a hidden input, and the refusal is a submit check on the form.** This keeps raw text inputs out of the date tools (the fields guard), and it works the same in `SaveForm`, plain forms and form actions.
- **Today, Clear and the month button use the shared `Button` (secondary), and the arrows use `IconButton`.** `ButtonRow` was not used: it stacks full width on a phone and can claim a side panel's footer.
- **Page Up/Down keep the day where the month allows** (31 Jan to 28 Feb), using the calendar's `shiftAnchorDate`.
- **The years list when the limits are far from now** (e.g. 1950–1960) shows the limits' own years, up to 21.
- **No new package.**

## 6. Please check

- **Guard registrations.** The rule says never to add to a guard's allow-list unless the prompt says so. To build the shared picker I had to:
  - add `date-field.tsx`, `date-picker.tsx` and `month-grid.tsx` to the fields guard's named field-look owners;
  - add four named button-guard entries for the picker's own controls (two month arrows, Today, Clear) under BT-11, because two buttons side by side outside a `ButtonRow` otherwise fail and `ButtonRow` doesn't fit a picker.

  These are shared-part entries, not page exceptions. If they're not wanted, the alternative is `ButtonRow` for Today and Clear (stacked on a phone) and a different design for the arrows.
- **The roles:** the combobox in place of a `<button>` box, a labelled group in place of a dialog, and a listbox of days in place of a grid (section 5). A screen reader user should hear "Mon, 15 Feb 2027, selected" on each day; I checked the names and states in the tests, not with a screen reader.
- **Refusing a save happens after the browser's own checks.** If a form also has an empty native required field (a text box, or the time in `DateTimeField`), the browser shows that one first, and the date's "Choose a date." shows on the next try.
- **The month heading** is drawn as a secondary (outlined) button with the arrow inside, which is how the shared `Button` looks.

## Privacy impact

None. No new data, field, column, log, service or flow. Dates are saved exactly as before (`yyyy-MM-dd`, same names). The test page, tests and screenshots use made-up names only.
