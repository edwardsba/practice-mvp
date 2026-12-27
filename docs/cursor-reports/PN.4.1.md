# Round PN.4.1 — a failed save keeps your answers

Branch `test/pn4-edit-client` from `c9cdf4b9c6e39f6e903ad11eb8469478c9d59402`. `main` is still `f72268768581a4d27b05e7317de68004a2686350`. Pushed only. No pull request. Not merged. No migration. No shared-database writes.

## 1. What changed

### Shared parts
- `components/shared/save-form.tsx` — `SaveForm`. Submits without React's automatic reset. Sends the pressed button's name and value. A button `formAction` still runs instead of the form action. A second press while the save is running is ignored.
- `components/shared/buttons/button-row.tsx` — only the row that moves to the footer as the form's own gets `type="submit"` and `form`. A `type="button"` button is left alone.
- `components/shared/section-card/folding-card.tsx` — the title comes first and wraps between words. The summary shrinks with "…" and can disappear.
- `components/shared/section-card/section-card.tsx`, `card-group.tsx`, `funding-folding-card.tsx` — headings beside a corner or arrow wrap between words.
- `components/shared/details/name-with-status.tsx`, `record-card.tsx` — a name beside a status chip wraps between words.
- `components/shared/section-card/card-group.tsx` — `highlighted` and `id`, the same highlight as a card.

### Forms moved onto SaveForm
Every form with a field now uses `SaveForm`:
- Practice details, practitioner profile, sign in
- Contact details, Add client
- Professional, organisation, professions
- Appointment, appointment type
- Claim, claim types (add and edit), funding approval, approval type, attach to claim
- Membership (edit and new practice)
- Emergency contact edit and dialog, medical contact panel
- Report type, email template
- Report draft saves (three), SAGE-SR diagnostic editor
- Crisis plan preview, treatment plan preview
- Interview Medicare
- New person draft, new relationship

These stayed plain forms because they have only a button, or a button and hidden fields:
- Export session notes
- Add session note on the client session notes page and on an appointment
- Add session note in the client menu
- Edit / Create new version on a session note
- Save, Download and Send on the document preview

### Refused saves
- Contact details, Add client: spaces in a name show `namesRequired()` beside Save.
- New person and new relationship: an empty draft shows `nameOrTypeRequired()`. A missing placement shows `choose("a relationship")`.

### Edit client and groups
- Demographics groups are no longer wrapped for the highlight. Each `CardGroup` takes `highlighted`. Lines now sit between the groups.
- Contact information highlights the group, not the whole Details card.
- History and Relationships on Edit client show each tree as a `CardGroup` titled "Client history", "Significant other history", "Intimate relationships and children" and "Primary caregivers and siblings".
- The trees take one `treePlace`: `card`, `inside` or `grouped`. Background and the interview still pass `inside`.
- Communication preferences group title is "Emails and online booking".
- Demographics titles come from the interview section titles, including "Occupation and finance".
- The contact form uses `CardGroup` for Communication preferences, the same heading style as the other groups.

### Guards
- `lib/ui/save-form-guard.selftest.ts` — a form with a function action and a field must be `SaveForm`.
- `lib/ui/silent-refuse-guard.selftest.ts` — a submit that stops and says nothing fails.
- `lib/ui/fold-edit-guard.selftest.ts` — follows imports from every details page. Catches the seven planted faults, plus a variable, an aria-label, and a form in an imported folding card. `buttonWords` is gone.
- `lib/ui/section-card-guard.selftest.ts` — a `CardGroup` is not the only direct child of a plain element. A mapped list of groups is not that fault.
- `lib/ui/record-panel-guard.selftest.ts` — a `ButtonRow` inside `SaveForm` counts as inside the form.

## 2. Completeness check

Searched for `<form`, `action={`, `onSubmit`, `preventDefault`, `hideChrome`, `Occupation and financial`, `<legend`, and `CardGroup` wrappers.

Moved every form with a field. Left the button-only forms listed above.

Silent returns fixed on contact details, Add client, new person and new relationship. Sign in already shows why it failed.

The only bordered legend heading was the contact form. Funding fieldsets use a screen-reader legend with no border.

## 3. Choices and assumptions

- `SaveForm` runs the action after the submit event, so React does not also treat it as a form action.
- Add profession and add claim type clear themselves after a successful add, because they stay on the page. A failed add keeps the typed name.
- Person Save is no longer disabled when the draft is empty. Pressing it says why.
- `treePlace="inside"` keeps Background and the interview looking as they did.

## 4. Anything unsure

- The tap test covers the shared field kinds, the opt-out on contact details, Add client and Personal details, funding Add person, spaces in a name, and a failed save on practice, organisation, professions, report type and claim type. It does not tap every moved form.
- Please check a signed-in failed save. This environment has no database.
- WebKit would not start here: the host is missing its libraries. Chromium was checked.

## 5. Checks run

The temporary page was deleted before these checks.

- `tsc --noEmit`: pass
- `npm run test:guards`: pass
- `npm run build`: pass
- Other self-tests: 118 passed. `lib/reports/tom-example-db.selftest.ts` was not run: `DATABASE_URL` is not set, and this round does not write to the database.
- `npm run lint`: 21 errors, 55 warnings

### Look

Temporary page `app/q/pn41-preview`, deleted afterwards. Chromium at 320, 375, 700 and 1200 px, with long names, recorded and not recorded.

Closed titles wrap between words. At 320 px the summaries disappear. Details opens and the long name wraps between words. History shows "Client history" and "Significant other history". Background titles wrap between words.

The contact form did not open in the browser here: the preview page did not hydrate. The tap test opens it and checks the fields. WebKit did not start.

## 6. Noticed outside the round

- Preview pages under `/q` can render, but this environment's Next dev client did not hydrate them.
- The practitioner form could not be drawn in the tap test: a child component came through as undefined.

## Privacy

None. No new field, column or log. A failed save keeps the answers the person already typed. No client details in the commit.
