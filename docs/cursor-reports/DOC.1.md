# DOC.1: one process for documents

Built by Claude on `test/doc-1`, from `main` at `f322cbd5`. Agreed by Ben, 29 Dec 2026. Migration 0118, not applied yet.

## What changed

- **One path** for crisis plans, treatment plans, reports, SAGE-SR reports, session notes and agreements (DP-11). The edit page saves a draft. The document's page has Edit and Preview PDF. The preview finalises, sends and downloads.
- **Drafts for plans.** Every save used to make a new version, and its PDF. Now a save keeps one draft, and the plan in use doesn't change until that draft is finalised.
- **Update needed** when something a finalised document shows has changed since: a contact, a late result, a newer crisis plan. It says what changed.
- **Previous versions** at the bottom of every document, folded closed.
- **SAGE-SR reports** can be corrected after they're finalised.
- **One stored PDF** for each finalised version, never made again or written over. Five sets of storing code are now one.
- **Nothing is deleted.** A finalised plan can't be deleted. An appointment with a session note can't be deleted. A deleted draft is hidden; a draft report used to be erased.

## Faults fixed

- A finalised report could download or send the PDF made while it was a draft.
- A finalised crisis plan, treatment plan or session note could show today's details instead of the ones it was finalised with.
- A preview that couldn't draw its pages offered the draft as a download. It doesn't now, and that draft can't be finalised.
- An error inside a view opened from a card's corner showed on the page behind it.
- Deleting a plan led to a page that doesn't exist. It leads to the client.
- A new MSE, ASQ or LRAMP could attach to an old version of a session note.

## Removed

The version before this round is `f322cbd5`.

- The ☰ menu on documents, with its Download PDF, Send and View previous version.
- "Save and download", "Save and send", "Finalise and download", "Finalise and send" and "Review and finalise".
- Download PDF on the list of session notes. The PDF is in the note's preview.
- "Save as PDF" on SAGE-SR reports.
- "Download the PDF instead" when a preview can't draw its pages. A finalised document still has Download.
- Starting a new treatment plan no longer fills in the end date of the one before, because that changed a finalised document.

## Migration 0118

Adds columns and indexes only. Existing plans become finalised. It forgets the PDF of a draft report, and of a finalised report whose PDF is older than its finalising; the files stay in storage. Run twice on a local Postgres made from the live table design: the second run changes nothing, and the columns match the code.

## Checked

- `lib/documents/documents.db.selftest.ts` runs the real code through every kind of document.
- `components/shared/document/document.dom.selftest.tsx` presses every button in each status.
- `lib/documents/document-guard.selftest.ts` has 31 planted faults and no page exceptions. Export session notes is the one listed place outside the preview; its review is on the to-do list.
- The whole app, run locally in Chrome on made-up data, with a pretend sign-in, storage and email: edit, preview, finalise, send, download and versions, at 320, 395, 844 and 1280 px.
