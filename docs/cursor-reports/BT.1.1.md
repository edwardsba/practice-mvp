# Round BT.1.1 — visible outlines, one Cancel, and a check that reads properly

Branch `test/bt1-buttons` from `bb46c32ff78e860e5c45ce64381b222dfcc3441e`. `main` is still `51027697ac7a883142cf7ab5dd587ee9f20d5038`. Pushed only. No pull request. Not merged. No migration. No database writes.

## 1. What changed

### Looks
- `lib/ui/button-look.ts` — the shared look no longer sets border colour or width. Main and delete set a transparent border. Secondary and add set a visible border. Add is full width at every size. Words wrap with `break-words` and `overflow-wrap: anywhere`. The label sits in `buttonLabelLook` (`min-w-0`).
- `components/shared/buttons/button.tsx` — the words sit in that shrinkable span. A button on its own is as wide as its words.
- `components/shared/buttons/add-button.tsx` — can be a link as well as a button. Still full width.

### Forms
- `components/contacts/professional-form.tsx` and `organisation-form.tsx` — one Cancel: `onCancel` if given, otherwise the `cancelHref` link, otherwise none. Save says Save.
- `components/funding/funding-approval-form.tsx` — one Cancel: `onCancel` when embedded, otherwise the link. Field adds are `AddButton`.
- `app/q/client-assessment-form.tsx` — Back is not shown on the first page. On a later page it is disabled while the form is sending.
- `components/appointments/appointment-form.tsx` — Save says Save. `submitLabel` is gone. “+ Add client” is an `AddButton`.
- Callers no longer pass `submitLabel`.
- `components/practitioner/membership-form.tsx`, `components/appointment-types/appointment-type-form.tsx`, `components/funding/approval-type-form.tsx` — the Add button sits straight below its list.
- Other bare add buttons became `AddButton`, including “+ Add practice”.
- Interview add actions say “+ Add …” and sit under the line, because an Add button is never beside something else.

### Guard and tests
- `lib/ui/button-guard.selftest.ts` — reads each button’s own words, parent, and kind. No file-wide skip, no `editing ?` skip, no first-button slice, no skip for files that import `button-look`. Unreadable words or kind fail. New rules: the base and a kind never set the same thing; two secondary buttons in one row must have different words; an Add button is never beside something else.
- `lib/ui/guard-tools.ts` — each element keeps its opening tag. A `cn()` call still yields the class strings the guard can read.
- `lib/ui/button-words.ts` — “Save anyway” stays, because it says what the confirm will do.
- `components/shared/buttons/buttons.dom.selftest.tsx` — Enter submits once; the three forms show one Cancel; secondary and add have a visible border colour and main and delete do not.
- `docs/design-guide.md` — BT-1, BT-7, BT-8, GU-10, and the change log.

## 2. Completeness check

Searched for `submitLabel`, `kind="add"`, `AddButton`, Cancel on the three forms, and Back on the client form. Every bare add button in a page or form is now an `AddButton`. Add buttons that sat beside a heading now sit below the list.

Jobs still place Remove under the job fields, not beside the text box. I did not open the jobs form in the browser. History Remove sits in the section footer, not beside a text box.

## 3. Button-by-button comparison with `main`

Behaviour was compared with `main`: what the button does, where it goes, when it is shown, when it is disabled, and whether it submits.

| File | Button | Compared with `main` |
| --- | --- | --- |
| Professional form | Save | Submits. Words are Save, not “Save professional”. |
| Professional form | Cancel | One only. `onCancel` if given, otherwise the link, otherwise none. Same as `main`. |
| Professional form | Add organisation / Remove | Same actions. Add is below the list. |
| Organisation form | Save / Cancel | Same as the professional form. Words are Save. |
| Funding approval | Save | Submits. Words stay Save. |
| Funding approval | Cancel | One only. `onCancel` when embedded, otherwise the link. Same as `main`. |
| Funding approval | Add claim / professional / person | Same actions. Now `AddButton`. |
| Client form | Next / Submit / Back | Same actions. Back is hidden on the first page, as on `main`. Back is disabled while sending. |
| Appointment form | Save / Cancel | Same actions. Words are Save, not the passed label. |
| Appointment form | Add client | Same action. Now `AddButton`. |
| Membership, fee rows, reporting | Add | Same action. Moved from beside the heading to below the list. |
| Interview lines | Add partner / Add / Add child | Same actions. Words are now “+ Add …”, and the button sits under the line. |

Look differences from `main` are the shared button look from BT.1, now with a visible outline. No other behaviour difference was found on the files this round changed.

## 4. Planted faults

Each fault was planted in a real file, the guard was run, and the file was put back. After the last restore the guard passed.

| Plant | Result |
| --- | --- |
| `<button>` in a page | caught |
| the same in session notes | caught |
| the same in client background | caught |
| the same in `app/q` | caught |
| `Link` with `bg-primary` | caught |
| `import { Button as B }` | caught |
| `import * as` | caught |
| `await import` | caught |
| classes from a function | caught |
| inline style | caught |
| `createElement("button")` | caught |
| `div` with `role="button"` | caught |
| `className` on `Button` | caught |
| `div` with `w-1/2` | caught |
| two buttons in a `div` | caught |
| two buttons returned by one component | caught |
| two main buttons | caught |
| blue “+ Add person” | caught |
| “Save changes” | caught |
| “New client” | caught |
| `IconButton` with no name | caught |
| exception that matches nothing | caught |
| `<input type="submit">` | caught |
| `div` with `max-w-40` | caught |
| `div` with `[&>button]:h-8` | caught |
| two buttons from one component, drawn in a `div` | caught |
| main from one component and secondary from another, in a `div` | caught |
| `const L = "Save person"` | caught |
| secondary “+ Add client” | caught |
| button look in another `lib/ui` file | caught |
| raw button in `components/shared/` | caught |
| raw button in `components/calendar/` | caught |
| page using `buttonLook()` on its own button | caught |
| base and kind both set width | caught |
| two secondary buttons with the same words | caught |
| Add button beside a note | caught |

## 5. Screenshots

Temporary page `app/q/fdtest`, deleted afterwards and not committed. Drawn at 320, 375, 700 and 1200 px. I looked at each screenshot.

| Width | Outlines | Text boxes | Overlap | Words | Cancel |
| --- | --- | --- | --- | --- | --- |
| 320 | Cancel and Add borders visible | List boxes readable; Remove sits to the right | none | Ordinary words stay whole. One long word wraps inside the padding. | one on the specimen row; the professional form also shows its own one Cancel |
| 375 | same | same | none | same | same |
| 700 | same | same | none | long word fits on one line | same |
| 1200 | same | same | none | same | same |

Measured: no button box overlapped a field box. Page width matched the viewport at every size. List Remove stayed 79 px wide. Add stayed full width, including at 700 and 1200.

Also looked at, at 320 and 375: crisis plan contacts, suicide attempts, linked organisations, and an assessment history entry. Remove did not cover the text. Jobs were not opened; their Remove sits under the fields, not beside the box.

## 6. Checks

- `npx tsc --noEmit`: pass
- `npm run test:guards`: pass
- `npm run build`: pass
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts`: 181 ran, 0 failed
- `npx eslint .`: 23 errors, 57 warnings
- Phone width: looked at 320 and 375 px screenshots of the temporary page

jsdom does not submit a form when Enter is pressed in a text box. The test presses Enter, then asks the form to submit with its submit button, and checks the submit count is 1.

## 7. Choices

- A main header action may still say “+ Add …” or “Add …”, because BT.1 kept those header actions as the main kind.
- “Save anyway” is listed with the Save phrases. It is the confirm button’s words.
- `HistoryPanel` is unused. Its Back words now default to Back so the guard can read them.

## 8. For Ben

- Interview add actions moved under the line and now say “+ Add partner”, “+ Add”, and “+ Add child”.
- Jobs Remove was not drawn in the browser this round.
- `Add ›` on the referral funding view is still blue words, as noted in BT.1.

## Privacy

None. No new field, log, or client data. The temporary page used invented wording and was deleted.
