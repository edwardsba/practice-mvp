# Round PN.3 — one side panel, one pop-up, one full-size view

Branch `test/pn3-panels` from `main` at `4d452fdc4275b7ec220829dca8983ef2c3b6c609`. `main` had not moved. Pushed only. No pull request. Not merged. No migration. No shared-database writes.

## 1. What changed

### Shared parts
- `components/shared/side-panel.tsx` — one panel. Full screen on a phone, 560 px from 640 px. First panel has ×; a second panel has Back. `SidePanel` decides which. Footer is `SidePanelFooter`. Leaving with changes asks Discard changes? through one `dirty`.
- `components/shared/side-panel-dismiss.tsx` — Cancel uses the same leave path as ×, Back, outside and Escape.
- `components/ui/confirm-dialog.tsx` — `discardChangesCopy()` includes Keep editing. One button when there is nothing to confirm. Worth-checking links use `Notice`.
- `components/shared/full-size/` — title, ×, content, `ButtonRow` at the bottom. Focus stays inside, Escape closes, focus returns.
- `components/documents/document-preview-modal.tsx` — uses the full-size view. Save, Save and download, Save and send unchanged.
- `components/session-notes/session-notes-editor.tsx` — Full screen, Done closes, typing stays.
- `components/documents/pdf-viewer.tsx` — download address is made and released in one effect.
- `lib/ui/record-panel-guard.selftest.ts` — the one panel guard. Fails by default. No page exceptions. Plants stay in memory.
- `components/shared/side-panel.dom.selftest.tsx` — taps ×, Cancel, Escape, outside, Keep editing, second-panel Back, failed Save, and focus return.

### Moved
- Record panel and send panel no longer draw their own Discard changes.
- `DiscardChangesDialog` deleted. Callers leave through `SidePanel`.
- Emergency contact, medical contact, prescriber add, medical supervision add, funding add professional, SAGE-SR import, communication details, and Create new practice now open a side panel or the shared record panel.
- Links from those forms to `/contacts/professionals/new` are replaced by the record panel's + Add professional.

### Guide
`docs/design-guide.md`: PN-1, PN-2, PN-5, PN-7, FM-13, PH-4, NV-6, GU-9. Known-gap rows for own Discard dialogs, the dialog count, and the funding Sheet / allow-listed panel look were removed or narrowed. Change log row.

## Panels, pop-ups and full-size views

| What | Before | After | What it saves |
| --- | --- | --- | --- |
| Side panel shell | Two variants, 440 px and 560 px, × or Back | One panel, 560 px, × or Back by itself | Same leave and save as the caller already had |
| Section forms (personal details, demographics, caregivers, medication, assessment details) | Section-form panel, phone Save only | Same panel, Save and Cancel at every size | Same fields and save actions |
| Record panel | Own Discard dialog; second panel used section-form | `SidePanel` owns discard; second panel is the same shell | Same choose, save, details |
| Send panel | Own Discard dialog | `SidePanel` owns discard | Same send fields |
| Interview editors | Own Discard dialog | `SidePanel` dirty | Same Save or Done |
| Relationship and history panels | Own Discard dialog, often without a dirty check | `SidePanel` dirty | Same person, block, history saves |
| Emergency contact | Dialog form | Side panel | Same role, name, phone, email, delete |
| Medical contact | Dialog; link to new professional | Side panel; record panel chooses or adds | Same professional, note, main, delete |
| Prescriber add | Dialog; link to new professional | Record panel | Same ensure-and-select |
| Medical supervision add | Dialog; link to new professional | Record panel as the second panel | Same add-and-select |
| Funding add professional | Wide sheet with the professional form | Shared record panel | New professional still selected after save |
| SAGE-SR import | Dialog | Side panel; locked while importing; results stay until Done | Same import |
| Communication details | Dialog | Side panel | Same details and Close |
| Create new practice | Second card above the membership form | Side panel | Same name and timezone; new practice chosen after Save |
| Not finished / Complete interview | Hand-made dialogs | `ConfirmDialog` | Same Go back, Complete, worth-checking jumps |
| Document preview | Hand-made full screen | Full-size view | Same Save, download, send |
| Practitioner notes | Hand-made full screen, Expand | Full-size view, Full screen | Same notes; Done closes |

## 2. Completeness check

Searched for `ui/dialog`, `ui/sheet`, `DiscardChangesDialog`, `variant="section-form"`, `professionals/new`, `fixed inset-0`, `role="dialog"`, and `Discard changes?`.

Left as they are:
- App menu sheet, tree ⊕ choices, dropdown menus, calendar.
- Professionals list still links to `/contacts/professionals/new`. That page is not a form inside a panel.
- Record-panel forms still draw Save and Cancel in the form body. The choosing step and details now also have the panel footer.
- Relationship and history form footers still sit in the panel body, above the shared footer area. They still use `SidePanelFooter`.

## 3. Choices and assumptions
- Keep editing is the safe button for every Discard changes.
- A new professional from funding shows the saved details first, then returns with that professional chosen.
- Communication details keep Close.
- Create new practice stays available while the panel is open; Cancel on the panel closes it.
- Import cannot be left with × while importing or while results are showing. Done closes it.

## 4. Anything unsure
- Please check funding: Save now shows the professional details before the approval form gets the new referrer.
- Please check medical contact add: the professional is chosen in a second panel, then note and main are saved on the first.
- Record-panel form buttons are still in the scrolling body. Listed for Ben.
- Signed-in pages were not opened. There is no shared database here. The look check used a temporary public preview page, deleted afterwards.

## 5. Checks run
- `tsc --noEmit`: pass
- `npm run test:guards`: pass
- `npm run build`: pass
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts`: the full loop reported the messages test, the page-registry guard, and the panel guard while the temporary preview page still existed and before the PDF cleanup fix. Those three pass now. The other tests in that loop passed.
- `npm run lint`: 22 errors, 55 warnings
- Panel guard: under 10 s. Every plant caught.

### Look
Temporary page `app/q/pn3-preview`, deleted afterwards and not committed. Chromium and WebKit, 320, 375, 700 and 1200 px. Details, form, 60-character title, long form with Remove, second panel, choosing, ConfirmDialog in each form, PDF view, notes view.

| Check | Result |
| --- | --- |
| Footer on screen | yes |
| Last long-form field scrolls clear of the footer | yes, at 375 px |
| Sideways scroll | no |
| Second panel shows Back | yes, after the stack fix |
| Long title wraps | yes |

## 6. Noticed outside the round
- Record-panel forms still put Save and Cancel in the form body.
- Relationship and history footers still sit in the scrolling body.
- Edit client still expands forms in place. That is PN.3.1.

## Differences for Ben
- Phone section forms now show Cancel as well as Save.
- Leaving an unchanged relationship or history edit no longer asks Discard changes.
- Adding a medical contact chooses the professional in the record panel.
- Funding Add professional shows the saved professional before returning to the approval.
