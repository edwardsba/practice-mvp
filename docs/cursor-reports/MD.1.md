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
