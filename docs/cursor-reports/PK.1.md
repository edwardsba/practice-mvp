# PK.1: one way to choose a client, a professional or an organisation

Built by Claude on `test/pk-1`, from `main` at `b9701d38`. Design agreed by Ben, 30 Dec 2026. No migration and no change to saved data.

## What changed

- **One field** (FD-16, `RecordPicker`). A box says who is chosen. Tapping it opens the side panel's choosing step (PN-2): search, the list, and "+ Add …" at the end.
- **In 12 places:** the client on an appointment, a claim and a funding approval; the referrer; a claim's plan manager and insurer; a professional's organisations; a medical contact; the doctor who prescribes or supervises a medication, in the history and under Medical supervision; and Link for a professional and an organisation on a client's intake answers. Link isn't a field, so it opens the same choosing step from its own button.
- **Adding someone new** starts with the name searched for, and chooses them as soon as it's saved. Before, the saved details showed first and had to be closed.
- **Prescribing doctor:** this client's medical contacts come first, then everyone else. Choosing anyone else adds them to the client's medical contacts, as before.
- **A step inside a step** (medical contact, then a new professional, then their organisation) covers the panel under it exactly and comes back to it with everything typed.
- **Closing a form after only choosing a date or a person** in the interview's funding panel now asks "Discard changes?". Before, a picked date wasn't noticed.

## Removed

The version before this round is `b9701d38`. Ben agreed to these, 30 Dec.

- The seven dropdowns, the prescribing doctor's dropdown and rows, and the "Choose professional" and "Change professional" buttons.
- The add buttons beside those fields: "+ Add client", "+ Add professional", "+ Add medical contact" in the dropdown, and "Create organisation".

Also gone, because nothing needs them now:

- Leaving a new professional to add an organisation on another page, with the half-typed form kept in the browser and the new id in the address.
- "+ Add medical contact" switched off with "Every professional is already on this list". A new professional can now be added there.

## Privacy impact

Less is sent to the browser. Appointment, claim, funding approval, professional, client edit, background and interview pages used to arrive holding every client, professional or organisation in the practice. Now the names are asked for only when a list is opened. A list holds a name and one line: a client's date of birth, to tell two of the same name apart (new on these lists; it's already on the client's page); a professional's role and clinics; an organisation's type and address. The server checks the sign-in and the practice each time. No form keeps a draft of a professional in the browser any more.

## Checked

- `lib/pickers/rows.db.selftest.ts`, on a database in memory: another practice's records are never listed or named, archived ones aren't listed, and one already chosen keeps its name.
- `components/shared/record-picker/record-picker.dom.selftest.tsx` presses it: choose, search, no match, refused, clear, add someone new with a new organisation, required, locked.
- `lib/ui/record-picker-guard.selftest.ts`: 28 planted faults, no page exceptions.
- The whole app in Chrome at 390 px and 1280 px, with stand-in data.

## After the separate review

A review by an agent that didn't build this found no high-severity fault. Fixed in the shared parts:

- Three client pages (edit, background, interview) still held every professional. They now hold only those the client's record names. The background report uses the same list, so a second prescriber who has been archived is named too.
- Cancel and × in an appointment being edited close it again, as before.
- Backing out just after tapping a name could still choose it. Leaving now waits for the choice, and the choice is quicker.
- A form or details that couldn't load said "Loading…" for ever. It now says what went wrong. A name that couldn't load no longer says "No longer on the list".
- With a person and a date both missing, the first empty one is shown. Clear keeps your place.
- Search treats a curly apostrophe and a straight one as the same. An empty list no longer says that nothing matches.
- The guard gained 14 plants for ways round it.
