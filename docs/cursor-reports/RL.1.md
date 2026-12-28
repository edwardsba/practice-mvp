# Round RL.1: one layout for every result, and one way to show scores

Branch `test/rl1-results-layout` from `main` at `c0d6b54e2cb6d4675a7a90822f0a64c9d1297206`. Pushed only. No pull request. Not merged. No migration. No shared-database writes. Made-up names and answers only.

- **Built by:** Claude (Cursor was at its usage limit). Reviewed by a separate agent that didn't see the build.
- **Started:** Mon 28 Dec 2026, 8:35 pm AEDT
- **Pushed:** Mon 28 Dec 2026, 9:04 pm AEDT

## 1. What changed

- **One results page.** `app/clients/[client_id]/results/[result_id]/page.tsx` went from six layouts to one. `lib/assessments/load-result-page.ts` loads any result. `lib/assessments/result-summaries.ts` says what each assessment shows. Neither the page nor the loader tests a code or template.
- **Summaries.** `lib/assessments/scored-summaries.ts` reads the stored scores. `lib/sage-sr/result-content.ts` shapes the three SAGE-SR reports.
- **Whose questions (AS-10).** `lib/assessments/element-scope.ts`. See section 2.
- **Headings.** `AnswerSections` and practitioner forms draw each subheading as a `CardGroup`.
- **Scores.** `formatScore`, `ScoreTable`, `drawScoreTable`, and the tables' words in `lib/score-table/`. The session note page uses `RecordList`.
- **Deleted:** `assessment-result-score-tables.tsx`, `shared-practitioner-result.tsx`, three session note tables, two report tables, two `drawTable` functions, `usesSharedResultsLayout`.

## 2. Queries fixed for AS-10

| Place | Before |
| --- | --- |
| `lib/assessments/load-form-definition.ts` | Every client's targets on a BTP result. Fixed at the loader; the results page names its own instance |
| `lib/assessments/max-score.ts` | Added up every client's targets |
| `lib/assessments/load-client-questionnaire.ts` | By-definition branch |
| `lib/assessments/load-sendable-assessments.ts` | Count |
| `lib/actions/assessment-definitions.ts` | Settings: the count, the list and its options |
| `app/clients/[client_id]/assessments/start/page.tsx` | Count. BTP keeps its greyed row |
| `app/api/assessments/submit/route.ts` | Was right; now uses the shared rule |

Settings now says "Written for each client" for BTP, not 91 questions.

## 3. Maximums, checked against each scoring file

| Assessment | Maximum | Assessment | Maximum |
| --- | --- | --- | --- |
| PHQ-9 | 27 | ASQ | 5 |
| GAD-7 | 21 | ASRM | 20 |
| PHQ-15 | 30 | ASSIST | 39 |
| PCL-5 | 80 | DES-B | 32 |
| PC-PTSD-5 | 5 (was 6) | SCI | 32 |
| Five anxiety scales | 40 each | PSF | 10 each way |

DASS-21, Level 1, both ASRS parts, the Selector, Substance Use and PID-5 store no total, so none is shown.

## 4. Checks

- **Drawn** at 320, 375, 700 and 1200 px: 14 kinds of result, the session note lists, both documents and a practitioner form. Found and fixed: a long alert chip ran off a phone; report tables were 8 px too wide at 320 px.
- **Measured:** nothing is wider than its card. Only the Stressors comparison scrolls sideways. A made-up 136-letter word still makes a `RecordList` table scroll inside its own area, as on every other list.
- **PDFs** before and after: the report is the same. The session note has the report's thinner lines and `14 / 27`.
- **Checked on the final code:** type check, `npm run test:guards`, build, every self-test except `tom-example-db`, eslint 21 errors and 54 warnings (`main`: 21 and 55). The build used a local font, because this workspace can't reach Google Fonts.
- **Not checked here:** real saved results behind a sign-in. That is Ben's phone test.

## 5. Planted faults, all caught

A branch on a code, a branch on a template, a table, its own card, a branch in the loader; five ways of joining a score by hand; a second PDF table; a question loader, count, join and option list that don't say whose.

## 6. Choices made

- A table with no rows shows its grey line with no headings, as the behavioural targets already did.
- Empty Summary lines are left out, except the SAGE-SR completion lines, which say "Not recorded".
- Sentences in reports, and the stored feedback words, keep `14/27`.
- PSF answers show the words chosen, like every other questionnaire, and no longer each answer's number.

## 7. Please check

- **PID-5 "elevated" isn't shown, though the design had it.** `lib/assessments/pid5-fbf.ts` compares raw sums (each facet 0 to 12) with cut-offs that look like they were published for averages (each facet 0 to 3). If so, almost everyone is marked elevated. Scoring wasn't changed. Added to Known gaps.
- A SAGE-SR Core import with only the Response Report has one section, so its Answers card is open and long.
- ASRS section titles are stored in small letters ("inattention"). They show as stored.

## 8. After the separate review

No fault in what the page shows, and no way found for a result to show another client's or practice's data. Fixed:

- **The guards had holes.** The question guard passed any query that mentioned a question's id, so removing the rule from `max-score.ts` wasn't caught. It now reads the query's own conditions. The results, score and PDF guards missed a copied code, a look-up by template, a test on the name, a styled line, a score split over lines, a score joined from a list, and tables drawn with `map` or `rect`. All are now planted and caught.
- **The assessments list** no longer changes the first letter of a severity.
- **SAGE-SR Personality** keeps the caution about its ICD-10 codes, with or without the answers.
- **ASSIST in the older report PDF** showed even when the report left it out (a fault on `main` too). One place now decides for the screen and both PDFs, which also removes an empty "Assessment Data" heading.
- **Behavioural targets** never show a total, whatever the settings say.

## 9. From Ben's phone test (RL.1.2, 29 Dec)

- **Fault:** the client panel at the top of a result had less space, smaller corners and no white background, because it used the small card meant for lists.
- **Fixed in the shared parts.** The assessment details card is now a `SectionCard`, on results and on practitioner forms. The one-section practitioner form (MSE) used a hand-built box and is now a `SectionCard` too.
- **Same problem elsewhere:** question, section, subheading and entry cards on assessment and client forms were built by hand in 7 places, most with smaller corners and no shadow. All are now `FormCard`. The look is written once in `lib/ui/panel-look.ts`.
- **Guards:** a `RecordCard` outside a list now fails (planted). Seven exceptions to the section card guard were removed.
- **Checked** at 320, 375, 700 and 1200 px: same space, corners, background and shadow on every panel. Tapping anywhere on the details card, or pressing Enter, opens the date panel. Closing it returns focus to the card.
- **Card corner buttons:** "Edit / Create new version" wrapped to two lines and spilled out of its 28 px button. The shared corner look now keeps words on one line, and a new guard (`lib/ui/card-corner-words.selftest.ts`, two plants) fails any label over 20 characters. The session note's button says "New version".
- **Session note:** the crisis plan and treatment plan were plain links beside lists. Both are now in the shared `RecordList`.
- **Data:** 72 behavioural target questions saved before the wording changed began with the instructions. With Ben's go ahead (29 Dec) each now holds only its target. All 91 match the target saved with them; answers and scores weren't touched.

## 10. After the second separate review (RL.1.3)

No must-fix faults. Fixed:

- A lone tick on a client form would have lost focus when its answer turned it into a panel. No form does this today. `FormCard` now has `flat`, so the question is never rebuilt (DOM test added).
- The guards now stop `FormCard` and the panel look being used outside forms and the shared cards, and stop a second control inside a card that opens something. The corner words guard also reads renamed parts, constants, templates and split words. All planted.
- Session note: the treatment plan's date says "Created" again and is left out when there is none; the empty wording for both plans comes from the shared words.
