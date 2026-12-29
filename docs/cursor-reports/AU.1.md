# Round AU.1: one way to record activity, and instructions on results

Branch `test/au-1` from `main` at `48613c144780767b9eedece0a33a50b2af8fa436`. Pushed only. No pull request. Not merged. No migration. No shared-database writes. Made-up names and answers only.

- **Built by:** Claude (Cursor was at its usage limit). To be reviewed by a separate agent that didn't see the build.
- **Agreed by Ben:** Tue 29 Dec 2026.

## 1. Activity log (PV-6, PV-12)

- **One way in.** 74 hand-written inserts and 2 private helpers in 39 files now call `recordAudit`. The event list is typed, so an event can't name the wrong kind of record.
- **Newly recorded changes:** creating a client; claims; funding approvals; referral people; draft report edits; session note typing (once per 30 minutes); editing a relationship or a family member; the relationship answers; assessments a battery adds by itself; contacts; practice, practitioner, memberships and hours, appointment types and fees, claim types, approval types, report types, professions, email templates.
- **Newly recorded downloads:** reports, SAGE-SR reports, session notes, treatment plans, crisis plans. The agreement already was.
- **Newly recorded views:** 12 pages, once per person and record in 30 minutes, after the page is sent.
- **Saved together.** Each new entry is in the same transaction as its change. Approvals, approval types, appointment types with fees, and professionals with their organisations were several separate saves; each is now one.
- **Fixed on the way:** an undone professional link and an unlogged email named a client id as another kind of record; a mail error could put an email address in the log; the 'history' event name nothing used.

## 2. Instructions card (AT-28)

`resultInstructionsOf` decides by template. `ResultInstructions` draws the card. The guard fixes the order of the four parts of a result.

## 3. Behaviour that changed

- Editing an organisation or professional that isn't in the practice now says it wasn't found, instead of seeming to save.
- A PDF that can't be recorded isn't sent.

## 4. Privacy

The log gains entries about clients: ids, times and event names only. No new client details, no clinical content.
