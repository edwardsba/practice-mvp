# Round BT.1.2 — one look for every field, one Remove for every entry, one Edit

Branch `test/bt1-buttons` from `5fb855a2a81abe1b467b6320b747b87291b07490`. `main` is still `51027697ac7a883142cf7ab5dd587ee9f20d5038`. Pushed only. No pull request. Not merged. No migration. No database writes.

## 1. What changed

### Field look
- `lib/ui/field-look.ts` — the one field look. The box, the dropdown, the long box, the answer row, the tick, the locked fill, the file box, session-notes long text, and the document field (FD-14) live here. Text is 16 px below 1024 px and 14 px from there up. The base and a variation do not set the same thing.
- `components/shared/fields/dropdown.tsx` — the one dropdown: native select, `appearance-none`, one arrow.
- `components/shared/fields/select-class.ts` — deleted.
- `components/ui/input.tsx`, `textarea.tsx`, `checkbox.tsx`, `radio-group.tsx` — looks come from `field-look.ts`. A caller cannot override the input look with `className`.
- `SelectField`, `TimeField`, `YearMonthDaySelects`, the flexible date and age lists, and `TreeInlineSelect` all draw `Dropdown`.
- `DateField` no longer writes its own height. The date box still uses the date look it already had.
- Text, number, search, long text, locked, file, choice rows, tick rows and `DocumentTextField` read their looks from `field-look.ts`.
- `components/ui/confirm-dialog.tsx` — the type-to-confirm box is `TextField`, so the dialog no longer imports `ui/input`. The label, the typed value, and `autoComplete="off"` stay.

Hand-written looks and what replaced them:

| Was | Now |
| --- | --- |
| `selectClassName` | `Dropdown` and `fieldSelectLook` |
| `mobileControlClassName` | `fieldBoxLook` / `fieldLongBoxLook` inside the shared controls |
| `lockedControlClassName` | `fieldBoxLook({ locked: true })` |
| `tickBoxClassName` | `fieldTickBoxLook` |
| `timeSelectClassName` | `Dropdown` |
| `dateSelectClassName` | `Dropdown` |
| hand-written selects in `flexible-date-field.tsx` | `Dropdown` |
| `h-9` tree select in `tree-levels.tsx` | `Dropdown` |
| hand-written file box | `fieldFileLook` |
| copied answer-row classes | `fieldAnswerRowLook` and `fieldTickRowLook` |
| `ui/input.tsx` `h-9` and `md:text-sm` | `fieldBoxLook` |
| `ui/textarea.tsx` look | `fieldLongBoxLook` |

### Remove
- `components/shared/buttons/remove-entry.tsx` — `RemoveEntry`. Red Remove at its natural width, at the right. Accessible name is `Remove` plus what the entry is called.

| Entry | What Remove does | Where it sits now |
| --- | --- | --- |
| Short answer list | drops that row | beside the box |
| Linked organisation | drops that link | under the fields, at the right |
| Suicide attempt | drops that row | under the fields, at the right |
| Crisis plan contact | drops that contact | under the fields, at the right |
| Job | drops that job | under the fields, at the right |
| Other person in the home | drops that person | under the fields, at the right |
| Availability block | drops that block | under the block, at the right |
| Fee row | drops that row; still disabled when only one row remains | under the row, at the right |
| Reporting requirement | drops that row | under the row, at the right |
| Assessment person or history card | same confirm, then drops the card | under the card, at the right |
| Open assessment list editor | drops the open entry | under the fields, at the right |
| History entry | same confirm, then removes the entry | under the editor, at the right |
| Caregiver arrangement | same confirm, then removes it | under the form, at the right |

`ButtonRow` and the side-panel footer Remove are unchanged. The side-panel × and the focus when a panel opens are unchanged. Emergency contacts on the client page still use the record Delete, not an entry Remove.

### Guards and tests
- `lib/ui/fields-guard.selftest.ts` — fails by default, reads each element, no folder skip. Exceptions name one label, with a reason.
- `lib/ui/button-guard.selftest.ts` — a list of buttons in a plain element counts as two or more. An `IconButton` named Remove or Delete fails. A Remove drawn any other way beside an entry fails.
- `buttons.dom.selftest.tsx` — the Enter test says the form submits itself, and that Enter was not proved.

## 2. Completeness check

Searched for `<select`, `selectClassName`, `timeSelectClassName`, `dateSelectClassName`, `appearance-none`, `ui/input`, `IconButton` names starting with Remove, and `kind="delete"` with the word Remove. Every dropdown now goes through `Dropdown`. Every entry Remove listed above uses `RemoveEntry`. Left alone, because they are not entry Removes: side-panel footer Remove, relationship footer Remove, record Delete, and the × that closes a panel or dialog.

## 3. Comparison with `main`

Compared name, value, required, disabled, and what the control does.

- Time, date of birth, month and year, and flexible date keep the same ids, values, disabled rules, and change handlers. The look and the arrow changed.
- List Remove still drops that row. Fee row Remove is still disabled when only one row remains. Assessment and history Removes still ask first.
- No difference in what a field saves or what Remove does. Placement of Remove moved to the right, as this round asked. History Remove moved from the footer to under the entry.

## 4. Planted faults

Each fault was planted in a real file, the fields guard was run, and the file was put back. After the last restore the guard passed.

| Plant | Result |
| --- | --- |
| raw input, select and textarea in `app/login/page.tsx` | caught |
| the same in `components/client-background/` | caught |
| the same in `components/shared/date-fields/` | caught |
| the same in `app/q/` | caught |
| renamed, namespace and dynamic import of `ui/input` | caught |
| `createElement("select")` | caught |
| inline `style` on the dropdown select | caught |
| `className` on `TextField` | caught |
| `div` with `w-1/2` around a field | caught |
| `[&_select]:h-8` on a wrapper | caught |
| field look string in `lib/ui/status-colours.ts` | caught |
| `appearance-none` taken off the dropdown look | caught |
| height changed in `ui/input.tsx` | caught |

## 5. One place to change

Changed the one-line height from 44 px to 48 px, the border colour to the foreground colour, and the corner from `rounded-lg` to `rounded-sm`, all in `field-look.ts`. Then put them back.

| Kind | Height | Border | Corner |
| --- | --- | --- | --- |
| Text | 44 → 48 | changed | changed |
| Number | 44 → 48 | changed | changed |
| Search | 44 → 48 | changed | changed |
| Long text | stayed 96, its own minimum | changed | changed |
| Dropdown | 44 → 48 | changed | changed |
| Client picker | 44 → 48 | changed | changed |
| Professional picker | 44 → 48 | changed | changed |
| Date | 44 → 48 | changed | changed |
| Time | 44 → 48 | changed | changed |
| Date and time | 44 → 48 | changed | changed |
| Year, month and day | 44 → 48 | changed | changed |
| File | 44 → 48 | changed | changed |
| Locked | 44 → 48 | changed, once the locked look used the shared border colour | changed |
| Choice rows | row grows with its words | unselected border changed | changed |
| Tick rows | 44 → 48 | unselected border changed | changed |

## 6. Screenshots and measurements

Temporary page `app/q/fdtest`, invented details only, then deleted. Drawn in Chromium and in WebKit at 320, 375, 700 and 1200 px. I looked at the screenshots.

| Width | Engine | One-line height | Dropdowns | Sideways scroll | Remove |
| --- | --- | --- | --- | --- | --- |
| 320 | Chromium and WebKit | every one-line field 44 px | `appearance: none`, one arrow, words clear of the arrow | none | list Remove beside the box; longer entries have Remove under them, at the right |
| 375 | both | 44 px | same | none | same |
| 700 | both | 44 px | same | none | same |
| 1200 | both | 44 px | same | none | same |

At 320 px, Year, Month and Day stayed side by side. The month lists show `Jan`…`Dec`, and `Month`, `Jun` and `Day` were not cut off. `Not asked` on the tree dropdown fitted. Date and Time were the same height.

The overlap count found only the radio circle and tick inside their own answer rows. No Remove box covered a field box.

WebKit drew the date box without Chromium's calendar icon. An empty fee end date showed `12/26/2026` in WebKit and `mm/dd/yyyy` in Chromium. That is the browser's date box, not a stored value.

## Part 2. One Edit

### What changed
- `CardGroup` now takes `corner` and draws `CardCorner`, the same way `SectionCard` does. `action` is gone.
- Demographics, living situation, ethnicity, each practice membership, and a history entry use that corner Edit. While demographics or living situation is being edited, the corner shows Cancel as `CardCornerButton`. What Edit and Cancel do is unchanged.
- The results header keeps Edit beside the title, and that Edit is now `CardEditLink`.
- On a session note, the blue Edit on the Mental status examination card and on the LRAMP card moved to the card corner. View MSE and View stay blue where they were. Each of those cards holds only that assessment.
- `SessionDateTimeEditor` is not used on any page. Its Edit is now the corner Edit, so the guard has no ordinary Edit button left.
- The side panel footer Edit stays the main 44 px button.

### Every Edit
| Where | Look |
| --- | --- |
| Card corners across the app (`CardEditLink`, `CardEditButton`, including "Edit / Create new version") | small corner Edit, 28 px, 44 px tap area |
| Practice membership, beside the practice name | small corner Edit |
| Demographics, above the saved details | small corner Edit; Cancel while editing |
| Living situation, above the saved details | small corner Edit; Cancel while editing |
| Ethnicity and religion | small corner Edit |
| History entry, beside the entry name | small corner Edit |
| Result title, shared results and the other results header | small corner Edit |
| Mental status examination card | small corner Edit |
| LRAMP card | small corner Edit |
| Session date and time editor, unused | small corner Edit |
| Side panel info footer | main button, 44 px |
| Blue Edit on an assessment list entry | blue words, unchanged (BT-5) |
| Blue Change on a form | blue words, unchanged (BT-5) |

### Guard
`button-guard.selftest.ts` fails on an ordinary `Button` whose words are Edit, except the main Edit in `SidePanelInfoFooter`. It fails when a corner holds anything other than a corner control, a status badge, the document menu, or the client menu, including through a condition or a form. It fails when a corner control is drawn outside a `corner`.

| Plant | Result |
| --- | --- |
| `<Button kind="secondary">Edit</Button>` in `app/practitioner/page.tsx` | caught |
| the same through a constant | caught |
| the same returned by a component | caught |
| that button as a `CardGroup` corner | caught |
| `<CardEditLink>` in a card's body | caught |

Each plant was put back.

### Look
Temporary page `app/q/fdtest`, deleted afterwards. A card with its own Edit held two groups, each with an Edit, and a group whose heading was 60 characters. Also a result header with Edit, and the two background sections. Looked at 320, 375 and 1200 px.

Every corner Edit was 28 px high, with a 44 px tap area. Inside the card, the card Edit and the group Edits lined up on the card's right edge. The result Edit and the two section Edits lined up on the page column's right edge, which sits further right because those are not inside the card padding. No two tap areas overlapped. The long heading wrapped beside its Edit. The panel footer Edit stayed 44 px, full width on the phone and natural width at 1200 px.

## 7. Checks

- `npx tsc --noEmit`: pass
- `npm run test:guards`: pass
- `npm run build`: pass
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts`: 181 ran, 0 failed
- `npx eslint .`: 23 errors, 57 warnings
- Phone width: looked at 320 and 375 px screenshots of the temporary page, in Chromium and WebKit
- Part 2 checks, run again after the Edit change: `tsc`, `test:guards`, `build`, 181 selftests, and eslint at 23 errors and 57 warnings, all passed

## 8. Choices

- Date selects no longer take a `selectClassName` from the date tool. Each dropdown sits in the date tool's own `min-w-0 flex-1` wrapper, so Year, Month and Day stay where DT-7 put them.
- The tree dropdown is no longer a fixed 140 px. It shrinks beside the heading, and at 320 px `Not asked` still fitted.
- History Remove is an entry Remove, so it now sits under the entry. The footer keeps Cancel.
- Month labels stay `Jan`…`Dec`, as DT-8 already stores them. The 320 px check used those words, plus `Month` and `Not asked`.

## 9. For Ben

- Two fields side by side on the practitioner and membership forms were already there. This round did not change that layout.
- Jobs were drawn only as part of the Remove change in the code. The specimen page drew the other listed forms.
- WebKit's empty date box can show today's date. Worth a look on the phone if an end date should look empty.

## Privacy

None. No new field, log, or client data. The temporary page used invented wording and was deleted.
