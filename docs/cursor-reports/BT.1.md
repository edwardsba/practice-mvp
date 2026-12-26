# Round BT.1 — one button, one row of buttons

Branch `test/bt1-buttons` from `main` at `51027697ac7a883142cf7ab5dd587ee9f20d5038`. `main` had not moved. Pushed only. No pull request. Not merged. No migration. No database writes.

## 1. What changed

### Shared parts
- `lib/ui/button-look.ts` — the only place a button look is written: 44 px height, padding, corners, text, and the four kinds. Named looks for the card corner, back button, overlay close, and the part 4 exceptions.
- `lib/ui/button-words.ts` — shared button words (BT-10).
- `components/shared/buttons/button.tsx` — `Button`. `kind` is required. Can be a link (`href`), submit, or ordinary button. `pending` shows its own words. No `className`, `style`, `size`, `variant`, width or height.
- `components/shared/buttons/button-row.tsx` — `ButtonRow`. Built from the old `FormActions` layout. Phone: stacked, main on top, remove at the bottom. From 640 px: remove far left, main far right. Main is first in the document so Enter presses it.
- `components/shared/buttons/add-button.tsx` — dashed full-width `AddButton`.
- `components/shared/buttons/icon-button.tsx` — icon-only button with a required accessible name and a 44 px tap area.
- `components/ui/button.tsx` — private primitive. No variants or sizes.
- `components/assessments/form/form-actions.tsx` — removed. Assessment forms use `ButtonRow`.

### Shared chrome
- `PageHeader` draws its one action at 44 px, full width on a phone, natural width from 640 px.
- Card corner, `DocumentMenu`, `BackButton`, `ConfirmDialog`, dialog/sheet close, `EntityDeleteSection` / `DeleteConfirmationButton` take their looks from `button-look.ts`. `ConfirmDialog` changes layout at 640 px.
- `SidePanel` section-form phone footer still shows only Save, because Back is at the top. Desktop footer and `SidePanelFooter` are a `ButtonRow`. Close is an `IconButton`.
- `SaveRow`, `ListField`, send panel, document preview, relationship footers, and dialog footers use `ButtonRow`.

### Moved
Every page and form that used `components/ui/button` or a hand-made action button now uses `Button`, `AddButton`, `IconButton`, or `ButtonRow`, except the named list in part 4.

Hand-made rows that became `ButtonRow` include both `side-panel.tsx` footers, `relationship-edit-footer.tsx`, the move footer in `relationship-panel-shared.tsx`, `SaveRow`, `document-preview-modal.tsx`, `send-email-panel.tsx`, and the dialogs in emergency contacts, medical contacts, prescriber, medical supervision, SAGE-SR import, communications, interview complete, and discard changes.

Blue words that added something became the add kind or `AddButton`: appointment “+ Add client”, funding “+ Add claim / professional / person”, medical contacts, emergency contacts, treating professionals, record-panel “+ Add …”, list fields, crisis and treatment plan rows, fee rows, reporting requirements, availability blocks.

Remove beside a list entry is the delete kind at its natural width.

### Step 0
`lib/ui/card-wording-guard.selftest.ts` now fails if the `div` around a `CardGroup` action loses `shrink-0`. Broken examples are in the selftest.

### Guard and tests
- `lib/ui/button-guard.selftest.ts`, added to `npm run test:guards`.
- `components/shared/buttons/buttons.dom.selftest.tsx`.

### Guide
`docs/design-guide.md`: BT-1 to BT-8 rewritten, BT-10 and BT-11 added, PG-1, PG-8, PN-2, PN-5, AT-13, GU-9, the 32 px known gap removed, change log row.

## 2. Completeness check

Searched for `components/ui/button`, `<button`, `FormActions`, `DialogFooter`, `Save changes`, `Save Draft`, `Add ` on buttons, and unused `Link` imports after `asChild` links became `href`.

Left as they are, and listed below for Ben:
- Answer rows, tree ⊕, calendar controls and appointments, tappable rows, progress chips, app menu, dropdown items, filters, letter toolbar, email chips.
- Blue words that go somewhere or open something to edit: list-entry Edit, on-file Change, context-strip Change, “Attach to a claim ›”, “Open client”, stressors “View results”.
- Interview chooser rows (“Partner”, “New child”) look like tappable rows. Left for Ben.
- The list-entry hint that focuses an empty field is still a text button. Left for Ben.
- Radio dots inside answer rows are 16 px; the row itself is at least 44 px.

## 3. Choices and assumptions
- `ButtonRow` puts main first in the document, so a screen reader and Enter meet Save first. The phone stack matches that order. From 640 px, CSS order puts remove on the left.
- Header actions stay the main kind, including “+ Add …”, rather than the dashed add kind. That matches BT-1 as written in this round.
- “Create organisation” stays a card-corner control. Wording is sentence case.
- “Save as PDF”, “Save and download”, and “Save and send” stay, and are named in `button-words.ts`, because they say what will happen.
- “+ Add template” on the email templates list stays “template”, the word on that page.
- Claims funding “Add” became “+ Add” and the add kind, because it adds a claim, approval, or referral.
- Menu triggers that must pass `asChild` props are plain buttons whose class comes from `buttonLook()`, with a named guard exception.
- Part 4 looks that used Tailwind palette classes still read those colours from `status-colours.ts`. Height and shape for those exceptions are named in `button-look.ts`.

## 4. Anything unsure
- Please check interview chooser rows and the list-entry add hint. The rules did not clearly say whether those are buttons.
- Please check “+ Add template” against “email template”.
- Please check claims funding “+ Add”, which opens a menu rather than adding one named thing.
- `break-all` on the shared button wraps a 45-letter word at 320 px. Ordinary words can also break mid-word when the line is tight.

## 5. Checks run
- `npx tsc --noEmit`: pass
- `npm run test:guards`: pass
- `npm run build`: pass
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts`: pass
- `npx eslint .`: 23 errors, 57 warnings
- Look source: changed the shared height and the add border in `button-look.ts`, confirmed `buttonLook()` changed, and put both back.
- Card wording guard: removing `shrink-0` from the group action fails.

### Planted faults
Each was planted in a real file, caught by `button-guard.selftest.ts`, and the file was put back.

| Plant | Result |
| --- | --- |
| `<button className="…">` in a page | caught |
| the same in `components/session-notes/` | caught |
| the same in `components/client-background/` | caught |
| the same in `app/q/` | caught |
| `Link` with `bg-primary` | caught |
| `import { Button as B }` | caught |
| `import * as` | caught |
| `await import(…)` | caught |
| classes from a function | caught |
| an inline `style` | caught |
| `createElement("button")` | caught |
| `<div role="button">` | caught |
| `className` on `Button` | caught |
| a `div` with `w-1/2` around a `Button` | caught |
| two buttons in a `div` | caught |
| two buttons returned by one component | caught |
| two main buttons in one row | caught |
| blue “+ Add person” words | caught |
| “Save changes” | caught |
| “New client” | caught |
| `IconButton` with no name | caught |
| an exception that matches nothing | caught |

### Measurements
Temporary page `app/q/fdtest`, invented wording, deleted afterwards and not committed. Shared buttons and the real appointment, organisation, professional, claim, funding approval, crisis plan, treatment plan, and membership forms.

| Width | Shared button height | Page scroll | Row gap | Notes |
| --- | --- | --- | --- | --- |
| 320 | 44 px or more | no | 8 px or more | Card corner visible height 28 px, tap area 44 px |
| 375 | 44 px or more | no | 8 px or more | same |
| 700 | 44 px or more | no | 8 px or more | same |
| 1200 | 44 px or more | no | 8 px or more | same |

No shared button passed the page edge. Nothing in a `ButtonRow` overlapped. Answer-row radio dots stay 16 px inside a 44 px row; they are not buttons in this sense.

## 6. Noticed outside the round
- `Add ›` on the referral funding quick view is still blue words.
- Funding approval still opens a Sheet for a new professional, which is already a known panels gap.
- Several forms still call `window.location.href` to move to another page. ESLint already warns about that.

## Words changed
- Save changes, Save client, Save membership, Save person, Save section → Save
- Save Draft → Save draft
- Review and Finalise → Review and finalise
- Header and list adds → “+ Add” and the thing’s name, including appointment, client, report, organisation, professional, claim, funding approval, funding approval type, appointment type, report type, session note, practice
- Calendar “New appointment” → “+ Add appointment”
- Record panel “+ Add new …” → “+ Add …”
- “Add contact”, “Add suicide attempt”, “Add fee row”, “Add reporting requirement”, “Add Linked Organisation”, “Add profession”, “Add claim type”, “Add job”, “Add someone”, “Add availability block” → “+ Add …”
- “Remove contact”, “Remove job”, “Remove arrangement” → Remove, with an accessible name
- Create Organisation → Create organisation

## For Ben
- Interview chooser rows and the list-entry add hint were left as they are.
- “+ Add template” and claims “+ Add” need a name check.
- Menu triggers use `buttonLook()` directly so the menu can pass its props on.
