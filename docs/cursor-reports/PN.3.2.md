# Round PN.3.2 — each layer keeps its own buttons

Branch `test/pn3-panels` from `8a8ce7fa850b193909c615742be31340ab9c0337`. `main` was still `4d452fdc4275b7ec220829dca8983ef2c3b6c609`. Pushed only. No pull request. Not merged. No migration. No shared-database writes.

## 1. What changed

### Shared parts
- `components/shared/layer-boundary.tsx` — one boundary. A pop-up, a full-size view, a side panel and a menu reset the footer place, dismiss, error and `ButtonRowContext` for what they contain. A submit inside that layer does not reach the form it was drawn from.
- `components/shared/side-panel.tsx` — uses the boundary. Its own footer and "Discard changes?" do not use an outer panel. The footer holds one row. A second claim throws outside production, naming the panel. The first line of a long title is level with × or Back.
- `components/shared/side-panel-footer-host.tsx` — the footer place knows the panel title and whether a form row may move there.
- `components/shared/buttons/button-row.tsx` — only the form's own row, or a `SidePanelFooter` row, moves to the footer. An error-only row stays put. A content row stays in the content.
- `components/ui/confirm-dialog.tsx`, `components/ui/dialog.tsx`, `components/shared/full-size/full-size-view.tsx` — each uses the boundary. The pop-up finds itself by a ref.
- `components/ui/dropdown-menu.tsx` — every menu joins the overlay stack. Escape closes the menu.
- `components/shared/overlay-stack.ts` — registration is in a layout effect only. The layer finds itself by a ref. When a layer closes, focus returns to what had it, or to the layer now on top. A nested layer drawn inside the layer under it stays usable.

### Forms
- `components/client-background/relationship-panel-shared.tsx` — Move uses `SidePanelFooter`.
- `components/client-background/interview-intimate-section.tsx` — the status error is the panel error, above the footer. Add to a relationship uses `SidePanelFooter`.

### Guard and tests
- `lib/ui/record-panel-guard.selftest.ts` — keeps every plant. Catches other full-screen classes, a key listener on `window` or `document`, `document.getElementById` or `requestSubmit` in a component, a layer without the boundary, and stack registration outside a layout effect. Plants stay in memory.
- `components/shared/side-panel.pn32.dom.selftest.tsx` — the tap checks in this round.

### Guide
`docs/design-guide.md`: PN-2, PN-5, PN-7, GU-9, and a change log row. "A button row belongs to the nearest layer around it."

## Layers drawn from inside a panel

| Where | Layer | Buttons that layer shows |
| --- | --- | --- |
| Every `SidePanel` | Discard pop-up | Keep editing, Discard |
| Appointment form | Delete pop-up | Cancel, Delete |
| Emergency contact form | Delete pop-up | Cancel, Delete |
| Medical contact form | Delete pop-up | Cancel, Delete |
| Client form | Save warning pop-up | Go back, Save anyway |
| New person form | Delete pop-up | Cancel, Delete |
| Interview funding form | Clear funding pop-up | Cancel, Clear |
| Interview funding form | Add professional panel | That panel's Save and Cancel |
| Appointment details in the record panel | Send panel, for the welcome email or the pre-session questionnaire | Send, Cancel |
| Medical contact form | Choose professional panel, beside the form's panel | Cancel, and the choosing step |
| Medical supervision panel | Add professional panel, beside it | Cancel, and the choosing step |
| Record panel | Related record panel, beside the first | The second panel's Save and Cancel |
| Caregiver arrangement panel | Remove pop-up, beside the panel | Cancel, Remove |

No full-size view is drawn from inside a panel in the app today. The look page drew one, and its button stayed in the full-size view.

## Content rows inside a panel

These are not the form's row. They stay in the content and use `ButtonRow`.
- Appointment details, when shown in the record panel: "Send welcome email" and "Not now", and the session-note button in that details view. The panel footer stays Edit.
- Funding approval form, when shown in the interview panel: the nested add-person Save and Cancel, inside the person group. The form's own Save and Cancel are the footer row.

## `document.getElementById` exceptions, for Ben

Each jumps to something already on the page.
- `components/client-background/interview-page.tsx` — scrolls to the interview section.
- `components/email-templates/email-template-form.tsx` — focuses the message box.
- `components/funding/claims-funding-page.tsx` — scrolls to the hash target.
- `components/assessments/form/client-questionnaire-form.tsx` — scrolls to the question.
- `components/assessments/practitioner-assessment-form.tsx` — scrolls to the section.
- `components/client-background/worth-checking.tsx` — scrolls to the worth-checking item.
- `components/client-background/client-background-page.tsx` — scrolls to the background section.
- `components/assessments/form/list-entry-input.tsx` — focuses the list entry.
- `app/q/client-assessment-form.tsx` — scrolls to the client section.
- `app/clients/[client_id]/edit/scroll-to-open-panel.tsx` — scrolls to the open panel.

## 2. Completeness check

Searched for `ConfirmDialog`, `DialogContent`, `FullSizeView`, `SidePanel`, `ButtonRow` inside panel forms, `getElementById`, `requestSubmit`, `keydown`, and menus.

Fixed in this round: pop-up, second panel and full-size view buttons drawn in the wrong footer; two rows in one footer; menu Escape; focus after a layer closes; stack registration during draw; the empty overlay lookup; a long title's ×; and a nested layer made inert by the panel under it.

Left:
- The search field has no suggestion list.
- The date tools have no open menu. Their keys are unchanged.
- The tree add menu already joined the stack in PN.3.1.
- The app menu sheet is not a menu in this round.

## 3. Choices and assumptions
- One `LayerBoundary` resets the panel contexts. No caller passes anything.
- A form row moves to the footer only when it is a direct child of its form and the panel has no footer of its own.
- Two rows in one footer throw outside production. In production both are drawn, with the normal gap.
- A nested layer drawn inside the panel under it is left usable. The rest of the panel under it is inert.
- Focus repair runs after the close, and only when focus was lost or left the layer now on top.

## 4. Anything unsure
- Please check a delete pop-up opened from a real signed-in form. The look page could not finish the delete check, because this environment has no shared database. The tap test opened those same forms with the check stubbed, and the buttons were inside each pop-up.
- The client form's warning opens only after a save check. The look page opened the same `ConfirmDialog` inside that panel.
- Please check a three-line title at 320 px. At 1200 px the same title wrapped to two lines, and × stayed level with the first line.

## 5. Checks run
The temporary page was deleted before these checks.
- `tsc --noEmit`: pass
- `npm run test:guards`: pass
- `npm run build`: pass
- Self-tests: 183 passed. Skipped `*.db.selftest.ts` and `lib/reports/tom-example-db.selftest.ts`, which need the shared database. No database writes.
- `npm run lint`: 21 errors, 55 warnings
- Panel guard: under 10 s. Every plant caught, 37 plants.

### Look
Temporary page `app/q/pn32-preview`, deleted afterwards and not committed. Chromium and WebKit, 320, 375 and 1200 px.

| Scene | Buttons on screen | Layer |
| --- | --- | --- |
| New person, pop-up open | Cancel, Delete, Close | Pop-up |
| New person, pop-up open | Close, Delete, Save, Cancel | Panel, inert under the pop-up |
| Client warning open | Save anyway, Go back, Close | Pop-up |
| Client form under it | Close, Show all details, Save, Cancel | Panel |
| Second panel open | Back, Second save | Second panel |
| Second panel open | Close, Open second, First save | First panel, under it |
| Full-size view open | Close, Full done | Full-size view |
| Full-size view open | Close, Open full, First save | Panel, under it |
| Emergency contact form | Close, Delete emergency contact, Save, Cancel | Panel. Delete stayed disabled, so the pop-up did not open |
| Medical contact form | Close, Delete medical contact, Save, Cancel | Panel. Delete stayed disabled, so the pop-up did not open |
| Appointment form | Close, Save, Cancel, and a disabled Delete | Panel. The pop-up did not open |
| Three-line title | Close | Panel header, level with the first line |

After the nested layer was kept usable, Second save and Full done could be pressed in both browsers at 320, 375 and 1200 px. One-line title: × centre and the first line centre were both 34 px.

## 6. Noticed outside the round
- The full-size view's × sits about 10 px lower than the middle of its title.
- Appointment, emergency contact and medical contact delete stayed disabled here because the delete check could not run.

## Privacy
None. No new field, column, or log. No client details in URLs, commits, or the preview page.
