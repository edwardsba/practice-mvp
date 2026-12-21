# Round CE.1a.6 — Design guide rule DT-8, picking dates

Branch: `test/ce1a-date-fields`. No migration. No database writes.

## 1. What changed

- `docs/design-guide.md`: DT-8 added after DT-7, in the wording Ben approved on 21 Dec. Component names already matched the code (`DateField`, `DateRangeField`, `DateOfBirthField`, `FlexibleDateField`, `FlexibleRangeField`, `MonthYearField`, `TimeField`, `DateTimeField`). DT-7 now points to DT-8 for which field to use, and keeps how each field works and the iPhone rules. FM-7 points to DT-8 and DT-7. Change log row added.
- `AGENTS.md`: the line about an age typed into Year is gone. One line says any year, month, day or time entry uses the shared date tools, and points to DT-8.
- `.cursor/rules/design-guide.mdc`: the example rule IDs now include DT-8. The file does not list a catalogue of rules.
- `components/assessments/form/list-entry-input.tsx`: person-list Age uses `FlexibleDateField` in person mode. From year and To year use `FlexibleRangeField`. Year of death and Age when they passed away are one `FlexibleDateField`. An old stored age that the dial cannot show uses "Previously entered: …".
- `lib/assessments/person-list-dates.ts`: converts between the stored numbers and the partial dates the shared fields use. Stored JSON is unchanged: `age`, `fromYear`, `toYear` and `deathYear` stay numbers.
- `lib/assessments/person-list-dates.selftest.ts`: checks the age and year conversion, including the 1 July rule.
- `components/shared/date-fields/flexible-date-field.tsx` and `flexible-range-field.tsx`: optional `disabled`, so a locked person list stays locked.
- `lib/ui/date-fields-guard.selftest.ts`: a number input named year, month, day or age is caught, including an `aria-label`. The guard also fails if `docs/design-guide.md` does not contain `DT-8`.

## 2. Completeness check

Searched `app/` and `components/` for `type="number"`, `inputMode="numeric"`, and the old labels Age, From year, To year, and Year of death.

- The person-list number boxes are gone.
- Remaining number boxes are counts, fees, tax, appointment length, and appointment number. They are not dates.
- Medicare card number uses a numeric keypad. It is not a date.
- **Age on arrival in Australia** (`components/client-background/personal-details-panel.tsx`) is still a typed age. Left: this round named the person-list boxes, and that field stores an age with no date beside it.
- DT-8 point 3 matches a real export for every case. `components/shared/date-fields/` also has `year-month-day-selects.tsx`, which is the shared Year / Month / Day control inside those tools, not a separate field. `index.ts` and the self-test are not fields. Nothing in point 3 is missing.

## 3. Choices and assumptions

- Age is stored as a number today. On the way in, the stored age becomes a birth year with `yearFromTypedAge` as of today, and the dial shows that year. On the way out, `assessAge` in person mode turns the picked date back into an age, and only that age is written. The date itself is not stored. A year-only age uses the existing 1 July rule, so the stored number can differ from a plain year subtraction before July.
- An ambiguous age, such as a year and month with no day in the current month, stores the higher age, because the person list keeps one number.
- Before 1 July, a stored age can fail to round-trip through a year. The dial then stays empty and the line reads "Previously entered: 30" until a new year is picked. The stored number is left as it is.
- From and To are calendar years of someone else's history, so the range uses date-only mode. The client's date of birth is not used as the start of that list.
- The person list has no date of birth. The death field is therefore Year only, the same as a client-at-event date with no date of birth: no age side. A stored "age when they passed away" still shows as "Previously entered: aged 72". Picking a death year does not rewrite that stored age.
- Month and day can be picked while the card is open. Only the year is stored, because that is what the person list stores today. Reopening the card shows the year again.
- A death year before 1900 can appear in the shared year list. The person-list parser already drops years before 1900, so the pick is not stored.
- The age rule is unchanged: a year-only date counts as 1 July, and an age from a year alone shows with ~.

## 4. Anything unsure

- DT-8 point 8 says ages are never stored. The person list still stores an age number, because this round was told not to change stored data. Claude should confirm that the edge conversion is the intended reading until a later round stores the date.
- FM-5 still says Age and the Passed away tick share one line. The age dial needs the full width, so the tick now sits under the age field.
- PH-2 still says side-by-side fields are only Year / Month / Day. The person and client-at-event dial puts Year and Age side by side, with Month and Day on the next line.
- On a date-only row, Year, Month and Day stay on one line. At 375 px the boxes are narrow. The screenshot still showed 2010, Jun and Month. Claude may want those three lists stacked on a phone.
- The death year list includes 1896 to 1899. Those years cannot be saved.

## 5. Checks

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: 140 passed
- `npx eslint .`: 23 errors and 69 warnings
- Phone check: the signed-in app could not be opened here (no database or Supabase keys). A temporary page rendered the person list at 375 px. Age showed 1996 and ~30, with Month and Day on the next line. From showed 2010 and To showed 2018. Year of death showed 2012, and "Previously entered: aged 72" was visible. Picking Mar, Jun and Feb kept those years. The page width stayed 375 px. No typed age or year box was on the page. The temporary page was removed before the commit.

## 6. Noticed outside the round

- Age on arrival in Australia is still typed.
- FM-5 and PH-2 still describe the older one-line date layout.
- `yearFromTypedAge` is used again, by the person-list age conversion.
