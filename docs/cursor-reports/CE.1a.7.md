# Round CE.1a.7 — Date fields in the approved field shape (FD)

Branch: `test/ce1a-date-fields`. No migration. No database writes.

## 1. What changed

- `components/shared/date-fields/flexible-date-field.tsx`: person and client-at-event modes use a 2 × 2 grid (Year | Age, Month | Day). Ordinary dropdowns with arrows; picking Year or Age still fills both from the same year↔age list. Removed ⇄, `bg-muted` shading, and captions under the boxes. One help line: "Pick a year or an age; the other fills in." plus " Approximate." when needed; an error replaces it. Day lists use `daysInMonth`; an impossible day clears when the month changes.
- `components/shared/date-fields/year-month-day-selects.tsx`: exports `daysInMonth` and `daysInMonthChoices`. Month | Year stays side by side on a phone (no stack).
- `components/shared/date-fields/date-field.tsx`, `time-field.tsx`, `date-of-birth-field.tsx`, `month-year-field.tsx`, `date-range-field.tsx`, `date-time-field.tsx`, `flexible-range-field.tsx`: labels above; no "(optional)"; required shows a red *; one help line with error replacing it; red outline when invalid.
- `DateOfBirthField`: **uses** `clientFacing` for DT-5 wording on the age help line (`you're …` vs `aged …`). Removed the unused `void clientFacing`.
- `components/client-background/relationship-panel-shared.tsx`: Started and Ended stack (one field per line), so Year / Month / Day are not crushed at 375 px.
- `components/client-background/caregivers-section.tsx`, `components/clients/contact-details-form.tsx`, `components/funding/funding-approval-form.tsx`, `components/treatment-plan/treatment-plan-form.tsx`: dropped "(optional)" / `optional` on date labels and props.
- `docs/design-guide.md`: DT-7 describes the 2 × 2 layout; FM-5 and PH-2 updated; Change log row for CE.1a.7. No full FD section (that is FD.1).
- `lib/ui/date-fields-guard.selftest.ts`: fails if `components/shared/date-fields/` contains "(optional)", `⇄`, or `bg-muted`.

## 2. Completeness check

Searched `components/shared/date-fields/` for `(optional)`, `⇄`, `bg-muted`, and `daysThrough(31)`. None left.

Searched `components/` and `app/` for raw `type="date"` / `type="time"` outside `date-field.tsx`. None.

Searched for `PartialDatePicker` and relationship `grid-cols-2` Started/Ended. The crushed pair is stacked.

Left out of this round (other fields / later FD):

- Non-date form fields still use their own shapes (text, choice buttons, etc.).
- Age on arrival in Australia is still a typed age (CE.1a.6).
- Callers outside date-fields that put "(optional)" on non-date labels (Facility, Note, etc.) were not changed.
- Date range Start | End and Date | Time still stack on a phone (`grid-cols-1 sm:grid-cols-2`); they are two values, not parts of one control cell.

## 3. Choices and assumptions

- Year and Age are two native selects with the same year values. Year options show the year; Age options show `~50` (person) or `aged ~30` (client-at-event). Opening either still picks from the linked year↔age list. Closed labels match the FD examples; open lists show the part's label, not the combined dial string `2015 · aged ~30`.
- `clientFacing` on `DateOfBirthField` is kept and used for the age help line (DT-5), not removed.
- Flexible range end keeps "Leave blank if it's ongoing." as its hint when there is no age help and no range error.
- Locked fields still use `disabled` opacity, not `bg-muted`.

## 4. Anything unsure

- At 375 px, date-only Year / Month / Day is three across at about 109 px each (meets the 100 px floor). If Ben wants them taller or stacked, that can wait for FD.
- Person-mode Age options omit the old " now" suffix (`~52` not `~52 now`) so the closed value matches the FD examples.

## 5. Checks

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: 140 passed
- `npx eslint .`: 23 errors and 69 warnings
- Phone check: the signed-in app could not be opened here (no database or Supabase keys). A temporary static page at 375 px mirrored the shared date layouts (family DOB 2 × 2, history When, relationship Started/Ended stacked, who raised you, suicide attempt, Add client DOB, Medicare expiry). Measured widths: 2 × 2 cells 168 px; three-across cells 109 px; Month | Year 168 px. No ⇄, no grey fill, labels above, arrows visible, help line under the flexible grid. Screenshot: `/opt/cursor/artifacts/ce1a7-date-fields-375.png`. The temporary page was not committed.

## 6. Noticed outside the round

- Non-date fields still need the full FD shape in later rounds.
- Age on arrival in Australia is still typed.
- Three-across Year / Month / Day on a phone is tight but above 100 px.
