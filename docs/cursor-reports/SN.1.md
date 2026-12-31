# SN.1: the Session note page

Built by Claude on `test/sn-1`, from `main` at `764b799a`. Design agreed by Ben, 31 Dec 2026. No migration.

## What changed on the screen

- The writing box comes first on a phone, grows with its words, and has its buttons straight under it on every screen (DP-14).
- A draft saves itself and says when. The same goes for a SAGE-SR report draft, which uses the same shared part.
- Last session's note is a fold above the box, to read only.
- One Assessments card: MSE, ASQ, LRAMP, PHQ-9, GAD-7 and ASSIST (when the treatment plan asks for it), all on the same kind of row. Tapping one that isn't done opens Add assessment with it ticked, for this note.
- After a positive ASQ with no LRAMP: "The ASQ was positive. Consider an LRAMP."
- Plans and Details cards. Booking opens the Add appointment panel.
- Narrow columns show lists as rows, not squashed tables (LS-10). This is in the shared list, so it applies everywhere.

## What was removed (agreed)

- The separate MSE, LRAMP, Mood, Risk, Treatment plan progress and Status cards. Their facts moved to the three new cards.
- The second ASQ line, "Administer MSE", "Start LRAMP" and "Schedule appointment".
- Edit in the corner of the MSE and LRAMP cards. Edit is on their results pages, one tap away.
- Save draft on a draft. It comes back only if a save fails.

## Behind the scenes

- A PHQ-9 or GAD-7 started from the note now shows on it. Before, only one sent for the appointment did.
- Closing a side panel over a new note could have given it a new id, because both used `id` in the address. The note's is now `note_id`.
- `useUnsaved` can be given a way to save, so leaving saves instead of asking.

## Privacy impact

Nothing new is collected. Last session's note is fetched only when its fold is opened, and that is recorded as reading it (PV-6). Drafts are saved more often, to the same place, with one activity log entry for each sitting as before.

## Known and left alone

- The interview still starts its own LRAMP.
- A note's date and time can't be changed. Not part of this design.
