# BT.2: button layout, and not losing work

Built by Claude on `test/bt-2`, from `main` at `1d260892`. Agreed by Ben, 30 Dec 2026. No migration.

## What changed

- **Layout** (BT-8). On a phone two buttons sit side by side, the main one on the right. They stack when the words don't fit. Remove has its own line underneath. A single action in a card is full width on a phone. The preview uses the same row.
- **Adding** (BT-7). Dashed for "+ Add funding approval" on a claim, "+ Add treatment plan", "+ Add crisis plan" and "+ Add referral". `AddMenu` is one dashed "+ Add" for a client's funding, which also replaces "Add ›" on the client's page.
- **Wording.** "Add appointment" in the client menu. Sentence case in every heading, list column, menu and PDF heading, checked by a guard.
- **Leaving with something unsaved** (FM-17). One part asks "Discard changes?" for every link, Cancel, the back arrow, the menu and the phone's Back. It replaces five copies of the question, and forms that never asked.
- **Session notes** (DP-12). "+ Add session note" opens a blank note and creates nothing. Its first save creates it, or saving an assessment started from it. An assessment that is cancelled leaves no blank note.
- **Delete draft** (DP-11). One process for all five kinds. It says which version stays in use, and opens it.
- **Full screen** on a session note can't be opened while the note is being saved.

## Removed

The version before this round is `1d260892`.

- The ☰ beside a row of buttons (`more` on `ButtonRow`). The client's ☰ menu stays.
- `createDraftSessionNote`, and the setting that let a page's back arrow ask in its own words.
- The Save and Discard footer on the relationship tree. Nothing had used it since the side panels, so nothing on screen changes.
- "Discard your answers?" on assessments: the one question is used.

## Privacy impact

No new detail is collected, kept, sent or shown. Fewer blank session notes are created. The new note's address holds record ids only. Starting a note checks the practice, the client and the appointment again on the server. Opening a blank note is recorded in the audit log as `session_note.viewed`, because it can show results from before the session.

## Checked

- `lib/session-notes/start-note.db.selftest.ts` runs the real saves and deletes on a database in memory: once only when a save is repeated, one note for each appointment, nobody else's client, a refused assessment, and which version opens after a delete.
- `components/shared/leaving/leaving.dom.selftest.tsx` presses links, Cancel and Back.
- New guards with planted faults and no page exceptions: `leaving-guard` (7) and `heading-case-guard` (8). `button-guard` also fails a blue add and a third button. One named exception: "Create organisation" in the professional form, which goes when there is one picker.
- The button rows drawn in Chrome at 320, 390 and 700 px.

## BT.2.1: after the separate review

The review found these. Each is fixed in the shared part.

- After Edit on a finalised note, the first save didn't open the new draft, so the new words looked lost. The move now waits for the browser's Back to finish.
- On a computer, tapping a row of a list left without asking. A row's link also opened its page twice.
- After a few saves, Back had to be pressed more than once, and Discard could stay on the page.
- An assessment that couldn't be saved said "You've been signed out" when the message had the word "session" in it.
- `leaving-guard` missed four ways to leave. Now only `usePageMove` opens a page from code. 18 files use it, and the guard has 14 planted faults.

Found while checking the fixes in the whole app: the blank session note crashed instead of opening, because lists couldn't be drawn on that kind of page. Fixed in the list's shared rule, and `record-list-guard` now checks every page a list is given.

Checked in Chrome with the whole app running on made-up data, a real database and the real router, at 390 and 1200 px: saving, Back, Discard, rows, new notes, assessments from a blank note, drafts deleted, forms. 75 pages opened with no crash and nothing scrolling sideways. Not checked: Safari, an iPhone, sending, and stored PDFs.

## BT.2.2: no floating buttons on a page

Agreed by Ben, 30 Dec 2026, during his phone test. BT-14 is the one rule; PG-5, FM-14 and PH-5 point to it.

- Start assessment, opened with an assessment chosen: its button sits straight under the chosen one. Removed: the bar fixed to the bottom of that page, the only one in the app.
- Side panels and the full-size view keep their strip.
- New guard `floating-guard`, with 8 planted faults and no page exceptions.
- Privacy: no change.
