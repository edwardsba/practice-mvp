# PN.5: full-page forms into the side panel

Built by Claude on `test/pn-5`, from `main` at `768cb884`. Design agreed by Ben, 30 Dec 2026. No migration and no change to saved data.

## What changed

- **18 forms** now open in the side panel, over the page you're on: professional, organisation, claim, referral or funding approval, funding approval type, appointment type and report type (New and Edit), practice details and practitioner profile (Edit), and practice membership (New and Edit).
- **One list of record types** (`components/shared/record-panel/record-types.tsx`) holds each type's form, details, delete and title. Appointments and clients were already in the panel and now use the same parts.
- **Edit:** Save closes the panel, and the page underneath shows the change. This now covers an appointment edited from its page too. If saving leads to a question (send a questionnaire, or a welcome email), its details still open to ask it.
- **New:** Save shows the saved details, with Edit. Closing them returns to the list.
- **A claim added while filling in a funding approval** opens on top. Saving it chooses it, and what was typed stays.
- **Save and Cancel** are in the panel's footer. Delete is at the end of the form.
- **Old addresses:** a link or bookmark to a page that has gone opens the panel instead.
- **One look for the details:** a claim, a funding approval, an approval type, an appointment type and a report type show the same cards on their own page and in the panel. A referrer's title now shows on a funding approval, as it does everywhere else.

## What was removed (agreed by Ben, 30 Dec 2026)

- The 18 full-page forms and their back arrows, and the old Edit emergency contact page, which nothing linked to. Emergency contacts are edited on the Edit client page, as before.
- The two appointment addresses that only led to the panel are now in the one list of old addresses.
- The page type "Form", which no page has any more.

Also gone, because nothing needs them now:

- A half-typed funding approval kept in the browser while a claim was added on another page.
- The interview's own copy of the funding form's panel.
- Each form's own way of telling what had changed, and its own Cancel address.

## A fault this fixed

Editing a funding approval type dropped the link between each reporting requirement and its report type. The link is kept now, and a test covers it.

## Privacy impact

Less is sent to the browser. The background and interview pages no longer arrive holding the funding form's lists. A new funding approval opened without a client used to hold every client's claims; it now asks for one client's claims once they're chosen. A professional's panel no longer carries the names of the clients they referred. Nothing half-typed is kept in the browser. Only record ids, a day, a time and which kind go in an address, and the server checks the sign-in and the practice each time: another practice's record, or a client in an address who isn't this practice's, isn't found.

## Checked

- `components/shared/record-panel/record-panel.dom.selftest.tsx` presses it: an edit, a refused save, a new record, a delete, a missing record, unsaved words, and a claim added inside a funding approval.
- `lib/record-panels/load.db.selftest.ts`, on a database in memory: another practice's records are never found, and nothing the panel doesn't show is sent.
- `lib/navigation/panel-url.selftest.ts`: every address, new and old.
- `lib/ui/record-forms-guard.selftest.ts`: 20 planted faults, no page exceptions.
- The whole app in Chrome at 390 px and 1280 px, with stand-in data.

## For later

- The save for a claim and for a funding approval takes the client's id from the form without checking they belong to this practice. It was like this before. It matters once more than one practice uses the app, so it is on the list for the review after centralisation, for every save at once.

## After the separate review

A review by an agent that didn't build this found no lost data and no way into another practice's records. Fixed in the shared parts:

- An older link that wrote `clientId` or `claimId` starts the form with that client or claim again.
- A delete returns you to the page you were on. Over the record's own page, which has gone too, its list opens. Eight deletes used to jump to a whole-practice list.
- A closed panel leaves the address at once, so the same Edit can be opened again straight away and the browser's Back never finds an empty form.
- A form touched while its lists are still loading no longer asks "Discard changes?" when nothing changed.
- Adding a client no longer offers a second Edit that led nowhere. Edit is on the contact details card.
- Adding a claim of another kind inside a funding approval changes the approval type and number of sessions to match. Before, the old ones could be saved.
- After an edit opened from the details, the old values never show while the new ones load.
- The guard gained five plants for ways round it, and a test checks that the app uses the list of old addresses.
