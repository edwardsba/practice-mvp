# Round BT.1.3 — finish the one look for every field

Branch `test/bt1-buttons` from `1584867e6c6adc4b3633121eec4cdb2d00449464`. `main` is still `51027697ac7a883142cf7ab5dd587ee9f20d5038`. Pushed only. No pull request. Not merged. No migration. No database writes.

## 1. What changed

### Field look
- `lib/ui/field-look.ts` — the base no longer sets fill, border colour, text colour, padding, height or appearance. Ordinary fill, locked fill, ordinary border and error border each come from one place. A locked box uses the grey fill and does not also set the transparent fill. An error border replaces `border-input`.
- Combinations checked: box, dropdown, long box, date, locked, error, empty dropdown, inline and expanded long text, answer row, tick row, file.
- `components/shared/fields/dropdown.tsx` — empty words are grey from the look, using `:has(option[value='']:checked)`. The `empty` setting is gone from `Dropdown` and from `SelectField`, Time, Year, Month, Day and the flexible date.
- Answer rows, tick rows and the file box use one composer, so an error border does not sit beside the ordinary border.
- Expanded long text no longer sets `min-h-24` and `min-h-0` together.

### Demographics
- `components/client-background/demographics-section.tsx` — the group no longer repeats the card title "Demographics". Edit and Cancel stay in the group's corner, at the right. "Living situation" keeps its heading.

### Buttons
Every main button now sits in a `ButtonRow`, even alone. Words, disabled state and saving words are unchanged.

Named in the prompt:
- `components/assessments/form/list-entry-input.tsx`, Done
- `components/session-notes/session-notes-editor.tsx`, Done
- `components/clients/contact-details-form.tsx`, Save
- `app/clients/[client_id]/assessments/start/start-assessment-list.tsx`
- `components/client-background/interview-page.tsx`, Complete
- `app/login/page.tsx`, Sign in

Also found and wrapped: page-header actions, Start background interview, professions and claim-type add buttons.

`RemoveEntry` is full width of its place, with Remove at the right. On a one-line list the place is the slot beside the box, so the text box keeps the room.

### Guards
- `lookConflicts` moved to `lib/ui/guard-tools.ts`. Padding on the x axis and the y axis are separate families, so a line's `py` and a box's `px` can sit together. Button base and kinds still set different things.
- Parsed files are cached, and the button guard reuses those parses. The button guard now finishes in about 5 seconds. It was rereading and reparsing the repo for each word lookup.
- Fields guard owners are named one by one. It catches a raw input in a new file under `components/shared/fields/`, an owner adding `h-9`, a field-look import outside an owner, `Dropdown` on a page, a width or height on the element round a field, and a CSS rule that sets a field or button look.
- Button guard catches a button whose words start with Edit, a blue Edit in a card, a main button outside a `ButtonRow`, and a group that repeats its card title.

## 2. Completeness check

Searched for `empty=` on `Dropdown`, `kind="main"` outside a `ButtonRow`, `LockedField`, and CSS selectors for `input`, `select`, `textarea` and `button`. No dropdown caller still passes `empty`. No main `Button` remains outside a `ButtonRow`.

Left for Ben, because a real layout already uses them:
- Assessment filter `max-w-xs` round `SelectField`
- Client search `max-w-sm` round `SearchField`
- Confirm dialog `max-w-md`; the field fills the dialog
- Interview and relationship panels use `min-h-0` so the panel can scroll
- Report appointment ticks sit in a `min-h-11` row

CSS rules named one by one:
- `app/globals.css` button cursor: pointer only
- `app/globals.css` WebKit date value: min width and left align
- `components/report/report-print.css` report textarea: the document field, with no box

## 3. Locked fields

Every form that draws `LockedField` uses the shared locked look, so the fill is grey:
- Appointment type fee total
- Practice membership, when the practice is locked
- Funding approval, appointments attended
- Send email, To
- Assessment details, Client

## 4. Choices

- A dropdown whose chosen value is "" shows grey, including "Not asked" on the trees.
- Page-header main buttons were outside a `ButtonRow`. They are now inside one, so the phone layout matches every other main button.
- The one-line list keeps Remove beside the box. The Remove wrapper fills that slot.

## 5. Checks

- `npx tsc --noEmit`: pass
- `npm run test:guards`: pass
- `npm run build`: pass
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts`: 181 ran, 0 failed
- `npx eslint .`: 23 errors, 57 warnings
- Button guard: about 5 seconds

Temporary page `app/q/fdtest`, invented details only, then deleted. Chromium and WebKit, 320, 375 and 1200 px.

| State | Fill | Border | Text | Height |
| --- | --- | --- | --- | --- |
| Text | transparent | ordinary grey | near black | 44 |
| Text error | transparent | red | near black | 44 |
| Text disabled | transparent, faded | ordinary grey | near black | 44 |
| Locked | light grey | ordinary grey | near black, not faded | 44 |
| Dropdown empty, including Select claim type | transparent | ordinary grey | muted grey | 44 |
| Dropdown filled | transparent | ordinary grey | near black | 44 |
| Dropdown error | transparent | red | muted grey | 44 |
| Date and time | transparent | ordinary grey | time empty words grey | 44 |
| Long text | transparent | ordinary grey | near black | 96 |

On the Demographics card the title appears once. Edit sits at the right while reading. Cancel sits at the right while editing. Living situation keeps its heading. Sign in, Save, Done and Complete are full width on a phone. List Remove stays beside the box, at the right.

The interview page on the temporary page was drawn outside the app shell and scrolled sideways. The field gallery itself did not, once that page was out of the way. The real interview page was not opened, because this check used invented details only.

## 6. Planted faults

Each new fault was planted in a real file, caught, and put back. The earlier plants from BT.1, BT.1.1 and BT.1.2 were planted again and caught. After the last restore both guards passed.

| Plant | Result |
| --- | --- |
| raw input in a new file in `components/shared/fields/` | caught |
| `Dropdown` adding `h-9` | caught |
| field-look import on the login page | caught |
| `Dropdown` on the login page | caught |
| `max-w-40` round a `TextField` | caught |
| `select`, `input`, `textarea` and `button` height in CSS | caught |
| `Edit details` button | caught |
| blue Edit in a `SectionCard` | caught |
| main button outside a `ButtonRow` | caught |
| group title the same as the card | caught |

## 7. Comparison with `main`

Field names, values, required marks and change handlers are unchanged. Dropdowns still save the same values. Buttons still do the same thing. What changed is the look, the empty-word colour, the Demographics heading, and the button row.

## 8. Noticed outside the round

- The assessments "+ Add assessment" header control is still a hand-made main-looking button, already named in the button guard. It was not changed.
- Two fields side by side on the practitioner and membership forms were already there.

## Privacy

None. No new field, log, or client data. The temporary page used invented wording and was deleted.
