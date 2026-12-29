# PD.1: one PDF frame

Built by Claude on `test/pd-1`, from `main` at `de627732`. Agreed by Ben, 29 Dec 2026. No migration.

## What changed

- **One frame.** `makePdf` in `lib/pdf/pdf-document.ts` is the only thing that makes a PDF. The six generators each set their own page, fonts, sizes, headings, gaps and signature; now each one only gives its words.
- **Every page** has a footer: title, client's name, "Page 1 of 2". Only the agreement had page numbers.
- **Two tops:** records and letters. Records now show the practice's name; the session note, crisis plan and treatment plan didn't.
- **Sizes:** see PD.1.3.
- **Page breaks:** the crisis plan flows. Headings stay with what follows.
- **Nothing recorded:** "Not recorded" and "None recorded" replace "—" and "None selected". Lines that say something real stay, such as "No current crisis plan".
- **SAGE-SR report:** its text is black, not grey.
- **Labels:** "Client name:" and "Client:" are now "Client" in all six, and "(DOB: …)" is "Date of birth".
- **A signature with no saved picture** has a line to sign on. The session note already had one; letters had a blank space.

## Checked

- Every word of the old and new PDFs compared, on 15 made-up documents: nothing is missing.
- A crisis plan with very long lists ran to 29 pages, because its two columns pushed each other over the page. It takes 10 now.
- `lib/pdf/pdf-documents.db.selftest.ts` makes all 15, reads them back and checks each page. `lib/pdf/pdf-guard.selftest.ts` has 21 planted faults.

## Not changed

- The words inside each document.
- PDFs already saved. One is made again only if its file is missing, as before.
- Storing the finished file is still five similar functions, one for each kind of document.

## PD.1.1: after the separate review

The reviewer compared the words of 56 documents and drew 500 random ones. Fixed, all in the shared frame unless named:

- A blank line in a letter printed "Not recorded". It's a gap again.
- An emptied numbered heading printed over the next line.
- Line breaks from a form, and tabs, printed as "Ð" or other marks. Old fault, all six PDFs.
- A session with no time says "time not recorded".
- A damaged signature picture stopped the PDF from ever finishing. Old fault. It now leaves a line to sign on.
- The footer gives the client's name more room. One unbroken word can't push the yellow box over the footer.
- The top and foot can't be reached from a document at all, and the guard reads what each part of the frame takes.

Not changed: a table row taller than a whole page leaves its headings on the page before.

## PD.1.2: after the recheck (nothing blocking)

- Direction marks from a copied phone number, and the marks after emoji, are taken out. Special hyphens and the minus sign print as "-".
- A few unusual PNG signatures, which came out blank or black, leave a line to sign on.
- The yellow box always has room for two lines.
- The guard also reads what a document's top may hold.

## PD.1.3: look B (Ben, 29 Dec)

Ben found the headings too large. He chose look B from two lighter looks.

- **Sizes:** title 13, headings 10 bold, subheadings 10 plain grey, text 10, tables 9, footer 8, with smaller gaps. Five of the six PDFs used 10 point text before this round; the agreement goes from 11 to 10.
- **Typeface:** Arimo (Open Font License) in place of the built-in one. Same widths, so the pages keep their look. Names and signs such as Ł, ễ, ≥ and → now print correctly.
- **A short table** (up to a third of a page) is never split. A longer one still starts with its headings and first row.
- Every word compared with PD.1.2 on the 15 made-up documents: only page numbers and repeated headings differ, because there are fewer pages.

## PD.1.4: after the recheck of PD.1.3

- A character Arimo doesn't have, such as an emoji or a Chinese letter, took more room in the PDF than was measured, and could push the words after it off the page. The frame now prints "[not shown]" for a run of them, before it measures. An empty box could be read as a box nobody ticked, and "[?]" as the clinician's own doubt. Ticks and crosses keep their meaning: ✓ prints as √, ☐ as [ ], ✗ as ×. Other arrows, warning signs and bullets pasted from Word print as the nearest sign. Tested in text, lists, tables, the title and the footer.
- The test also catches a subheading left alone.

## PD.1.5: signs

- Signs keep their meaning, and what can't print says "[not shown]" (see PD.1.4).

## PD.1.6: more room in the preview (Ben, 29 Dec)

Asked for by Ben in the phone test. All in shared parts: `FullSizeView`, `ButtonRow`, the new `MoreActions`, and `PdfViewer`.

- **On a phone** the foot is one line: Save, Cancel and ☰, which holds Save and download, and Save and send. It was four stacked buttons. The PDF gets 592 px of height on Ben's phone size, up from about 330, and a whole page fits.
- The sentence under the title is gone, and so is the setting for it. The box and margins around the PDF are gone on a phone.
- **From 640 px** the row is as it was.
- **A button inside a small form of its own** was narrow on a phone, beside full-width ones. The shared row now stretches it.
- **Full-screen notes:** the text box was only two lines tall, also on the live site, because the view didn't pass its height on. It fills the screen now.
- Every button pressed in a real browser at 320, 395, 700 and 1200 px. The menu presses the same buttons that a computer shows.

## PD.1.7: after the review of PD.1.6

- **Turning the phone** with a preview open could cut off the left of every page. Old fault. The page now shrinks to fit.
- Tab order on a phone matches the screen. Ticks and boxes that Word inserts print as √, [√] and [ ].
- The button guard judges the words in the ☰ menu by the same rules as other buttons.
- Not changed: a phone held sideways is wider than 640 px, so it gets the computer's layout, with little height for the PDF.

## PD.1.8: "Save and download" showed 404 (Ben's phone test, 29 Dec)

- **The fault:** the plan was saved once, with its PDF, but Ben got "404 This page could not be found". The save refreshed the edit page he was on. That page was for the version he had just replaced, so it became a 404, and the form went away before it could download the PDF and open the new plan. Old fault, also on the live site. "Save" and "Save and send" weren't affected, because the server moves them on.
- **The cause behind it:** four hand-written copies of the same download, in the treatment plan, crisis plan, report and session note forms, all depending on the form still being there.
- **The fix, in one shared part (DP-10):** one save action for each document and one hook, `useSaveDocument`. The server saves and opens the document's own page. The page's menu starts the download or opens the send panel, once. The four copies, five extra server actions and the `openSend` setting on six pages are gone.
- An older version's edit page opens that version instead of a 404 (treatment and crisis plans).
- **Guard:** no file may make its own download, hand a PDF back to a form, write the address itself, or show a 404 for an old version. Proven on planted faults.
- If the PDF can't be made after a save, the document is still saved and its page is open. The page says: "Saved. If the PDF doesn't download, choose Download PDF in the menu."
- After the separate review: the address is also tidied when the page is opened directly, the guard catches the fault's original shape, and Back from a finalised note takes one press.
