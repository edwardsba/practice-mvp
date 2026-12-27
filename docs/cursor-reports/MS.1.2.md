# Round MS.1.2 — messages in card corners and page headers, and the whole guard

Branch `test/ms1-messages` from `11c4f2ad81029387e0155f2e3f23fcacfe9250d7`. `main` is still `80920e28ec2f124c7ec28c9c47774d7d0fae75a5`. Pushed only. No pull request. Not merged. No migration. No shared-database writes.

## 1. What changed

### Shared parts
- `components/shared/messages/message-place.tsx` — a card, a group and a page header provide a place for a message. A card corner is marked so only a corner control uses the card place.
- `components/shared/messages/action-with-message.tsx` — if that place is there, the control is drawn alone and the message is drawn in the place. Otherwise the message sits under the control, with no width or alignment of its own. With no control, the error is drawn on its own.
- `components/shared/section-card/section-card.tsx` and `card-group.tsx` — the message is the first line of the body.
- `components/shared/page-header/page-header.tsx` — the message is a full-width line under the header.
- `components/shared/side-panel.tsx` — `footerWithError` is gone. The panel provides its error. A footer `ButtonRow` reads it. A footer with no `ButtonRow` still shows the error.
- `components/shared/buttons/button-row.tsx` — reads the panel error when the row is in the footer.
- `components/shared/side-panel-error.tsx` — the panel error context.
- `lib/ui/message-look.ts` — every message look breaks a long word with `[overflow-wrap:anywhere]`.

### Preview
- `app/clients/[client_id]/reports/new/report-form.tsx` — a preview that did not load shows the error on its own, with no “Preview” label.
- `components/documents/pdf-viewer.tsx` — the same, where the preview would be.

### Wording that was still written by hand
A few Background and funding lines, the signature upload failure, and the session-note export status now come from `message-words.ts`, with the same sentences. Sign-in and Start assessment use the shared pending words.

### Guard
- `lib/ui/message-guard.selftest.ts` — MS.1 rules are back, and MS.1.1 rules stay. Names are followed, including a constant string and `setError("Oops.")`. `status=` is checked like `error=`. Plants stay in memory. The required plant list is in the guard, each with its reason. `lib/delete/` is an owner for “Cannot delete:” only.

### Tests
- `components/shared/messages/messages.dom.selftest.tsx` — DocumentMenu send puts the message in the card body; a PageHeader action puts it under the header; a SidePanel whose footer is RelationshipEditFooter shows its error.

### Docs
- `docs/design-guide.md` — MS-2, MS-5, PG-1, PG-4, PG-7, PN-2, GU-9, GU-10, change log.

## 2. Completeness check

Searched for `ActionWithMessage`, `footerWithError`, `Preview` beside a load error, `writeFileSync` in guards, and hand-written `setError("…")` / `setStatusMessage("…")`.

`footerWithError` is gone. No preview-load error sits beside the word Preview. No guard writes a file.

Left as they are:
- Question and list error outlines still use `border-destructive` in `question-panel.tsx` and `list-entry-input.tsx`, because the section-card guard names those exact classes. The message guard still checks every other rule in those files.
- Field errors such as “Enter a whole number.” stay on the field. They are not action messages.

## 3. Choices and assumptions
- A message from a control in the card body still sits under that control. Only a corner or a page header uses the shared place.
- The side panel finds a footer row by looking for `data-button-row` after the footer is drawn, so a footer component such as `RelationshipEditFooter` still shows the error.
- Existing sentences that the restored guard now reads were moved into `message-words.ts` unchanged.

## 4. Anything unsure
- Please check the gap under a page-header message. The header still keeps 24 px under the whole header block, including the message.
- Signed-in pages were not opened. The look check used a temporary page, deleted afterwards.
- `lib/reports/tom-example-db.selftest.ts` needs the shared database. It was skipped. This round must not touch that database.

## 5. Checks run
- `tsc --noEmit`: pass
- `npm run test:guards`: pass
- `npm run build`: pass
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts`: pass (183). That one was skipped because it reads the shared database.
- `npm run lint`: 22 errors, 57 warnings
- Message guard: 2.0 s. 40 plants, in memory, each caught.

### Look
Temporary page `app/q/ms12-preview`, deleted afterwards and not committed. Each screen with and without `Email sent to previewmessageaddresslongx@exampleclinic.com.au.` (47 characters): a card with Edit and ☰; the Summary card; the Communications header; the Assessments header; Resend questionnaire; Test automations; the signature upload; a preview that did not load.

| Width | Control size and place unchanged | Sideways scroll | Long address wraps |
| --- | --- | --- | --- |
| 320 | yes | no | yes |
| 375 | yes | no | yes |
| 700 | yes | no | yes |
| 1200 | yes | no | yes |

Corner controls stayed in the corner. Header buttons stayed full width on a phone and on the right from 640 px. The message sat in the card body or under the header.

## 6. Noticed outside the round
- Some field messages are still written on the form, such as “Enter the year, month and day.”
- The PDF viewer no longer offers “Download the PDF instead” when the preview does not load, because the error now stands on its own.
