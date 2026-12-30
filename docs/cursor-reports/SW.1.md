# SW.1: the final sweep

Built by Claude on `test/sw-1`, from `main` at `0c21f739`. List agreed by Ben, 30 Dec 2026. No migration and no change to saved data.

## What changed on the screen

- **Long lists** (LS-7): Clients, Appointments, Session notes, Reports, Claims, Funding approvals, Professionals and Organisations share one search, one row of filter buttons and Show more, 50 at a time. Before, only Clients had a search. The search covers the whole list, not only the rows shown.
- **Page not found, page couldn't load, and loading** (PG-10) each have a proper page. Before, they were the browser's or Next.js's own, or nothing.
- **Professionals' names** (TX-8) read "Dr Robin Sample" everywhere. Lists stay in surname order.
- **Menus** (LS-8): one shared menu, every row 44 px high.
- **Small headings** (TX-7): two, instead of eight looks.
- **Empty details** say "Not recorded" by themselves (DP-2). The grey background reaches the bottom of short pages.
- **A client's Assessments filter** is still a dropdown, now made from the assessments that client has. (It was buttons at first; Ben's phone test showed 28 of them.) With only one kind, there is nothing to filter, so it doesn't show.

## Behind the scenes

- **Saves** (PV-13): one check, used wherever a form names another record: claims, funding approvals and their types, appointments and their types, professionals, reports, medical contacts, history entries and the intake's links. New claims and funding approvals didn't check the client before. Nine copies of the client check are now one.
- A professional's clinic details can only be changed through that professional.

## What was removed

Nothing Ben can use. These files had nothing using them:

- `components/assessments/form/radio-option-list.tsx`, `components/client-background/add-to-relationship-menu.tsx`, `components/client-background/medication-stressors.tsx`, `components/email/questionnaire-link-panel.tsx`, `components/session-notes/export-session-notes-button.tsx`, `components/session-notes/session-date-time-editor.tsx` and the save only it used, `components/ui/button.tsx`, `lib/assessments/instance-access-link.ts`, `lib/client-background/interview-row-model.ts`, `lib/client-background/relationship-draft-rebase.ts`, `lib/client-background/unsaved-changes.ts`, `lib/clients/referral-funding-summary.ts` and `lib/email/questionnaire-link-status.ts`, with the tests that only tested them.
- `lib/email/diagnostic-battery-templates.ts` stays: a seed script reads it.
- The three old list parts that `FindList` replaces, and the old panel header nothing drew.

## Privacy impact

Less is sent: a long list sends 50 rows, not every client. The words typed in a search are sent in the request's body, never in an address, and are not logged. No new data is collected. PV-13 closes a way to save against another practice's record by changing an id in the browser.

## Known and left alone

- A practitioner can add a membership of any active practice in the database (`upsertMembership`). There is one practice today. This needs an invitation before a second practice uses the app.

## Checked

- `lib/lists/find-lists.db.selftest.ts`, on a database in memory: this practice's rows only, search, filters, totals, and saves refused for another practice's or another client's records.
- `components/shared/record-list/find-list.dom.selftest.tsx` presses the search, Show more, a filter, a failed load and the menu.
- New guards, each shown planted faults: `one-part-guard`, `in-practice-guard`, and new rules in `record-list-guard` and `client-name-guard`.
- The whole app in Chrome at 390 and 1280 px: 52 addresses photographed, 90 pages crawled with no errors, the panel forms pressed through again, a list of 133 clients, slow pages, and a database that was down and came back.

## Found when checking it over

The separate review was stopped before it reported, so Claude, who built the round, compared each list and save with `main` instead. Fixed:

- A professional linked to one clinic twice showed it twice in the list.
- A deleted funding approval could have been attached to a claim.
- A report could name another practice's reporting requirement.
- Changing the client on an appointment kept the first client's funding approval behind the scenes. It is let go now, and the new check would have refused it.
