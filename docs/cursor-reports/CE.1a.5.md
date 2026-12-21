# Round CE.1a.5 — Flexible date: Year or Age on one dial

Branch: `test/ce1a-date-fields`. No migration. No database writes.

## 1. What changed

- `lib/dates/flexible-year-age.ts`: builds the year list and the dial labels with `assessAge` and `displayedAge`. Picking a row stores only the year.
- `components/shared/date-fields/flexible-date-field.tsx`: Year and Age are two boxes over one native select. Month and Day stay optional on the next line. The typed Year box is gone.
- `components/shared/date-fields/date-fields.selftest.ts`: checks client-at-event, person, no date of birth, and that a pick stores only the year.
- `lib/ui/date-fields-guard.selftest.ts`: fails if the flexible date field contains a text or number input.
- `components/assessments/form/element-control.tsx`: comment only, age is picked beside Year.
- `docs/design-guide.md`: DT-7 describes the Year ⇄ Age dial, and the change log has CE.1a.5.

`FlexibleRangeField` uses the same field, so "who raised you" and previous jobs change with it. Suicide attempts use the same field.

## 2. Completeness check

Searched for `Year or age`, `typed into Year`, `isWholeAge`, `yearFromTypedAge`, and `type="number"` in components.

- The typed year-or-age path is gone from `FlexibleDateField`.
- `yearFromTypedAge` is still in `lib/dates/age.ts` and `lib/client-background/partial-date.selftest.ts`. Nothing in the form calls it now. Left in place because the self-test still covers it.
- Still typed by hand, and left because this round only changes the flexible date:
  - person list Age, and Age when they passed away (`list-entry-input.tsx`)
  - person list From year, To year, and Year of death
- `AGENTS.md` still says age is typed into Year. Not edited; the prompt named only the design guide.

## 3. Choices and assumptions

- One native `<select>` sits transparently over both boxes. Tapping either box opens the same wheel. VoiceOver gets one control, labelled "year or client's age" or "year or age now". The open options show both values. The closed boxes show only the year and only the age, so the long dial label is not cut off.
- The box not tapped last is shaded. A keyboard or VoiceOver pick does not know which box was intended, so neither box is shaded until a tap.
- Person years run from this year back 120 years. Client-at-event years run from the birth year to this year. A saved year outside the list is kept.
- A year-only row uses the existing approximate age, shown with `~`. When that year also has a month and day, the label uses the exact age.
- Person dial labels follow the prompt: `1974 · ~52 now`. Client labels use `aged`, and the approximate mark stays: `2015 · aged ~30`.
- `date-only` is unchanged: Year, Month and Day on one line, no Age box.
- Month and Day moved to the next line for person and client-at-event, as the prompt asked.

## 4. Anything unsure

- On 15 Jun 2026, a year-only birth of 1974 is `~51`, because the age logic treats a year-only date as 1 July. The `~52` label holds later in 2026. Claude should check that Ben wants the existing July rule, not a plain year subtraction.
- FM-7 still says flexible dates use Year / Month / Day on one line. Month and Day now sit on the next line. The prompt asked to change DT-7 only.
- An ambiguous age, such as a year and month in the birth month, shows "could be …" in the Age box. That text may be tight at 375 px.

## 5. Checks

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: passed
- `npx eslint .`: 23 errors and 69 warnings
- `npm run build`: passed
- Phone check: the signed-in app could not be opened here. The four fields were rendered at 375 px: a family date of birth (`1974` and `~52`), a history start (`2015` and `~30`), who-raised-you From and To, and a suicide attempt date (`2019` and `~34`). The row fitted, and the closed boxes showed the year and the age separately. Month and Day sat on the next line.

## 6. Noticed outside the round

- Person-list Age, From year, To year, and Year of death are still typed number boxes.
- `AGENTS.md` still describes typing an age into Year.
- FM-7 still says the flexible date stays on one line.
