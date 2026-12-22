# Round AR.1 — assessment results show every answer field on its own line

Branch: `test/ar1-answer-fields` from `main` at `022f636083618c212b915f8951f527c6992c92a7`. `main` had not moved. No migration. No database writes. Not merged to `main`.

## 1. What changed

- `lib/assessments/answer-rows.ts`: a `person_list` or `history_list` with entries is a question line with its reference and nothing on the right. Each entry then has one line per field the form asks for. Several entries get a heading (`itemNoun` and the number, or the preset title). One entry has no heading. Blank fields say "Not answered". Fields the form hid for that entry are left out. Field and heading lines have no reference. An empty list still says "Not answered" on the right. `text_list` and `checkbox` stay on the right.
- `components/assessments/answers/answer-sections.tsx`: a question-only line has no value. Entry headings use the existing subheading look and the row's indent. Answer rows use a unique key so several lines from one list can share a section.
- `lib/assessments/form-lists.ts`: `personListConfiguredFields`, `personListFieldsShownForEntry`, `historyListFieldsShown`, `listItemNoun` and `listChoiceLabel`. Results and the form read the same field list. The joined-line formatters stay, because the collapsed cards still use them.
- `components/assessments/form/list-entry-input.tsx`: the editor asks `personListConfiguredFields` and `personListFieldsShownForEntry` which fields to draw. The form look, collapsed cards and saving are unchanged.
- `lib/assessments/answer-rows.selftest.ts`: every field, blanks, one entry, several entries, presets, death-year visibility, history, empty list, retired list, short lists, and the previous references for Intake, Background, LRAMP and Stressors.
- `lib/assessments/form-lists.selftest.ts`: the old joined-line results checks now expect one line per field.
- `lib/assessments/answer-results-guard.selftest.ts`: no allowlist. Fails if the results view uses `RecordCard` or joins an entry's fields into one string. Added to `npm run test:guards`.
- `docs/design-guide.md`: AT-23, DP-6 and DP-7, plus the change-log row.
- `docs/cursor-reports/AR.1.md`: this note.

## 2. Completeness check

Searched `app/`, `components/` and `lib/` for `formatPersonListEntryLine`, `formatHistoryListEntryLine`, `person_list`, `history_list`, `RecordCard` under `components/assessments/answers/`, and joined `" · "` strings in the results builder.

- Results no longer call the joined-line formatters. Those formatters remain for the form's collapsed cards and their selftests.
- `RecordCard` is used by the assessment details card, not by the answer list. Left as it is: DP-6 still names that card.
- Intake is the only current definition with list questions. The builder is shared, so Background, LRAMP and Stressors keep the same references.
- Left alone, as asked: the form, collapsed cards, saved answers, PDFs, emails, and the cards on Client details and Background.

## 3. Choices and assumptions

- Labels, nouns and field order come from the definition already loaded for the result (`labels`, else `DEFAULT_LIST_FIELD_LABELS`; `itemNoun`, else Person / Entry).
- Which fields an entry shows comes from `personListFieldsShownForEntry`, the same helper the form now uses. A living person does not get the death-year line. When the form asks for a death year and the person has passed away, age is left out, matching the form. Preset entries hide relationship, as the form does.
- Choices show their label. `livesWith` shows Yes or No. A ticked `passedAway` shows Yes; an unticked one says "Not answered". A partial history date uses `formatFlexibleDate`. Other history "when" text stays as stored. Phone numbers are not reformatted.
- Field lines use the follow-up indent. When the list question is itself a follow-up, those lines use the deeper indent so they sit under the question.
- Headings are indented one level for a top-level list, and one level further when the list question is a follow-up.
- The form file changed only so it shares the field-visibility helper. That was needed so results do not keep a second copy.

## 4. Anything unsure

- An unticked "Passed away" is shown as "Not answered", because a blank list field uses that wording. Claude may want Yes / No there instead.
- Passed-away age is left out when the form also asks for a death year. The form hides age in that case.
- Phone-width checks used a static render of the shared results view, because this machine has no database or sign-in keys and the round forbids database writes.

## 5. Checks run, with results

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed, including the new answer-results guard
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: 148 passed
- `npx eslint .`: 23 errors, 69 warnings
- `npm run build`: passed
- Phone width: a signed-in intake result could not be opened. A 375 px and a 320 px render of the shared results view, with three contacts, one prescriber and two other professionals, had `scrollWidth` equal to the viewport and no element past the edge. Long names and a long clinic wrapped. Screenshots: `/opt/cursor/artifacts/ar1-intake-375.png` and `/opt/cursor/artifacts/ar1-intake-320.png` (not committed).

## 6. Noticed outside the round

- Collapsed list cards on the form still join an entry onto one line. That was left as asked.
- The assessment details card still uses `RecordCard`. DP-6 still names it.

## Privacy

None. No new field, log, URL or store. The same answers are shown to the same signed-in practitioner, one field per line. Tests and this note use invented sample names only.
