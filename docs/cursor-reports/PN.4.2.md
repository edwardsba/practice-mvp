# Round PN.4.2 — card summaries come back

Branch `test/pn4-edit-client` from `f4e967060476dd8205c6bde6f46af7ed6cce41b2`. `main` is still `f72268768581a4d27b05e7317de68004a2686350`. Pushed only. No pull request. Not merged. No migration. No shared-database writes.

## 1. What changed

- `components/shared/section-card/folding-card.tsx` — the title is `flex: 0 1 auto` (its words' width, wrapping between words only when the row is too narrow). The summary is `flex: 1 1 0`, `min-width: 0`, one line, right-aligned, ending in "…". The summary measures its own room (`@container`) and isn't drawn under 4rem (64 px). With no summary drawn (open, Not asked, or none), the title fills the row as on `main`, so the arrow and progress chip stay on the right. Badge, chip and arrow keep `shrink-0`. `data-fold-title` and `data-fold-summary` mark the two parts for tests.
- `components/shared/section-card/funding-folding-card.tsx` — the closed summary wraps again, between words only (`overflow-wrap: break-word`).
- `components/shared/save-form.tsx` — `actions` prop: a button with `name="intent"` and a value runs `actions[value]` instead of `action`. The private `__reactProps$` lookup is gone. The action runs as an async transition from `useTransition`, so whatever it throws (or a redirect) is thrown again by React at the form, and the page's error boundary catches it. An `onSubmit` that throws goes the same way. `SAVE_FORM_INTENT` is exported.
- `app/clients/[client_id]/reports/new/report-form.tsx` — both **Review and finalise** buttons are `name="intent" value="preview"`, and both forms pass `actions={{ preview: previewFormAction }}`. The server reads fields by name only (`buildReportValues`), so the extra `intent` field is ignored.
- `lib/ui/save-form-guard.selftest.ts` — any `<form>` with a field, in it or in a component it draws (same file, imported, or JSX passed in a prop), must be `SaveForm`, whichever way it submits. Only a form whose action is a plain address may stay. Also: no `formAction` on anything inside `SaveForm`, and no `__reactProps`, `__reactFiber`, `__reactContainer`, `__reactEvents`, `__reactListening` or `_reactInternals` in `app/`, `components/`, `lib/` or `proxy.ts`. Dead code in `descendants` removed. 16 plants.
- `lib/ui/silent-refuse-guard.selftest.ts` — rewritten on the syntax tree. It follows the `onSubmit` handler wherever it is: inline, a named function, an arrow constant, `useCallback`, imported, chosen by a condition, or called from the inline handler. A `return` / `return false` inside an `if` fails unless that branch first says why (`set…Error`, `set…Message`, `reportValidity`, `setCustomValidity`) or does work (for example saves). Waiting on a save already running (`busy`, `pending`, `saving`…) is allowed. A log is not a message. 14 plants.
- `lib/ui/card-wording-guard.selftest.ts` — a summary with `basis-0` and nothing that lets it grow fails, and the folding card's summary must grow. Plants include the PN.4.1 class list.
- `components/shared/section-card/section-card.dom.selftest.tsx` — the summary rule on the real `FoldingCard` (see "Checks").
- `components/shared/save-form.pn42.dom.selftest.tsx` (new, in `test:guards`) — `actions`, thrown errors, and the real report form.
- `lib/testing/real-dom.tsx` — the `next/navigation` stand-in now returns the same router, search params and params on every render, as Next does. The new object each time sent `useBackTarget`'s effect round forever, so the report form couldn't be drawn in a test.
- `docs/design-guide.md` — PG-9 (summary rule; funding summary wraps), FM-8 (any form with a field is `SaveForm`; `intent` + `actions`; throws reach the error boundary; no private React data), change log row.

## 2. Completeness check

- `formAction=` anywhere outside self-tests: none left. The other hits are `useActionState` variable names.
- `__react…` / `_reactInternals` in the app: none.
- Plain `<form>` with a field (the new save-form rule): none today, so nothing to move. The plain forms left are the eight listed in PN.4.1 (Export session notes; Add session note ×3; Edit / Create new version; the document preview's Save, Download, Send). None has a field.
- Every `onSubmit` in `app/` and `components/` under the new silent-refuse rule: all pass. `client-record-form.tsx`'s `checkThenSave` was flagged by a first, stricter draft (a `return` right after `submitContact()`); that is a finished save, so the rule now counts a branch that does work as not silent.
- Other shared headings with `basis-0` or `shrink-[999]` (the PN.4.1 fault): none.

## 3. Choices and assumptions

- The summary's 64 px cut-off uses a container query on the summary's own box. It needs no script and works on the server-drawn page.
- The title only fills the row when no summary is drawn, so open cards and the interview (badge + chip, no summary) look as on `main`.
- `intent` is the one button name `SaveForm` reads. A form without `actions` still sends the name and value, as before.
- `onSubmit` still runs outside the transition, so a refused save's message shows straight away.

## 4. Anything unsure

- **Summaries `main` showed that the rule now hides, at 320 and 375 px only** (same in Chromium and WebKit):
  - Under 64 px on `main` anyway: Emergency contacts at 320 (59 px on `main`, 52 px left here), Intimate relationships and children at 320 and 375 (31, 39 px).
  - The title fits on one line, leaving under 64 px: Gender and sexuality at 320 (48 px left), Occupation and finance at 320 (28 px left). `main` showed them by wrapping the title onto two lines.
  - The title is wider than the row, so it wraps and its box takes the whole row: Communication preferences (Edit client) at 320 and 375, Treating professionals and medical supervision at 320 and 375, Primary caregivers and siblings at 320 and 375. `main` showed them beside a title broken inside a word ("Communicat / ion", "professional / s") or squeezed. A wrapped title's box can't shrink to its longest line in CSS, so the space beside the shorter lines isn't offered to the summary. Showing it there would need a script measuring the lines. Please confirm with Ben this is acceptable.
- On `main`, summary widths in the tables are the summary's own width (at most 45%). On the branch, they're the room the summary has; the words sit at its right.

## 5. Checks run, with results

The temporary page was deleted before these checks.

- `tsc --noEmit`: pass
- `npm run test:guards`: pass (includes the new tap test)
- `npm run build`: pass
- Other self-tests: 117 passed. `lib/reports/tom-example-db.selftest.ts` was not run: `DATABASE_URL` is not set.
- `eslint .`: 21 errors, 55 warnings

### Tests that tap

- `section-card.dom.selftest.tsx`: on four real `FoldingCard`s (Demographics, Details, Relationships, Communication preferences), it reads each heading part's flex settings from the drawn page: the summary can grow, starts from 0, may shrink to 0; the title can't grow and starts from its words; the summary is cut with "…", right-aligned, and hidden under 4rem; the arrow, badge and chip never shrink; an open card has no summary and its title fills the row. It then lays the row out with the CSS flexible-length steps at 320, 375, 700 and 1200 px: where there's room the title keeps its words' width and the summary gets the rest; Demographics at 320 is whole with a summary of at least 64 px. The same model gives the PN.4.1 summary 0 px, and the test fails with the PN.4.1 classes put back.
- `save-form.pn42.dom.selftest.tsx`:
  - A `SaveForm` with `actions`: Review runs only the preview action, once, with `intent=preview`; Save draft runs the form's action, once, without `intent`; the typed text stays after the failed save.
  - An action that throws later, one that throws at once, and an `onSubmit` that throws: each reaches the error boundary. This fails with the old way of running the action.
  - The real `ReportForm` (Progress Report, date range, existing draft): change Report date, the start date and the recipient. **Review and finalise** runs `previewReport` once; **Save draft** runs `saveReportDraftAction` once. Both fail first, and every field still shows the new value and sends report date, dates, recipient, report type, summary and recommendations. Then both succeed with the same answers. This fails if `actions` is taken off the form.

### Look

Temporary page `app/q/pn42-preview`, deleted afterwards. It drew `FoldingCard` and `FundingFoldingCard` from the branch, beside copies of `main`'s two files, in the same column as the real pages (`max-w-6xl px-4`, then `max-w-3xl`). It also drew the real `ClientEditCards`, which measured the same as the stand-ins. Chromium and WebKit, 320, 375, 700 and 1200 px.

- No title on Edit client or Background breaks inside a word, at any width, in either browser. On `main` at 320: "Demographics", "Relationships", "Communication", "professionals".
- No summary is drawn under 64 px. No stub.
- Interview: badge 36 px and arrow 16 px at every width; chips keep their width. Interview cards have no summary.
- Funding: the closed summary wraps between words as on `main`, three lines at 320, never cut. "Wolstenholme-Fitzgerald" splits at its hyphen on both.

Title px / summary px, with `main` in brackets. "hidden" = the card has a summary that isn't drawn; "none" = no summary.


**Edit client, Chromium.** Title px / summary px; `main` in brackets.

| Card | 320 | 375 | 700 | 1200 |
|---|---|---|---|---|
| Details | 56 / 158 (100 / 114) | 56 / 213 (130 / 139) | 56 / 493 (340 / 209) | 56 / 493 (340 / 209) |
| Demographics | 113 / 101 (100 / 114) | 113 / 156 (130 / 139) | 113 / 436 (373 / 176) | 113 / 436 (373 / 176) |
| Relationships | 106 / 108 (100 / 114) | 106 / 163 (130 / 139) | 106 / 443 (284 / 265) | 106 / 443 (284 / 265) |
| History | 57 / 157 (100 / 114) | 57 / 212 (130 / 139) | 57 / 492 (327 / 222) | 57 / 492 (327 / 222) |
| Emergency | 87 / 127 (100 / 114) | 87 / 182 (130 / 139) | 87 / 462 (323 / 226) | 87 / 462 (323 / 226) |
| Communication preferences | 214 / hidden (100 / 114) | 221 / hidden (130 / 139) | 221 / 328 (284 / 265) | 221 / 328 (284 / 265) |

**Background, Chromium.** Title px / summary px; `main` in brackets.

| Card | 320 | 375 | 700 | 1200 |
|---|---|---|---|---|
| Contact details | 123 / 91 (157 / 57) | 123 / 146 (212 / 57) | 123 / 426 (492 / 57) | 123 / 426 (492 / 57) |
| Funding | 60 / 154 (100 / 114) | 60 / 209 (130 / 139) | 60 / 489 (284 / 265) | 60 / 489 (284 / 265) |
| Emergency contacts | 162 / hidden (155 / 59) | 162 / 107 (207 / 62) | 162 / 387 (487 / 62) | 162 / 387 (487 / 62) |
| Treating professionals and medical supervision | 214 / hidden (106 / 108) | 269 / hidden (134 / 135) | 370 / 179 (284 / 265) | 370 / 179 (284 / 265) |
| Gender and sexuality | 166 / hidden (136 / 78) | 166 / 103 (174 / 95) | 166 / 383 (454 / 95) | 166 / 383 (454 / 95) |
| Ethnicity and religion | 226 / none (226 / none) | 281 / none (281 / none) | 561 / none (561 / none) | 561 / none (561 / none) |
| Disability | 72 / 142 (100 / 114) | 72 / 197 (130 / 139) | 72 / 477 (343 / 206) | 72 / 477 (343 / 206) |
| Education | 77 / 137 (118 / 96) | 77 / 192 (173 / 96) | 77 / 472 (453 / 96) | 77 / 472 (453 / 96) |
| Occupation and finance | 186 / hidden (136 / 78) | 186 / 83 (171 / 98) | 186 / 363 (443 / 106) | 186 / 363 (443 / 106) |
| Living situation | 115 / 99 (100 / 114) | 115 / 154 (139 / 130) | 115 / 434 (419 / 130) | 115 / 434 (419 / 130) |
| Intimate relationships and children | 214 / hidden (183 / 31) | 268 / hidden (230 / 39) | 268 / 281 (504 / 45) | 268 / 281 (504 / 45) |
| Primary caregivers and siblings | 214 / hidden (117 / 97) | 247 / hidden (147 / 122) | 247 / 302 (344 / 205) | 247 / 302 (344 / 205) |
| Current stressors | 226 / none (226 / none) | 281 / none (281 / none) | 561 / none (561 / none) | 561 / none (561 / none) |
| Client history | 226 / none (226 / none) | 281 / none (281 / none) | 561 / none (561 / none) | 561 / none (561 / none) |
| Significant other history | 226 / none (226 / none) | 281 / none (281 / none) | 561 / none (561 / none) | 561 / none (561 / none) |

**Edit client, WebKit.** Title px / summary px; `main` in brackets.

| Card | 320 | 375 | 700 | 1200 |
|---|---|---|---|---|
| Details | 54 / 160 (100 / 114) | 54 / 215 (130 / 139) | 54 / 482 (336 / 200) | 54 / 482 (336 / 200) |
| Demographics | 111 / 103 (100 / 114) | 111 / 158 (130 / 139) | 111 / 425 (366 / 170) | 111 / 425 (366 / 170) |
| Relationships | 104 / 110 (100 / 114) | 104 / 165 (130 / 139) | 104 / 432 (277 / 259) | 104 / 432 (277 / 259) |
| History | 55 / 159 (100 / 114) | 55 / 214 (130 / 139) | 55 / 481 (324 / 212) | 55 / 481 (324 / 212) |
| Emergency | 86 / 128 (100 / 114) | 86 / 183 (130 / 139) | 86 / 451 (322 / 214) | 86 / 451 (322 / 214) |
| Communication preferences | 214 / hidden (100 / 114) | 216 / hidden (130 / 139) | 216 / 320 (277 / 259) | 216 / 320 (277 / 259) |

**Background, WebKit.** Title px / summary px; `main` in brackets.

| Card | 320 | 375 | 700 | 1200 |
|---|---|---|---|---|
| Contact details | 118 / 96 (161 / 53) | 118 / 151 (216 / 53) | 118 / 419 (484 / 53) | 118 / 419 (484 / 53) |
| Funding | 62 / 153 (100 / 114) | 62 / 208 (130 / 139) | 62 / 475 (277 / 259) | 62 / 475 (277 / 259) |
| Emergency contacts | 157 / hidden (156 / 58) | 157 / 112 (211 / 58) | 157 / 379 (478 / 58) | 157 / 379 (478 / 58) |
| Treating professionals and medical supervision | 214 / hidden (107 / 107) | 269 / hidden (134 / 135) | 359 / 177 (277 / 259) | 359 / 177 (277 / 259) |
| Gender and sexuality | 162 / hidden (137 / 77) | 162 / 107 (177 / 92) | 162 / 374 (445 / 92) | 162 / 374 (445 / 92) |
| Ethnicity and religion | 226 / none (226 / none) | 281 / none (281 / none) | 548 / none (548 / none) | 548 / none (548 / none) |
| Disability | 72 / 142 (100 / 114) | 72 / 197 (130 / 139) | 72 / 464 (338 / 198) | 72 / 464 (338 / 198) |
| Education | 76 / 138 (124 / 90) | 76 / 193 (179 / 90) | 76 / 460 (446 / 90) | 76 / 460 (446 / 90) |
| Occupation and finance | 182 / hidden (137 / 77) | 182 / 87 (172 / 97) | 182 / 354 (433 / 103) | 182 / 354 (433 / 103) |
| Living situation | 117 / 97 (104 / 110) | 117 / 152 (145 / 124) | 117 / 419 (412 / 124) | 117 / 419 (412 / 124) |
| Intimate relationships and children | 214 / hidden (185 / 29) | 265 / hidden (232 / 37) | 265 / 271 (494 / 42) | 265 / 271 (494 / 42) |
| Primary caregivers and siblings | 214 / hidden (118 / 96) | 240 / hidden (149 / 120) | 240 / 296 (343 / 194) | 240 / 296 (343 / 194) |
| Current stressors | 226 / none (226 / none) | 281 / none (281 / none) | 548 / none (548 / none) | 548 / none (548 / none) |
| Client history | 226 / none (226 / none) | 281 / none (281 / none) | 548 / none (548 / none) | 548 / none (548 / none) |
| Significant other history | 226 / none (226 / none) | 281 / none (281 / none) | 548 / none (548 / none) | 548 / none (548 / none) |

## 6. Noticed outside the round

- Interview cards at 320 px: the number badge and progress chip leave the title about 63 px, so "Emergency", "Disability", "Education", "relationships", "caregivers", "Significant" and "professionals" break inside the word. Same on `main`. Fixing it means letting the chip move under the title on narrow rows, in `FoldingCard` or `FoldHeading`.
- The dev server blocks dev resources requested from `127.0.0.1`, which is why the PN.4.1 preview didn't hydrate. Use `localhost`.
- `report-form.tsx` has an unused `parseLetterBodyJson` import and four `set-state-in-effect` lint errors, all on `main`.

## Privacy

None. No new field, column, log or service. The `intent` field carries only the word "preview" and is ignored by the server. The temporary page used made-up names only and was not committed.
