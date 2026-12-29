# Round AU.1: one way to record activity, and instructions on results

Branch `test/au-1` from `main` at `48613c144780767b9eedece0a33a50b2af8fa436`. Pushed only. No pull request. Not merged. No migration. No shared-database writes. Made-up names and answers only.

- **Built by:** Claude (Cursor was at its usage limit). Reviewed by a separate agent that didn't see the build; section 5 is what changed after it.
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

## 5. AU.1.1: after the separate review

- **PDFs.** Five actions handed over PDFs without recording them, including the export of every session note. All PDFs now go through `lib/pdf/send-pdf.ts`. The export links to each note's own PDF route instead of a stored file.
- **Saved together, everywhere.** About 20 older saves wrote the entry separately, and a failure could lose a person or save a contact twice. `recordAudit` now accepts only a transaction, so this can't compile. Every relationship save is one transaction through `saveTogether`.
- **A download nobody made.** The agreement's Download button loaded the PDF early. The shared `Button` now treats `/api/` addresses as plain links.
- **Wrong records.** A kept history answer named the client as an interview. An approval or approval type that isn't in the practice said it saved; for a type it also removed the other practice's report requirements. Both now say it wasn't found and change nothing.
- **Missing entries:** changing a relationship while adding a person, and placing existing parents.
- **Report requirement.** Ticking off an approval's report is now part of finalising it.
- **The guard** follows each write to its entry by table, not by variable name, and covers raw SQL, Supabase, PDFs, links and views. 40 planted faults.
- **For Ben:** the intake keeps replaced values in the log (Known gaps).
