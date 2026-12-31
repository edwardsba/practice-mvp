# AP.1: the Add assessment process

Built by Claude on `test/ap-1`, from `main` at `3e42190d`. Design agreed by Ben, 31 Dec 2026. No migration and no change to saved data.

## What changed on the screen

- **+ Add assessment** opens one side panel (AS-7). Tick what you need, then start it now or send it to the client. Before, a menu asked how first, then a full page or an email panel asked which.
- Assessments the client has had before come first, with when they were last done and the score.
- **Send to client** opens the email panel with those already ticked. Nothing is sent until Send is pressed there.
- Start background interview and Start stressors assessment open the panel with theirs ticked.
- **The Assessments list** shows results that have several scores (LS-9): "Depression 14 · Anxiety 14 · Stress 14", or "13 scores". Before, it showed nothing.

- **A sent email** is confirmed by a slim banner across the top that goes after 6 seconds, or with × (MS-7). Every email panel shows it: assessments, communications, the agreement, the welcome email, pre-session questionnaires, plans, reports. The agreement and the welcome email said nothing before.
- The Communications list shows the new email straight away. Before, it needed a reload.

## What was removed (agreed)

- The three-choice menu under + Add assessment.
- The Start assessment page. Its old address opens the panel.
- "Start assessment" in the client page's Actions menu is now "Add assessment".
- "Score:" in front of a score that is words, on the phone list. A number keeps it.
- Send from the Assessments page no longer starts with the treatment plan's usual assessments ticked: only what was ticked in the panel is. Send from the client menu and Communications still does.

- The small grey "Email sent" lines on the client page, Communications, session notes, appointments and the PDF preview. The banner replaces them.

## Behind the scenes

- One loader, `loadClientSendSetup`, works out what the send panel needs for a client. Three pages had their own copy.
- A tick row can have a grey line under its words, and a disabled tick row can no longer be pressed with the keyboard.
- An assessment started over the client page goes back to the client page.

## Privacy impact

No new data is collected. The panel shows one client's own past results to the practitioner who can already see them, loads them only when it is opened, and checks the client belongs to the practice. The address holds a record id and an assessment's code, as the old page's did.

The banner shows the address the email went to for 6 seconds, as the lines it replaces did. It is held in the page only, never stored or logged.

## Known and left alone

- The session note's MSE and LRAMP, and the interview's LRAMP, still start on their own (the next review).
- Several assessments completed by the practitioner one after another needs the Battery page, its own round.

## Found when checking it over

- A post-session feedback form the client had filled in before would have shown as a row that can't be used, with no reason. Fixed.

## Checked

- `components/assessments/add-assessment-panel.dom.selftest.tsx` presses the search, ticks, both buttons, a failed start, a failed load and an unknown client.
- `lib/assessments/load-add-assessment.db.selftest.ts`, on a database in memory: another practice's client isn't found, another client's scores never show, today's session note is used.
- `one-part-guard`: a second way to start, choose or address an assessment, shown planted faults.
