# Round PN.3.1 — finish the one side panel

Branch `test/pn3-panels` from `e1e5339033131c34de073e7b8317e2e310387f48`. `main` was still `4d452fdc4275b7ec220829dca8983ef2c3b6c609`. Pushed only. No pull request. Not merged. No migration. No shared-database writes.

## 1. What changed

### Shared parts
- `components/shared/overlay-stack.ts` — one stack for panels, pop-ups, full-size views, and the tree choice menu. Only the top layer acts on Escape and Tab. Layers under it are inert. A panel knows its place before its first draw.
- `components/shared/side-panel.tsx` — body is the only scroller. A footer slot receives a form's `ButtonRow`. Title first line is level with × or Back. No extra space under a title with no summary.
- `components/shared/side-panel-footer-host.tsx` — the footer place a form reads.
- `components/shared/buttons/button-row.tsx` — inside a panel, the row is drawn in the footer. Save becomes `type="submit"` and belongs to the form. Cancel leaves the same way as ×.
- `components/shared/full-size/full-size-view.tsx`, `components/ui/confirm-dialog.tsx`, `components/client-background/tree-add-control.tsx` — keys go through the one stack.
- `components/ui/dialog.tsx` — a pop-up leaves 16 px at each side.
- `components/shared/record-panel/record-panel.tsx` — `PanelBody` is gone. The panel unmounts its state when closed. Form steps no longer pass an empty footer.

### Forms and panels
- Record-panel forms keep their own `ButtonRow`. Inside the panel it appears in the footer.
- Relationship and history forms no longer scroll inside the panel. Their footer row moves to the panel footer. New person and new relationship are forms, so Enter saves.
- Emergency contact, medical contact, and Create new practice draw Save and Cancel in the form, and the row lands in the footer. They no longer call `getElementById` or `requestSubmit`.
- Those panels, choosing a professional, SAGE-SR import, and the record panel mount their fields only while open.
- Medical contact Choose / Change professional is a secondary button on the field, not `AddButton`.
- Interview Medicare and funding editors let the form's row be the footer.

### Guard and tests
- `lib/ui/record-panel-guard.selftest.ts` — keeps every plant and adds the five new ones. Plants stay in memory.
- `components/shared/side-panel.pn31.dom.selftest.tsx` — footer buttons, Enter, two panels, pop-up over a panel, and reopen.

### Guide
`docs/design-guide.md`: PN-2, PN-5, PH-4, GU-9, and a change log row.

## Forms drawn in a panel

| Form | Buttons | Enter saves | Starts empty when reopened |
| --- | --- | --- | --- |
| Add / edit professional | Footer | Yes | Yes, the record panel mounts only while open |
| Add / edit organisation | Footer | Yes | Yes |
| Add client | Footer | Yes | Yes |
| Add / edit appointment | Footer | Yes | Yes |
| Relationship person, new relationship, move | Footer | Yes | Yes, the panel mounts only while open |
| History entry | Footer | Yes, Save is the form's submit once the row is in the footer | Yes |
| Emergency contact | Footer | Yes | Yes |
| Medical contact | Footer | Yes | Yes |
| Choosing a professional | Footer, Cancel | No form | Yes |
| Prescriber / medical supervision add | Second panel footer | No form on the choosing step | Yes |
| Funding Add professional | Record panel footer | Yes, on the professional form | Yes |
| SAGE-SR import | Footer | No, Import is not a form submit | Yes, the panel mounts only while open |
| Communication details | Footer, Close | No form | Yes, the panel exists only while a row is open |
| Create new practice | Footer | Yes | Yes |
| Interview Medicare | Footer | Yes | Yes |
| Interview funding | Footer | Yes | Yes |
| Other interview section forms | Footer, Save and Cancel | Save is still the footer button where the editor is not a form | Yes, the editor mounts only while open |
| Send panel | Footer | Send stays the footer button | Yes |
| Personal details and other section forms | Footer | Save stays the footer button where the editor is not a form | Yes |

## 2. Completeness check

Searched for `PanelBody`, `overflow-y-auto`, `getElementById`, `requestSubmit`, `keydown`, `if (!open) return null`, and `AddButton` on the medical contact form.

Fixed in this round: record-panel scroll box, relationship and history inner scrollers, panel `requestSubmit`, reopen state on the panels named in the round, and the medical contact choose button.

Left:
- Section editors that are not HTML forms still save from the footer button. Enter in those fields does not submit.
- `hideActions` remains on the funding form for any caller that still passes it. The interview editor no longer passes it.

## 3. Choices and assumptions
- A form keeps writing its `ButtonRow` where it is. The shared row moves itself into the panel footer.
- Cancel in the footer uses the panel's leave path, so one `dirty` applies.
- Delete stays in the form body. Remove on a background entry stays in the footer.
- The guard allows a form's `ButtonRow` inside a panel because that row is drawn in the footer.
- Create new practice success still selects the new practice and closes the panel.

## 4. Anything unsure
- Please check a relationship Save: the row is written in the form and drawn in the footer.
- Please check two panels: the second shows Back on the first draw, and one Escape closes only that panel.
- Signed-in pages were not opened. There is no shared database here. The look check used a temporary public preview page, deleted afterwards.
- Appointment form load calls that need a signed-in request were stubbed in the tap test. The look check opened the real form.

## 5. Checks run
The temporary page was deleted before these checks.
- `tsc --noEmit`: pass
- `npm run test:guards`: pass
- `npm run build`: pass
- Self-tests: 182 passed. Skipped `*.db.selftest.ts` and `lib/reports/tom-example-db.selftest.ts`, which need the shared database. No database writes.
- `npm run lint`: 21 errors, 55 warnings
- Panel guard: under 10 s. Every plant caught, including the five new ones.

### Look
Temporary page `app/q/pn31-preview`, deleted afterwards and not committed. Chromium and WebKit, 320, 375 and 1200 px. Add professional, organisation, client and appointment, a relationship form, a history form, the second panel, and the pop-up.

| Check | Result |
| --- | --- |
| Footer buttons on screen without scrolling | yes |
| Last field scrolls clear of the footer | yes |
| Pop-up leaves 16 px at each side | yes, measured 16 and 16 |
| Second panel shows Back | yes |

## 6. Noticed outside the round
- Edit client still expands in place. That is PN.4.
- Some interview section editors still save with a footer button rather than a form submit.

## Privacy
None. No new field, column, or log. No client details in URLs, commits, or the preview page.
