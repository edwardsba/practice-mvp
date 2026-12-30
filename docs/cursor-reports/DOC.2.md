# DOC.2: one source for each document

Built by Claude on `test/doc-2`, from `main` at `74fc7922`. Agreed by Ben, 30 Dec 2026. No migration and no change to saved data. Report type names keep their capitals (Ben, 30 Dec).

## What changed

- **What a document says** (DP-13). Each kind has one file with its words and its sections. The page and the PDF draw the same list, and the form uses the same headings. A guard fails any heading typed again.
- **Sending** (PN-8). One request, `/api/documents/[kind]/[id]/send-email`, in place of four. Who a document goes to and the words of its email are worked out in one place, on the server.
- **The agreement's PDF** (CP-12) is kept by the shared store. Its fingerprint is still checked each time. Its words, version 1 and the PDFs already stored are unchanged.
- **The LRAMP's summary** prints in the session note's PDF.
- **Suicide attempt notes** still print in the treatment plan's PDF. The field now says so. It used to say they didn't.
- **A referral acknowledgement's letter** can be edited. The Edit page showed the letter open to write, but Save kept none of it.
- **Wording.** "Treatment plan details" (was "Meta details"); "Therapeutic target and goals" and "Practitioner notes" in the PDFs too; "Things to do when I am unwell"; a crisis plan's PDF gives its version; a progress report's PDF has the heading "Treatment plan progress"; the same empty words everywhere; "Practise" as a verb; support services in sentence case, with "inpatient stay" for "instay"; "MindSpot"; the session note's score columns are "Severity" and "Screen outcome", not "Rating" and "Details"; emergency numbers written "Lifeline: 13 11 14". No number or address changed.
- An email about a SAGE-SR report says "SAGE-SR", not "sage-sr".

## Removed

The version before this round is `74fc7922`.

- The session note's hidden print copy (`SessionNoteDocument` and its CSS). It showed only when a browser printed the page, and had begun to differ. Preview PDF is how a note is printed.
- The line under a SAGE-SR preview that said it has no PDF. It has one.
- The sentence that named a code file, under "How assessment summaries are calculated".
- The "Add any additional notes" box on a new referral acknowledgement. What was typed there never reached the letter. Notes go in the letter, after the first save.
- The format of reports from before letters, on the page and in new PDFs. Ben, 30 Dec: the data is test data, with no need to preserve it. Nothing stored was changed or deleted.
- Four send routes, and the agreement's own storage code.

## Privacy impact

The LRAMP's summary now prints in a session note's PDF. That PDF is never emailed (a session note has no Send). Nothing else new is collected, kept, sent or shown. The send request still checks the practice on the server, and now takes only the address, the subject and the message from the page. Two report fields are no longer saved.

## Checked

- `lib/documents/send-document.db.selftest.ts` sends every kind on a database in memory: a draft is refused, another practice's document isn't found, and what is sent is the stored PDF. For the agreement: three requests at once keep one PDF, a changed file is refused, and a missing one is never made again.
- `lib/documents/document-words-guard.selftest.ts`: 26 planted faults, no page exceptions. `document-guard` gained four.
- The whole app in Chrome at 390 px, with stand-in storage and email: each document written, previewed, finalised and sent.

## After the separate review

A review by an agent that didn't build this found no high-severity fault. Fixed in the shared parts:

- The words guard knew only the headings that existed, and missed new ones. It now fails any typed heading, through a constant, a choice of two, or nested words.
- Two sets of field names were still typed: the notes box and the emergency contacts.
- "These notes print in the plan's PDF" was grey text that went once you typed. It is now a line under the field that stays.
- A test report from before letters could have been finalised with no letter in it. Finalise now says to open Edit and save first.
- A plan is emailed only to the client's address on file. The server used to accept whatever the page sent.
- Finding a report's earlier letter checks the practice. No email goes out about an archived client.
- An ASSIST that wasn't done says "Not completed this session" in the PDF, not dashes.

Not changed: choosing another funding approval on a saved acknowledgement keeps "Dear ..." as it was, because the letter may have been edited. Correct it in the letter.

## After Ben's phone test, 30 Dec

- **Buttons lost at the bottom of the preview.** The letter editor and the text of a SAGE-SR report were typed at 14 px. An iPhone zooms the page in for anything under 16 px and leaves it zoomed, so the preview that opened next had its edges and its buttons off the screen. Both are now 16 px on a phone, from the shared field look. The guard fails any smaller typing size, and any text editor without the shared one.
- **ASSIST in the session note's PDF.** One that wasn't done printed "Not completed this session" with no name beside it. It now says ASSIST.
- Measured in Chrome: no typing box under 16 px on 110 pages at 390 px, and the preview's buttons on screen at 320, 375, 390 and 844 px wide. The zoom itself happens only on an iPhone, so Ben checks that.
