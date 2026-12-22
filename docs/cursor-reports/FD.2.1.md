# Round FD.2.1 — Put back what FD.2 changed

Branch: `test/fd2-central-fields` from tip `7c39ea6`. No migration. No database writes. Not merged to `main`.

`main` (`a6afeff`) is the reference. FD.2’s allowance for border and spacing differences is withdrawn. The only remaining differences allowed from `main` are one shared height, text size and corner radius for text boxes and dropdowns.

## 1. What changed

- `components/shared/fields/tick-field.tsx`: `look="plain"` (words beside the tick) and `look="row"` (bordered row). Plain ticks hide the Field label so the words appear once. Optional `heading` for a separate title (No-show fee type).
- `components/shared/fields/single-choice-field.tsx` and `radio-option-list.tsx`: `look="plain"` and `look="row"`; `layout="inline"` for side-by-side radios. Empty-string options (report “None”) stay selected.
- `components/shared/fields/field.tsx`: `showRequiredMark` is separate from `required`. Stars appear only when asked.
- `components/shared/fields/text-field.tsx` / `number-field.tsx` / `long-text-field.tsx` / `select-field.tsx`: wrapper `className` so `flex-1` keeps boxes wide beside buttons; `maxLength`, `readOnly`, `autoFocus`; decimal keypad when `step` allows cents (`lib/ui/number-field-input-mode.ts`).
- Call sites: treatment/crisis ticks and treatment model; communication preferences; Not known; Dependant; Has action button; No-show fee type; first passed-away tick; Plan management; report assessment pickers; Move person; funding Type as side-by-side plain radios; Medicare lengths; age on arrival text box; session notes `readOnly` / expand focus / height; appointments attended `readOnly`; crisis phone/email as plain text; search boxes as `text`; assessments Type filter label beside the dropdown from `sm`.
- `lib/ui/fields-look.selftest.ts`: both tick looks, both radio looks, None mapping, decimal entry, stars only when asked.
- Guide FD-2: TickField and SingleChoiceField keep the two looks used today until Ben decides. Change log row for FD.2.1.
- `AGENTS.md`: Fields table notes the two looks.

## 2. Completeness check

Compared `main` (`a6afeff`) and this branch for every FD.2 form file: kind, label, help, placeholder, choices and order, starting value, `name`, `type`, `required`, `readOnly`, `disabled`, `maxLength`, `min`, `max`, `step`, `inputMode`, `pattern`, `autoFocus`. Also searched for `TickField`, `SingleChoiceField`, `type="tel"`, `type="email"`, `type="search"`, `disabled`, `NumberField` on age on arrival.

Searched for leftover bordered ticks on the named plain sites, ChoiceButtons on funding Type, and `showRequiredMark` on First name. Restored each named item.

Left alone (prompt): the move onto the shared set, the guard, guide section numbers, dates, interview confirm lines.

## 3. Main vs this branch — every remaining difference

Method: `git show a6afeff:<file>` against the working tree, plus attribute extraction for `type` / `name` / `required` / `readOnly` / `disabled` / `maxLength` / `min` / `max` / `step` / `inputMode` / `pattern` / `autoFocus` / `placeholder`. Differences below are the ones that remain after the restorations.

### Allowed (shared text box / dropdown chrome)

| Where | Difference | Reason |
| --- | --- | --- |
| Text boxes and dropdowns app-wide | Shared height, 16 px text on phones, shared corner radius (`mobileControlClassName` / `selectClassName`) | FD.2.1 allows one shared height, text size and corner radius for text boxes and dropdowns |

### Kind moved into the shared component (same control, attributes now on the shared field)

| File | Difference | Reason |
| --- | --- | --- |
| All migrated forms | Raw `Input` / `Textarea` / `<select>` / native radio / checkbox now go through `TextField` / `LongTextField` / `SelectField` / `TickField` / `SingleChoiceField` | FD.2 centralising; FD.2.1 keeps that |
| `appointment-type-form.tsx`, `approval-type-form.tsx` | `type="number"` lives on `NumberField`, not on the page | Same number field |
| `list-entry-input.tsx`, `relationship-panel-shared.tsx`, `claim-form.tsx`, `funding-approval-form.tsx` | `type="checkbox"` / `type="radio"` live inside `TickField` / `SingleChoiceField` | Same kind; look restored to plain or row as on `main` |
| `element-control.tsx` | Assessment ticks/radios stay `look="row"` (default) | Matches `main` assessment rows |
| `caregivers-section.tsx` Who raised you; `medical-supervision-panel.tsx` supervisors; standalone passed-away tick | Stay `look="row"` | `main` used bordered rows |
| `client-background/fields.tsx` | Re-exports shared fields; `main` held the old implementations | GU-8 move, not a form change |
| `radio-option-list.tsx` (assessments re-export) | Attributes live in the shared list | Same rows |

### Behaviour / look restored this round (now match `main`)

| File | Was on FD.2 | Now |
| --- | --- | --- |
| Treatment / crisis `FormCheckboxField` | Bordered `TickField` | `look="plain"`; hidden input still posts `on` or empty, as `main` |
| Contact communication preferences | Label above + words beside bordered tick | `look="plain"`; words once beside the tick |
| Not known, Dependant, Has action button | Bordered row, sometimes duplicate label | `look="plain"` |
| No-show fee type | Label above and row text | Heading “No-show fee type” + plain tick “Use as the default no-show fee type” |
| First passed-away tick in age row | Bordered | `look="plain"` |
| Treatment model, Plan management, report pickers, Move person | Bordered rows | `look="plain"` |
| Funding Type | Tap buttons | Plain radios, side by side |
| Move person Role | Heading missing until a relationship is chosen | “Role” heading + “Choose a relationship first.” |
| Report “None” | Empty value treated as no selection | Empty string stays selected (`__empty__` mapping) |
| Required stars | `required` drew a * | `showRequiredMark` only; First/Last name stay required with no star; Referrer still shows * when Medicare |
| SMART / custom item / profession / claim type / Claim / Referrer | `flex-1` on the input | `flex-1` on the Field wrapper |
| Assessments Type filter | Label stacked | Label beside the dropdown from `sm` |
| Fee / Tax | `inputMode="numeric"` | Decimal keypad when `step` allows cents |
| Age on arrival | `NumberField` | Text box, `inputMode="numeric"`, `pattern="[0-9]*"` |
| Session notes | `disabled` when read-only; no expand `autoFocus` | `readOnly`; expanded `autoFocus`; full-height textarea |
| Medicare card / IRN | No length limit | `maxLength` 10 and 2 |
| Crisis Phone / Email | `tel` / `email` | Plain text, as `main` |
| Appointments attended | `disabled` | `readOnly` |
| Clients search / record-panel search | `type="search"` | Default `text`, as `main` |

### Other remaining differences, with reasons

| File | Difference | Reason |
| --- | --- | --- |
| `claim-form.tsx` | `name="plan_management"` once on the group, not on each radio | Radix/`SingleChoiceField` group name; same posted name |
| `funding-approval-form.tsx` | `name="form_kind"` once on the group, not on each radio | Same posted name; hidden duplicate removed |
| `relationship-panel-shared.tsx` Move radios | `name` defaults to the field id | Same as FD.2; `main` used matching name strings on native radios |
| `element-control.tsx` | `required` now on more shared controls; tick star uses `showRequiredMark` | Assessment required flags passed through; stars still follow the form’s `showRequiredMark` |
| `new-person-draft-form.tsx` | Disabled placement options: ChoiceButtons still skip disabled ids on change | Same block as `main` |
| Number fields with no `step` | `inputMode="numeric"` | HTML default step is 1 (integers) |
| Report appointment table ticks | Still native checkboxes | Guard leftover; not an FD field kind |
| Biological parents status taps | Still custom dark taps | Does not fit plain radios or bordered rows; left as `main` |

No remaining difference is without a reason.

## 4. Choices and assumptions

- Default `look` is `row` so assessment forms stay rows without each caller passing it. Forms that were plain on `main` pass `look="plain"`.
- `required` still marks the control required; stars are `showRequiredMark` only.
- Funding Type uses `SingleChoiceField` `look="plain"` `layout="inline"` rather than native radios, so the form stays on the shared set.
- Contact page-mode preferences use `FormCheckboxField` again so unchecked boxes still post an empty value, as `main`.

## 5. Anything unsure

- Move person Role, when no relationship is chosen, is a heading plus the helper sentence rather than a disabled empty radio list. `main` showed the “Role” legend on a disabled fieldset. Claude should confirm the heading is enough.
- Shared Field labels are `text-sm font-medium`; some `main` legends used muted legend type. Not changed this round (layout/chrome outside the listed fixes).

## 6. Checks

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed
- `lib/ui/fields-look.selftest.ts`: passed
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: passed
- `npx eslint .`: 23 errors, 69 warnings
- Phone: no signed-in app (no database / secrets). Did not re-open live forms at 375 px.

## 7. Noticed outside the round

- Date tools, calendar, status menus and interview Yes/No lines were not touched.
- Report appointment-table ticks and the practitioner signature file input remain the reasoned guard leftovers.
