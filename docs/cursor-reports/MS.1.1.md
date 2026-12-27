# Round MS.1.1 — errors where you can see them

Branch `test/ms1-messages` from `787fdcd5e1f2ed9a82ca62af967c0800270544d4`. `main` is still `80920e28ec2f124c7ec28c9c47774d7d0fae75a5`. Pushed only. No pull request. Not merged. No migration. No shared-database writes.

## 1. What changed

### Shared parts
- `components/shared/buttons/button-row.tsx` — hides the error while the row is pending.
- `components/shared/side-panel.tsx` — `error` on both panel kinds. Section-form draws it on the footer `ButtonRow`. A default panel gives it to the footer `ButtonRow` or `SidePanelFooter`.
- `SidePanelFooter`, `RecordPanel`, the send panel, `ConfirmDialog`, and `DocumentPreviewModal` pass the error to their button row.
- `components/shared/messages/action-with-message.tsx` — a control that is not in a row, with the error or status line under it.
- `components/shared/messages/latest-error.ts` — one error, the latest, when several actions can fail.
- `lib/ui/status-colours.ts` — `problem.line` is `text-destructive`. `doneSuccessMessageClass` deleted.
- `lib/ui/message-look.ts` — field errors, action errors and the required star use `problem.line`. Every message look except `EmptyLine` carries `no-print`.
- `lib/ui/message-words.ts` — `Saved.`, `Copied`, email-sent lines, pending words, and the confirm-dialog verb.
- `ConfirmDialog` failure uses the confirm label’s verb.

### Hand-placed errors moved onto the button row
professional-form, organisation-form (was inside the card), membership-form, practitioner-form save, report-form save/preview/finalise stacks, treatment-plan-form and crisis-plan-form preview and save stacks, session-note-editor-panel save/preview/finalise stacks, claim-form, funding-approval-form, approval-type-form, attach-to-claim-picker, client-record-form, contact-details-form, appointment-form, appointment-type-form, report-type-form, email-template-form, emergency-contact-edit-form, emergency-contact-dialog, medical-contacts-section, prescriber-field, sage-sr-diagnostic-report-editor, practice-form, interview-page Complete, session-date-time-editor, professions-manager, claim-types-manager, medical-supervision add dialog.

### Errors moved onto the panel footer
personal-details-panel, caregivers-section panels, demographics-section-panels, assessment-details-card, medical-supervision-panel, interview-item-editors, history-tree-section, relationship-tree-section, new-person-draft-form, new-relationship-panel, relationship move footer, record-panel choose and details, send panel.

### Controls that are not in a row
`ActionWithMessage` now draws: Resend questionnaire, Send pre-session questionnaire, Test automations, Export session notes, signature upload, document menu, Add assessment menu, client summary menu, communications Send, start-assessment interview row, SAGE-SR import file errors, intake link lines, a preview that did not load.

### Small ones
Practice and profile saved lines are `StatusLine` with “Saved.” Contact details “Saved” now has the full stop. Communications status sits under Send. Start-assessment error sits under the interview row. Session-note “No treatment plan.” stays in the section card stack. SAGE-SR alerts sentence is `text-sm font-medium text-destructive` again.

## 2. Completeness check

Searched for `<ActionError`, `<StatusLine`, `doneSuccessMessageClass`, hand-written `Saving…` / `Sending…`, `Email sent to`, `Questionnaire email sent`, and `Copied`.

No hand-placed `ActionError` remains outside `ButtonRow` and `ActionWithMessage`.

Left as they are:
- Document wording, including session-note “No objective measures completed this session.”
- “Cannot delete:” reasons in `lib/delete/`.
- Status chips labelled Sent.

## 3. Choices and assumptions
- A default side panel with no footer and an error draws a footer `ButtonRow` that holds only the error, so the line stays on screen.
- Several save actions keep one error, the one that changed last.
- Preview-load errors use `ActionWithMessage`. The control is the word Preview, because the load has no button of its own.
- Pending words now come from `message-words.ts`. `button-words.ts` re-exports Saving, Sending, Submitting and Signing in.
- Confirm dialog pending words use the same verb as the failure line.

## 4. Anything unsure
- Please check the preview-load control labelled “Preview”.
- Please check record-panel choose and details: the error is in a footer row with no button, because those steps have no Save row.
- Signed-in forms were not opened. The look check used a temporary page, deleted afterwards.
- `lib/reports/tom-example-db.selftest.ts` needs the shared database. It was run and the result is in Checks.

## 5. Checks run
- `tsc --noEmit`: pass
- `npm run test:guards`: pass
- `npm run build`: pass
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts`: pass (183). That one stops because `DATABASE_URL` is not set. It reads the shared database, which this round must not touch.
- `npm run lint`: 23 errors, 57 warnings
- Message guard: 1.7 s. 21 plants, each in a real file, caught and put back.

### Look
Temporary page `app/q/ms11-preview`, deleted afterwards and not committed. Professional, organisation, claim and funding-approval rows with a failed save; the same error in a section panel with 12 fields; the report form’s last buttons; `ConfirmDialog` with a failed delete.

| Width | Error above the buttons | Gap | Panel error on screen |
| --- | --- | --- | --- |
| 320 | yes | 12 px | yes |
| 375 | yes | 12 px | yes |
| 1200 | yes | 12 px | yes |

The confirm dialog gap was 12 px at all three widths.

## 6. Noticed outside the round
- Some forms still swap Save for Saving by changing the button text. This round put pending words on the buttons it touched. Others still change the visible words.
- The document menu used to place its status line after the card. It now sits under the menu button.

## Errors moved
Every file listed in section 1.
