# Round PN.4 — Edit client uses the shared arrow and the shared panel

Branch `test/pn4-edit-client` from `origin/main` at `f72268768581a4d27b05e7317de68004a2686350`. `main` had not moved. Pushed only. No pull request. Not merged. No migration. No shared-database writes.

## 1. What changed

### Shared parts
- `components/shared/layer-boundary.tsx` — resets the panel contexts and adds no element. A closed pop-up no longer leaves a gap. Submit is stopped on the layer's own element.
- `components/shared/side-panel.tsx` — uses the shared header. The footer holds either `SidePanelFooter` or the form-row host, not both, so the space above Save matches. If a panel has no footer, holds a form, and the submit row is not in the footer, it throws outside production and names the panel.
- `components/shared/buttons/button-row.tsx` — the row whose main button submits the form moves to the footer at any depth. A `type="button"` row stays in the content.
- `components/shared/overlay-header.tsx` — one header for the side panel and the full-size view. The first line of the title is level with the middle of × or Back.
- `components/shared/full-size/full-size-view.tsx` — uses that header.
- `components/ui/dialog.tsx`, `components/ui/dropdown-menu.tsx` — stop submit on the layer element.
- `lib/ui/record-panel-guard.selftest.ts` — a `keydown` listener on any target outside the stack fails, including `document.body`. The new plant stays in memory.

### Edit client
- `lib/navigation/page-registry.ts` — `/clients/[client_id]/edit` is `details:section`.
- `lib/navigation/back-arrows.baseline.json` — updated for that label. The back arrow still goes to the client, with the same words. Other pages that may remember a `details:section` now include Edit client, the same way they include Background.
- `app/clients/[client_id]/edit/page.tsx` — loads the same client, background, contacts and screening. `?open=` still opens one card. `saved=1` is gone.
- `components/clients/client-edit-cards.tsx` — six `FoldingCard`s, closed by default, with today's grey summaries. Saved details show when a card opens. Edit opens the existing panel, or the contact form.
- `components/clients/contact-details-form.tsx` — one field list, `ControlledContactDetailsFields`, with `notes` as an option. `ContactDetailsForm` is always a `SidePanel`. A half-typed date of birth is refused. No background fields.
- `app/clients/[client_id]/edit/actions.ts` — still `updateClientContactDetails`, the same checks and the same `client.updated` audit event. It returns success. The panel closes and the page refreshes.
- `components/client-background/demographics-section.tsx` — read-only groups, each with the corner Edit. The inline form, Cancel, `SaveRow` and saved state are gone. Each line belongs to one existing panel.
- `lib/clients/edit-details-panels.ts` — `buildEditDetailsHref` no longer takes `saved`.

### Deleted
- `components/clients/client-edit-expand-card.tsx`
- `CardCornerButton`'s `expanded` setting
- `ContactFields` and the second copy of the six tick boxes
- `ContactDetailsForm` props `mode`, `showSaved`, `redirectPanel`, `hideSubmit`
- `saveDemographicsAction`, used only by the inline demographics form
- `IdentityFieldsEditor`, used only by that form
- Unused `HistoryPanel` and `EventReadOnly`, which swapped a history entry's details for fields inside a `CardGroup`. The history tree already edits in its own panel.

### Guard
- `lib/ui/fold-edit-guard.selftest.ts` — Expand, Collapse, Show more or Show less on a button; an editing form inside a card on a `details:*` page unless it is in a `SidePanel`; a card that swaps details for fields; a second client contact field list. Fails by default. No page exceptions. Plants stay in memory.
- A one-button form that only starts an action is a form with a submit and no fields. An editing form has a field.

## Lines on the old page, and where they are now

| Old place | Line | Now |
| --- | --- | --- |
| Details, closed | Account status · Contact information | Same summary on the folding card |
| Details, open | Account status control | Same control, in the Account status group |
| Details, open | Contact form: first name, last name, preferred name, date of birth, phone, email, address, notes | Detail lines, and notes as long text. Edit opens the contact form |
| Details, open | Six communication tick boxes on the contact form | Still on the contact form |
| Demographics, closed | Demographics · Living situation | Same summary |
| Demographics | Born in Australia?, Country of birth, Age on arrival, Aboriginal or Torres Strait Islander?, Cultural or ethnic background, Language other than English at home, Religion or spiritual practice | Ethnicity and religion. Edit opens `PersonalDetailsPanel` at ethnicity |
| Demographics | Sex, Gender identity, Pronouns, Sexual orientation | Gender and sexuality. Edit opens `GenderSexualityPanel` |
| Demographics | Disability, Accessibility needs | Disability. Edit opens `DisabilityPanel` |
| Demographics | Level of education, Field of study, Currently studying, Disruption to education | Education. Edit opens `EducationPanel` |
| Demographics | Work status, Role when recorded, Previous jobs, Financial hardship | Occupation and financial. Edit opens `OccupationFinancePanel` |
| Demographics | Housing type, Who lives in the home, Housing stability | Living situation. Edit opens `LivingSituationPanel` |
| Relationships | Intimate relationships and children · Primary caregivers and siblings, then the tree | Same tree |
| History | Client history · Significant other history, then the tree | Same tree |
| Emergency | Emergency contacts, Medical contacts | Same sections |
| Communication, closed | The communication summary | Same summary |
| Communication, open | The contact form, without notes | Six Yes / No lines. Edit opens the contact form at Communication preferences. Notes stay as they were |
| Bottom | Delete client | Unchanged |

Every demographics line belonged to exactly one of those panels. Country of birth and Age on arrival still show only when Born in Australia is No. Role still shows only when it is recorded.

## What reads the new label

- Folding is allowed, because the label is `details:section`. No exception was added to `section-folding.ts`.
- Width stays `max-w-3xl`.
- The back arrow still goes to `/clients/<id>`, labelled with the client's screen name.
- The title stays the client's name. The small words stay "Edit client". The address stays `/clients/[client_id]/edit`.
- The page no longer has a form of its own, so the form-page discard rule is not used. The panel asks "Discard changes?".
- Edit client can now be a remembered parent, as Background can. Forms are still never a parent.
- Links from the client page to `?open=` still work. A details page may link to a section page.

## Search for forms in cards, and for in-place editing

Searched the app for `<form`, `editing ?` and `isEditing ?` before writing the guards.

- Edit client was the page that opened a form in place of the details. That is this round.
- Other forms sit in a `SidePanel`, on a form page, or in a page header. The session-note "Edit / Create new version" form is on a document page, and it only starts the new version.
- `membership-form.tsx` uses `isEditing` to lock the practice on an edit. It does not swap details for fields.
- `HistoryPanel` did swap details for fields. Nothing imported it. It was removed so the guard has no exception.

No other page needed a fix in this round. Nothing was left on an allow-list.

## 2. Completeness check

Searched for Expand, Collapse, Show more, Show less, `ClientEditExpandCard`, `ContactFields`, `hideSubmit`, `saved=1`, `saveDemographicsAction`, `LivingSituationSection`, and forms inside cards.

Fixed: the six cards, the contact form, the demographics groups, the unused expand card, the unused demographics save, and the unused history panel.

Left: input values longer than the field scroll inside the shared text field. The saved lines wrap. That is the shared field, not a page setting.

## 3. Choices and assumptions

- The contact form is one panel for contact information and for communication preferences. Opened from communication, it scrolls to that group and does not send notes.
- Ethnicity still opens `PersonalDetailsPanel` at ethnicity, as the prompt named. That panel still includes contact fields, as it does on Background. The Edit client contact form does not use it.
- Save highlights the card. The shared folding card already has that highlight.
- The unused history panel was removed because the new guard has no exception, and the tree already edits in a panel.
- The back-arrow baseline was updated because the label change alters which pages may remember Edit client. The default parent and its words did not change.

## 4. Anything unsure

- Please check a signed-in save of contact details and of one demographics group. This environment has no shared database, so the tap tests stubbed the actions.
- NV-1 and the page map still say Edit client is a `form`. The prompt named PG-4, PG-9, FM-13, PN-1, PN-2 and GU-9, so those two lines were left for Claude.
- Personal details from Demographics still shows contact fields, because that is the existing panel.

## 5. Checks run

The temporary page was deleted before these checks.

- `tsc --noEmit`: pass
- `npm run test:guards`: pass
- `npm run build`: pass
- Other self-tests: 117 passed. Database self-tests were not run. `test:guards` includes the database guards it already runs.
- `npm run lint`: 21 errors, 55 warnings

### Look

Temporary page `app/q/pn4-preview`, deleted afterwards and not committed. Chromium and WebKit, 320, 375, 700 and 1200 px, with long names and a long address.

All six cards closed, each card open, and the contact form and the ethnicity panel. Saved lines wrapped. Closed summaries used "…". Visible arrows lined up and were the same 16 px arrow as the Background card. Visible Edit buttons were the same size. A text value longer than its field scrolls inside the shared field. The saved line shows the whole value.

## 6. Noticed outside the round

- NV-1 and section 13B still call Edit client a form.
- The Background page still opens ethnicity through Personal details, which also shows contact fields.

## Privacy

None. No new field, column or log. The contact form still saves the same contact fields. Notes are not sent when the form is opened from Communication preferences. No client details in the preview page, the commit, or the URL beyond the existing `?open=` card id.
