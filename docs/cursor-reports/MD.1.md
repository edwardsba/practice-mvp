# Round MD.1 — one prescribing doctor

Branch: `test/md1-prescriber` from `main` at `d93bf238c64183164c1d1a0dfd03d833dfda6e97`. `main` had not moved. Migration **0117** is written and not run. Not merged to `main`.

## 1. What changed

- **Saved record.** `MedicationSupervisionRecord` is `{ takingMedication, supervisingProfessionalId: string | null }`. `sanitizeMedicationSupervision` reads the new key, and still reads the old list. One old id becomes that id. More than one old id keeps the first that is still one of the client's professionals when that list is passed in; otherwise the first id. It never fails. Writers store the new key only.
- **Readers and writers of the old list, all updated:**
  - `lib/client-background/types.ts` — the one type and the empty record
  - `lib/client-background/medication.ts` — sanitiser, Medication line (`Yes · prescribed by …`), treatment-plan pre-fill from the one doctor
  - `lib/client-background/medication.selftest.ts` — old shape none / one / two, new shape
  - `lib/client-background/mutations.ts` — save writes one id
  - `lib/client-background/load.ts` — load sanitises with the client's professional ids
  - `lib/medical-contacts/load.ts` — load sanitises with the client's professional ids
  - `lib/medical-contacts/mutations.ts` — cannot remove the prescribing doctor
  - `lib/medical-contacts/rules.ts` and `rules.selftest.ts` — Supervises line
  - `components/medical-contacts/treating-professionals.tsx` and its selftest — one prescribing-doctor card
  - `components/client-background/medical-supervision-panel.tsx` — one `SingleChoiceField`, label from `PRESCRIBING_DOCTOR_ROLE`
  - `lib/assessments/intake-apply.ts` and selftest — No clears the doctor; writes the new key only
  - `lib/actions/intake-link.ts` — linking sets the one doctor; a different doctor already recorded returns the replace question
  - Treatment plan new / view / edit pages and `lib/treatment-plans/generate-pdf.ts` — load the one id. A plan that already has `medicationSupervisionJson` keeps that stored text
  - Selftests that built the old record: `background-page-model.selftest.ts`, `section-form-panel.selftest.ts`
  - `db/schema/20-client-background.ts` — comment
- **Medication form.** "Currently taking any medication?" is unchanged. Yes shows one `SingleChoiceField` of the client's professionals, as rows. Tapping another replaces the first. It can be left blank. "+ Add professional" still adds the person and selects them. No clears the prescribing doctor.
- **Intake.** Shared `maxItems` on list settings. At the limit the add button is hidden, `startAdd` refuses, and `validateAnswers` refuses more filled cards. A limit of one opens with its one card, heading has no number, and Remove can clear it. `in_prescribers` has `maxItems: 1`. Question, fields, labels and help are unchanged. Other lists are unchanged. An old answer with two prescribers is still shown in full.
- **Linking.** `planIntakePrescriberLink` and the shared `ConfirmDialog`. Title "Replace the prescribing doctor?". Text names the current and new doctor. Buttons Replace and Cancel. The server asks before creating the contact or changing the record, unless `replacePrescriber` is true. The replaced person stays a professional. Each old prescriber line still has its own Link, with the same check. Audit stays `intake_item.linked` with record ids and no names.
- **Migration 0117.** Part 1 stops, changing nothing, if any `supervisingProfessionalIds` array has more than one id. Otherwise it adds `supervisingProfessionalId` and leaves the old key. Safe to run twice: a record that already has the new key is left alone. Part 2 writes `in_prescribers` `list_config_json` to match the code definition.
- **Guide.** DT-6 one prescribing doctor; FM-1 and CP-7 `maxItems`; AT-16 intake prescriber list; Appendix A FM-12 wording; change log row. Sections 13 to 16 had no "supervising professional(s)" text to change.
- **Guard.** `lib/client-background/prescribing-doctor-guard.selftest.ts`, added to `npm run test:guards`. The old key may appear only in the sanitiser and its test.

## 2. Completeness check

Searched `app/`, `components/`, `lib/`, `db/schema/` for `supervisingProfessionalIds`, `supervised by`, and `Supervising professional`.

- Code outside the sanitiser and its test no longer uses the old key.
- Left alone, out of scope: History medication "Prescribed or supervised by", Background Report prose "supervised by" for a named medicine, treatment-plan line "Medication supervised", and the unused helper that joins history prescriber names. Those are not the central medication record.
- Migration 0098 and 0117 mention the old key, as SQL must.
- `npx tsc --noEmit` found no remaining old-shape records.

## 3. Choices and assumptions

- Over the limit, the server uses the existing message "Invalid option selected." No new error sentence was added.
- The replace dialog uses each doctor's stored display name (title, first name, last name), the same names already shown on the Link line. PN-5 prefers a first name; the prompt's example used "Dr A" / "Dr B".
- The form label is `PRESCRIBING_DOCTOR_ROLE` so the words stay "Prescribing doctor" and the details guard still sees that role only in the shared professionals component.
- `in_prescribers` keeps `startEmpty: true` in the definition. The shared list opens the one card when `maxItems` is 1.
- Linking still sets `takingMedication` to yes when it was empty, as before.
- New saves write only the new key. Until this merges, `main` still reads the old key. A save from this branch on the shared database would drop the old key. Preview should not write client records until merge, or Claude should treat that as a known window.
- Two old ids with no professional list keep the first id. Loaders that can see the client's contacts pass those ids.

## 4. Anything unsure

- Whether Preview will save a medication record before merge. If it does, Production on `main` would no longer see the old key.
- The over-limit message. Claude may want Ben to choose other words.
- The live intake form reads `list_config_json` from the database. Until 0117 is applied, the intake card still follows the old config. The code definition and the selftests already use `maxItems: 1`.

## 5. Checks run, with results

- `npx tsc --noEmit` — pass
- `npm run test:guards` — pass, including the new prescribing-doctor guard, page-registry guard, and status-colours guard
- `npm run build` — pass
- Every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts` — 151 files, all pass
- `npx eslint .` — 23 errors, 69 warnings
- Phone width: the signed-in app could not be opened (no database URL, no login). A 375 px Chrome render of the shared medication rows, the intake prescriber card (heading "Person", no add button, fields and "If you know it"), and the replace wording fitted the width. The live interview form, the live intake link, and the real `ConfirmDialog` portal were not opened. Screenshots stayed in `/tmp` and were not committed.

## 6. Noticed outside the round

- History medication still says "Prescribed or supervised by".
- Background Report prose still says "supervised by" for a named medicine and its prescriber.
- Treatment plans still say "Medication supervised".
- Clean-up, after this merges and `main` no longer reads the old key: remove `supervisingProfessionalIds` from saved `medication_json`.
- The unused helper `medicationSupervisionFromAssignments` still joins several history prescriber names. It is not the central record.

## Clean-up list

- After merge: drop `supervisingProfessionalIds` from `client_backgrounds.medication_json`. The sanitiser can then stop reading the old list.

# MD.1.1 — one shared client answer line

Continued on `test/md1-prescriber` at `62c5d416081efd776d0d986fcd123e770c0b6c0f`. The branch had not moved. No migration. No database writes. Not merged to `main`.

## 1. What changed

- **Colour rule.** `lib/client-background/client-answer-colour.ts` is the only place that chooses a client-answer colour. Waiting and information-only are purple. Matches and settled decisions are green. Different is yellow. Skipped or in person is yellow on a Yes / No line until recorded, then green, and grey on other lines.
- **Shared line.** `ClientAnswerLine` in `components/client-background/client-answer-line.tsx` draws the text at 14 px and the actions. It takes state, text and actions only. Use, Use client's, Keep, Link, tick, cross and Undo keep their labels, tap size and aria-labels.
- **Callers now use that line:** `FormClientAnswerLine`, interview section rows (including the information line), `InterviewClientEntryRow`, `IntakeLinkLines`, demographics forms, history screening suggestions, and the relationship-status form. The old `ClientAnswer` is removed.
- **Yes / No lines** keep their layout. `ynLineModel` and `ynLineFromRowClient` take their tone from the same colour function. `InterviewYnLine` still draws the buttons.
- **Link lines.** Waiting stays purple, "· new from the client", with Link and ✗. Linked is green, "· Added", with Undo. ✗ is green, "· Not added", with Undo. A detail that already matches is shown, green, "· Already recorded", with no buttons. Those lines do not count toward the section's link count. Link, ✗ and Undo save the same decisions as before.
- **Dividing lines.** Interview and Background sections 2, 3 and 4 put client lines, cards and detail lines in one `DetailStack`. Dividers sit only between detail lines that have no client line between them. Sections 1 and 5–10, and the interview stressors rows, no longer wrap client lines in `divide-y`.
- **Guide.** IV-3 colour table; FM-9 and FM-10 point at it; FM-10 already-recorded wording; CL-2 purple and green; DP-6; GU-9 Client answer line; change log row.
- **Guard.** `lib/ui/client-answer-line-guard.selftest.ts`, in `npm run test:guards`, with no page exceptions.

## 2. Completeness check

Searched for `statusColours.client`, the client button classes, `Client:`, `ClientAnswer`, and `divide-y`.

- Client colour classes remain only on the shared line (and their definitions).
- `divide-y` lists found, and what happened:
  - Interview / Background sections 1–10 and stressors rows: client lines were inside `divide-y`. Fixed.
  - Sections 2 and 4: Link lines and treating-professional cards were inside `divide-y`, which put a line on the Main GP card. Fixed.
  - Section 3 emergency cards were not in `divide-y`. They now sit in the same `DetailStack`.
  - `DetailList` keeps `divide-y` for detail lines only. Cards and client lines are not inside it.
  - Left alone: Background page current-stressors summary list, dashboard list, and Start assessment lists. Those lists hold text rows, not cards or client lines.

## 3. Choices and assumptions

- Already recorded uses the history words "Already recorded". Linked and not added use "Added" and "Not added".
- A form caller that knows the recorded value marks a match green, an empty record purple, and a different record yellow.
- Who lives with you, and the history medication answers with nothing to compare, are information-only purple lines.
- The relationship-status "Other" field still shows the client's words as the field hint. That hint is not a client answer line.
- Detail lines that follow a client line have no divider above them, so a divider never sits on a client line.

## 4. Anything unsure

- The live interview, with a real intake and self-report, could not be opened here. Claude should check sections 1–10, the Personal details form, and the Background page on a phone.
- Possible-match tree lines still use their own Use client's / Keep / Add as new person controls. They were not one of the listed line pieces. Say if they should move onto `ClientAnswerLine` in a later round.

## 5. Checks run, with results

- `npx tsc --noEmit` — pass
- `npm run test:guards` — pass, including the new client-answer-line guard
- Every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts` — 154 files, all pass
- `npx eslint .` — 23 errors, 69 warnings
- Phone width: the signed-in app could not be opened (no database, no login). Chrome renders at 375 px and 320 px of the shared Link lines (waiting, Added, Not added, Already recorded, a long name), a matching line, a different line, and section 4 with no professionals. Long names wrapped. Nothing ran off. The Main GP card had no dividing line on it. The live interview sections 1–10, the Personal details form, and the Background page were not opened.

## 6. Noticed outside the round

- Possible-match lines on the trees are still drawn separately from `ClientAnswerLine`.
- `clientSuggestionRowClass` is no longer used by a screen.

## Privacy impact

None. No new field, and nothing new is saved. Already-recorded lines show a name the practitioner can already see on the client's record.

# MD.1.2 — make the client answer rule impossible to break

Continued on `test/md1-prescriber` at `2d5e3f17c194709abdc3de1cf4471e827f8abd9a`. The branch had not moved. No migration. No database writes. Not merged to `main`.

## 1. What changed

- **One box.** `ClientAnswerBox` in `components/client-background/client-answer-line.tsx` takes a state and its contents, and gets the colour from `clientAnswerColour`. It takes no colour, class, style or size. `ClientAnswerLine`, `InterviewYnLine` and `InterviewRelationshipLine` all use it. Yes / No button outlines come from the state through `clientYesNoButtonClass` in the same file.
- **Models return a state.** `interview-yn-line.ts`, `interview-section-5.ts` and `interview-history-entries.ts` no longer return `tone`. `YnLineTone` and `HistoryEntryTone` are gone.
- **Words in one place.** `"Client: "`, `"Client skipped"` and `"Client: in person"` are written only in `lib/client-background/client-answer-colour.ts`. Lines and models call `clientAnswerText` and the two constants. The words are unchanged.
- **One rows list.** `InterviewSectionRowsList` owns the gaps and the dividing lines. A line sits only between two detail lines. `ruleAbove` and the page's `rowHasClientLine` are gone. Sections 1, 2 and 5–10, the stressors rows, and the Background page use the list, with the spacing sections 5–10 already had. `DetailStack` still separates groups only.
- **Guard.** `lib/ui/client-answer-line-guard.selftest.ts` reads the code with the TypeScript parser. It has no page exceptions, and a file is not skipped because it also uses the shared line.
- **Guide.** IV-3, GU-9 (section rows list), GU-10 (every guard is tested on the fault it was written for), change log row.
- **Colour proof.** `lib/client-background/client-answer-colour-keep.selftest.ts` compares each Yes / No, relationship and history case with the colour captured before the models changed.

## 2. Completeness check

Searched the client-background folders for `statusColours[`, `statusColours.client`, `statusColours.done`, the client button classes, `"Client: "`, `"Client skipped"`, `"Client: in person"`, `tone`, `divide-y` and `border-t`. Also searched the whole app for `divide-y` in files that use `RecordCard`, `RecordCardList`, `TreatingProfessionals`, `EmergencyContacts`, `ClientAnswerLine` or `InterviewSectionRowsList`.

- Hand-made coloured boxes in the Yes / No line, the relationship line and the intake lines: fixed. The intake lines already used the shared line; the guard now sees a lookup such as `statusColours[item.decided ? "done" : "client"]`.
- `"Client: "` strings in the guarded folders: moved to the one place. Comments may still mention the words. The guard reads strings and JSX, not comments.
- Section 2 rows sat in `DetailStack`, so they had 16 px more between them than the other sections. They now use the shared list.
- Left alone: `DetailList` still uses `divide-y` for detail lines. It does not use the named card or client-line parts. The Background page stressors summary, the dashboard list and the Start assessment lists still use `divide-y` for text rows.

## 3. Choices and assumptions

- History already-recorded is `matches`. Ticked and crossed are `settled`. Both stay green.
- Relationship comparison lines that were green use `settled`. Yellow Yes / No mismatches use `different`. Skipped and in person on those lines stay yellow, as `skipped_yes_no` and `in_person_yes_no`.
- `ynLineModel` still uses `skipped_yes_no` for in person, blank, not sure, not asked and no self-report. That is the state it used before. The row helper still uses `in_person_yes_no` for an in-person row. Both are yellow until recorded.
- Chip selftests in `lib/client-background/` compared a confirmed section chip with `statusColours.done.chip`. That green is the section chip, not a client answer line. The product chip colour is still chosen in `lib/section-status.ts`, outside the guarded folders. The selftests now compare with `doneChipClass`, exported from `lib/ui/status-colours.ts`, so the guard needs no exception. Nothing in the guarded folders needed green for a client line.
- The Yes / No guard still stops the skipped and in-person words being written by hand. It now allows those words in `client-answer-colour.ts`, and it skips this round's guard file, which names the words only so it can test them.
- Tree bar `color` and Confirm dialog `tone` are not client-line colour props. The guard flags a `tone` property, and a `tone` prop on a client line.

## 4. Anything unsure

- The live interview and the Background page could not be opened here. Claude should check sections 1–10 and the Background page on a phone, including the divider between two detail lines and the missing divider next to a client line.
- `doneChipClass` is a new export. It is the same chip class the selftests already compared with.

## 5. Checks run, with results

- `npx tsc --noEmit` — pass
- `npm run test:guards` — pass
- Every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts` — 155 files, all pass
- `npx eslint .` — 23 errors, 69 warnings
- Phone width: the signed-in app could not be opened (no database, no login). Chrome renders at 375 px and 320 px of the shared rows list, repeated for sections 1, 2, 5–10, stressors and the Background page, with no client answer, a match, a new answer, a different answer, skipped and in person. The same list was used for each, so the gaps matched. A divider sat between the two detail lines and not next to a client line. Long lines wrapped. Nothing ran off. The live pages were not opened.

Broken examples, and the message the guard gave:

- Dynamic lookup, the original intake fault: `components/client-background/broken-example.tsx: statusColours lookup is not a fixed name`
- Hand-made `"Client: "` line in a file that also uses the shared line: `components/client-background/broken-example.tsx: "Client: " outside the one place`
- Section rows inside `divide-y`: `components/client-background/broken-example.tsx: divide-y or border-t on section rows outside the shared list`
- Cards inside `divide-y`: `components/example.tsx: divide-y in a file that uses cards or client lines`
- A correct example passed.

## 6. Noticed outside the round

- Possible-match tree lines still use their own controls, as noted in MD.1.1.
- `ynLineModel` and `ynLineFromRowClient` still use different state names for an in-person answer. The colour is the same yellow.

# MD.1.3 — Undo puts things back

Continued on `test/md1-prescriber` at `3cef11930e5462756662ff5c63972fc7667b20e4`. The branch had not moved. No migration. No database writes. Not merged to `main`.

## 1. What changed

- **What Link stores.** A Link decision now keeps `restore` beside `recordId`: previous prescribing doctor and `takingMedication`, previous Main GP, whether Link created the contact, the claim it created, or the previous plan manager. Ids and simple values only. Older decisions still load.
- **Link and the decision** are saved in one transaction. If the decision cannot be saved, the contact, medication, or claim change rolls back.
- **One Undo.** `undoClientDecision` reads the stored decision and the database. Link lines and history entries both use it. The pure plan is `planClientDecisionUndo`.
- **Later changes stay.** Undo restores a value only if it is still what Link set. A contact Link created is removed only if nothing else uses it, using the existing medical-contact checks, and not if notes were added or it is still Main. An insurer or health-fund claim is removed with the existing claim-delete check. If something is attached, the line stays Added and shows that check's message.
- **Old links.** A link saved before this round stays green, Added, with no Undo button. Cross lines and history entries keep Undo.
- **Errors.** The Link line now shows the Undo error, including "Could not undo this choice."
- **Types.** `setClientDecision` can store `used` with a saved record only when `restore` is also given.
- **Guide and guard.** FM-10, GU-9, change log, and `lib/ui/client-decision-undo-guard.selftest.ts`.

## 2. Completeness check

Searched the app for Undo, `clearClientDecision`, and `setClientDecision`.

Other Undo buttons:

- Link line Undo in interview sections 2 and 4. It now puts the Link change back.
- History entry Undo. A tick still removes the issue the tick created, after the existing "You've added more to this issue…" question. A cross still clears the decision, because a cross saved no record.
- No other Undo button was found.

## 3. Choices and assumptions

- A second Link of the same contact records that the contact was created by a Link, so undoing either line first leaves the contact until both lines are undone.
- If the previous prescribing doctor is no longer one of the client's professionals, the prescribing doctor is left empty.
- Claim delete uses the same check and the same soft delete as Delete on the claim page. The claim page still redirects afterwards.
- History Undo still deletes the issue through the existing delete, then clears the decision. Those two steps are the same order as before.

## 4. Anything unsure

- The live interview could not be opened here. Claude should Link a prescribing doctor, Undo, and check the previous doctor, the Medication line, and the section count.
- History issue delete and the decision clear are still two steps, as they were. If the clear failed after the issue was deleted, the line could stay Added. Say if those two steps should become one transaction.

## 5. Checks run, with results

- `npx tsc --noEmit` — pass
- `npm run test:guards` — pass, including the Undo guard
- Every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts` — 157 files, all pass
- `npx eslint .` — 23 errors, 69 warnings
- Phone width: the signed-in app could not be opened (no database, no login). Chrome renders at 375 px and 320 px of an Added line with no Undo button. The long name wrapped. There was no Undo button. The live Link and Undo flow was not opened.

Broken examples, and the guard message:

- Clearing a decision outside the shared Undo: `lib/actions/broken.ts: clears a client decision outside the shared Undo`
- A page drawing its own Undo button: `components/broken-undo.tsx: page draws its own Undo button`

## 6. Noticed outside the round

- `decideHistoryEntry` still writes `client_answer_kept` when a cross is undone. That was already the case.

## Privacy impact

The decision now stores record ids and simple values (`takingMedication`, whether Link created the contact). No names. Nothing new is shown. Undo writes an audit event with the field key and no names.

# MD.1.4 — finish the shared Undo

Continued on `test/md1-prescriber` at `9de4032698c3cacd69c157a18ded8d74ac8f8b93`. The branch had not moved. No migration. No database writes. Not merged to `main`.

## 1. What changed

- **Claim changed since Link is kept.** Link now stores the claim values it wrote: type, organisation, reference number, start, end, and plan management. Undo deletes the claim only when those values are still the same. The existing in-use check still runs first. A typed reference number and start date stay, and the decision is cleared.
- **Link no longer skips its error.** The three Link transactions are awaited. A missing interview returns "There is no background interview in progress."
- **Two Undo taps.** Undo locks the interview row and reads the decision inside the transaction. The second tap finds nothing to do. The Link Undo button is disabled while Undo runs.
- **Every Undo writes an audit event,** including Undo of a history cross. The event stores ids only, not the field key.
- **History tick Undo** deletes the issue and clears the decision in one transaction.
- **A later Undo clears the previous error** on the Link lines.
- **One delete path.** Undo calls `deleteClaimRecord` and `deleteMedicalContact`, each with the open transaction. Reads and writes inside that transaction go through it.
- **One list.** `undoableLineKinds` holds what each line stores, how Link or ✓ changes the record, and how Undo puts it back. `planClientDecisionUndo` looks the kind up on that list.
- **Round-trip test** starts, Links, Undoes, and compares an in-memory record for every kind, from three starting points, and checks that a later change is kept. Two broken kinds are reported.
- **Saved-record decisions** use `setSavedClientDecision`, which always needs the restore details. `setClientDecision` stores choice and time only.
- **Guide and guard.** FM-10, GU-9, change log. The guard also catches `{"Undo"}`, `clearClientDecision` imported under another name, and a function that saves a linked record and stores a used decision without restore details.

## 2. Completeness check

Searched for `return db.transaction`, `clearClientDecision`, `setClientDecision`, `deleteClaimRecord`, Undo, and the history audit skip.

- Link's three transactions are awaited. `lib/medical-contacts/mutations.ts` still returns two transactions without `await`. Those are outside this round.
- `clearClientDecision` is called only from the shared Undo.
- History tick still creates the issue, then saves the decision. Undo of that tick is now one transaction. The tick itself was left as it was.
- `decideHistoryEntry` still writes `client_answer_kept` when a cross is undone, and the shared Undo now also writes the Undo event. Left the extra event; it was already there.

## 3. Choices and assumptions

- Later claim changes are found by comparing the stored written values, not by a clock.
- An older claim link with no written values cannot be undone, the same as other links with nothing stored to go back to.
- The claims page still deletes through the same function with no transaction, so that path is unchanged.
- The guard checks each function, not the whole file. `mutations.ts` both creates history issues and records client-field decisions that saved no linked record. A file-wide check would have reported those client-field decisions.
- For history, a later change in the round-trip test is something else added after the tick. Undo still removes the issue the tick created, which is the current server rule. Extra detail on that issue is still the existing confirm question.
- Soft-deleted claims are left out when the round-trip test compares the living record, because Undo soft-deletes a claim the same way Delete does.

## 4. Anything unsure

- The live interview could not be opened here. Claude should Link a health fund, type a reference number and start date, Undo, and check the claim is still there.
- Row locking was not run against a database here. Claude should tap Undo twice quickly and check one audit event.
- Claim links saved in MD.1.3 have no written values, so they have no Undo. Say if those should keep the old delete-if-unused rule.

## 5. Checks run, with results

- `npx tsc --noEmit` — pass
- `npm run test:guards` — pass, including the Undo guard
- Every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts` — 159 files, all pass
- `npx eslint .` — 23 errors, 69 warnings
- Phone width: the signed-in app could not be opened (no database, no login). The live Link and Undo flow was not opened. No new screen wording.

Broken examples, and what was reported:

- Undo that restores nothing: `intake.instance.prescriber.0: recorded did not end as it started`
- Undo that removes a later claim change: `intake.instance.health_fund: a later change was not kept`
- Clearing a decision outside the shared Undo, including under another name
- A page Undo button, including `{"Undo"}`
- A function that inserts a claim and calls `setClientDecision` with `"used"`

## 6. Noticed outside the round

- `lib/medical-contacts/mutations.ts` returns `db.transaction` without `await` in two places.
- History tick still saves the issue and the decision in two steps.
- Undoing a history cross can write both `client_answer_kept` and the Undo audit event.

## Privacy impact

Link now also stores the claim values it wrote, including the insurance reference number, so Undo can tell whether the claim changed. That number is already on the claim. The Undo audit event stores ids only. Nothing new is shown.

# MD.1.5 — Link saves all or nothing

Continued on `test/md1-prescriber` at `65ecba24bc8ce9dd025a60942fba4d9db16f02e4`. The branch had not moved. No migration. No writes to the shared database. Not merged to `main`.

## 1. What changed

- **One shared save.** `lib/client-background/save-client-decision.ts` opens the transaction, locks the interview row, stops if the line already has a decision, does the change, stores the decision with what to put back, and writes the audit event. An error throws, so nothing is saved.
- **Link, ✗, ✓ and history ✗** use that save. `recordDecision` is gone. `createHistoryIssue` can use the open transaction.
- **Messages.** `lib/ui/user-message.ts` has `UserMessage` and `messageForUser`. The shared save and the shared Undo show only wording we wrote. Anything else shows the existing fallback.
- **History cross Undo** no longer writes `client_answer_kept`. Undo writes its own event.
- **Real-code test.** `lib/testing/real-db.ts` and `lib/client-background/client-decision-undo.db.selftest.ts` were added as written. The test was extended for history ✓, no interview, two taps, and ✗ then Undo. It is in `npm run test:guards`.
- **Removed** the imitation round-trip test, the source-word test, and the in-memory Link and Undo copy on `undoableLineKinds`.
- **Guard.** A saved-record decision stored outside the shared save is reported. App code importing the test database is reported. Both have a broken example.
- **Accept all.** `finishAcceptHistoryYnSection` is a pure function with no database, so it cannot open the shared save. The Accept all caller saves each new entry through the shared save, then `finishAcceptHistoryYnSection` only confirms. The section 8 selftest now puts the decision on the answers before that confirm.
- **Guide.** FM-10, GU-9, GU-10, change log.

## 2. Completeness check

Searched for `recordDecision`, `setSavedClientDecision`, `return db.transaction`, and `client_answer_kept`.

- `setSavedClientDecision` is called only from the shared save.
- History tick and Accept all create the issue inside the shared save.
- Client-field Use and Keep still call `setClientDecision`. Those choices do not save a linked record. Left for now.
- `lib/medical-contacts/mutations.ts` still returns two transactions without `await`. Outside this round.

## 3. Choices and assumptions

- A second tap on a line that already has a decision does nothing and shows no error.
- The shared save audit event stores the record id, not the field key.
- Accept all still confirms the section in a later write, after each entry has been saved.
- The two files from the prompt were added unchanged. The history checks were appended after the existing checks.

## 4. Anything unsure

- The live interview could not be opened here.
- Skipping the interview lock did not fail the real-code test. The test database runs one transaction at a time, so the second tap still saw the first decision. Claude should check two quick taps on a real database.
- Accept all still writes the section confirm after the entry saves. If that confirm fails, the entries stay saved.

## 5. Checks run, with results

- `npx tsc --noEmit` — pass
- `npm run test:guards` — pass, including the real-code test
- Every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts` — 158 files, all pass
- `npx eslint .` — 23 errors, 69 warnings
- Phone width: the signed-in app could not be opened (no database, no login). No new screen wording.

Deliberate breaks, then put back:

- Undo skips the doctor: `prescriber.0, recorded: Undo puts it back` — prescribing stayed `New` instead of `Old`
- Link does the change, then returns "There is no background interview in progress." instead of throwing: `gp: no interview, nothing saved` — the new GP contact was saved
- ✓ skips the lock: the test still passed. The test database does not run two transactions at once.

## 6. Noticed outside the round

- Client-field decisions are still stored outside the shared save.
- `lib/medical-contacts/mutations.ts` returns `db.transaction` without `await` in two places.

## Privacy impact

No new field. A failed save no longer shows database text, which can include query values. The test database holds only made-up names. Nothing new is shown.

