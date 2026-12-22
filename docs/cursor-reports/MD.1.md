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

