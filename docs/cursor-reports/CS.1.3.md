# Round CS.1.3 — long wording stays inside every card, and cards that arrive together keep a gap

Branch `test/cs1-cards` from `d94b1a4abc0fbef2accf3a5e414829c4d49d2569`. `main` is still `acc951721b7bf558735913aee8438f00a3cdf8ec`. Pushed only. No pull request. Not merged. No migration. No database writes.

## 1. What changed

- `components/shared/section-card/fold-heading.tsx` — the heading may shrink (`min-w-0`), and the heading button may shrink, so a long summary cannot widen the card. The arrow stays `shrink-0`.
- `components/shared/section-card/folding-card.tsx` — the header, title, summary and body may shrink. The title wraps and breaks inside a word when it has to. The closed summary is cut short with "…". The letter, progress words and "Not asked" stay `shrink-0`.
- `components/shared/section-card/section-card.tsx` — the header, title and body may shrink. A long title and a long word in the body wrap, and break inside the word when they have to.
- `components/shared/section-card/card-group.tsx` — a long group title wraps and breaks. The action stays `shrink-0`, level with the heading.
- `components/shared/section-card/funding-folding-card.tsx` — the heading and the closed summary wrap, and a long word breaks onto the next line. The body does the same.
- `components/ui/card.tsx` — when a header has a corner, the title column may shrink and the corner column is at most 55% of the header. Without this, the corner column kept the full width of "Edit / Create new version" and the menu, and the title was squeezed to a few letters.
- `components/shared/card-corner/card-corner.tsx` — the corner stays visible and inside the card. "Edit / Create new version" may shrink and wrap beside the menu.
- `components/shared/page-header/page-header.tsx` — a long kicker, title or summary wraps and breaks inside a word.
- `components/ui/back-button.tsx` — a long parent label wraps inside the back button.
- `lib/ui/card-wording-guard.selftest.ts` — fails by default. In `components/shared/section-card/`, a header part and a part that holds words beside a control must be able to shrink, and the letter, progress words, "Not asked" and the arrow must stay visible. `CardCorner` must stay visible. Added to `npm run test:guards`.
- `package.json` — `test:guards` runs the new guard.
- `docs/design-guide.md` — PG-4, GU-9 card corner row, GU-10, and a change log row.

No page was changed for the wording fix.

### Part 2 — cards that arrive together

- `components/shared/page-body/page-body.tsx` — children are drawn straight in the column. The column uses `space-y-4`. The wrapper `div`s, `flatten`, the header check and the empty-child rule are gone.
- `components/shared/page-body/page-spacing.dom.selftest.tsx` — a component that returns two cards is checked inside `PageBody` and inside `SectionCards`. Each card is a direct child of the element that sets the spacing. A part that draws nothing leaves nothing behind. `SectionCard`, `FoldingCard` and `CardGroup` are checked with a component that returns two parts.
- `lib/ui/section-card-guard.selftest.ts` — follows a component that returns a fragment of cards to where it is drawn. The contents must land in `PageBody`, `SectionCards` or a card, with no plain element between that sets no spacing.
- `components/shared/side-panel.tsx` and `components/documents/document-preview-modal.tsx` — a fixed overlay keeps `mt-0`, so the column's spacing cannot shift it.
- `components/client-background/interview-page.tsx` — the sections view is no longer inside a plain `py-4` wrapper. The same padding sits on the interview root, so the sticky bar still has the form as its containing block.
- `docs/design-guide.md` — PG-3 and PG-4 say `PageBody` spaces whatever is drawn in it, even when several parts come from one component.

## 2. Completeness check

Searched `components/shared/section-card/` for headings, summaries, `truncate`, `shrink-0` and `min-w-0`. Also searched the shared parts named in the prompt for a word beside a control or a chip.

Fixed in this round: `FoldHeading`, `FoldingCard`, `SectionCard`, `CardGroup`, `FundingFoldingCard`, `CardHeader`, `CardCorner`, `PageHeader`, `BackButton`.

Checked, and already keeping long words and controls inside:

- `NameWithStatus` — the name may shrink and wraps; the chip stays `shrink-0`.
- `RecordCard` — the name and facts wrap; the arrow stays `shrink-0`.
- `DetailLine` — the label and the value may shrink and wrap.
- `RecordList` — names and facts wrap; the table scrolls sideways in its own area.
- `DocumentMenu` — the menu button stays `shrink-0`.

Left alone: `RecordStatusLine` already lets a long label wrap and keeps the status `shrink-0`. Side panel titles already truncate. Those were outside the list.

Part 2 searched every `PageBody` on a signed-in page for a direct button or link, a child with its own top or bottom margin, and the sticky assessment and interview bars.

- No button or link sits directly in `PageBody`, so none now sit side by side.
- `PageHeader` keeps `mb-6`. That margin collapses with the column's 16 px, so the space under the header stays 24 px.
- These page children still carry their own bottom margin: the appointments filter (`mb-6`), the calendar controls (`mb-4 sm:mb-6`), the session notes filter (`mb-6`), and the start-assessment sentence (`mb-6`). Each margin collapses with the column's 16 px, so the gap stays the larger margin. Left as they were, because this part said not to add spacing on a page.
- The practitioner assessment form and the interview each draw one root that contains the sticky bar. Taking away the `PageBody` wrapper does not change that containing block. The client form on `/q` is outside `PageBody`.

Components that return more than one card or part, and the page that draws each one. Each was checked:

- `SharedPractitionerResultView` — `/clients/[client_id]/results/[result_id]`. The header, Summary and answer cards are now spaced. Measured below.
- `ClientContactDetailsCard` — `/clients/[client_id]`. The card and the panel come back together. The panel portals, so it is not a spaced sibling.
- `ClientAgreementCard` — `/clients/[client_id]`. The card and the send panel come back together. The send panel portals.
- `ClientSummaryPanel` — `/clients/[client_id]`. The Summary card, an optional status line, and the send panel.
- `CommunicationsPageClient` — `/clients/[client_id]/communications`. The header, the preferences card and the list.
- `CrisisPlanForm` — crisis plan new and edit. The form and the preview.
- `TreatmentPlanForm` — treatment plan new and edit. The form and the preview.
- `ReportForm` — report new and edit. The cards and the preview.
- `SessionNoteEditorPanel` — `/session-notes/[session_note_id]`. The editor and the button row. The button row keeps its own `mt-6`.
- `CalendarTimedGrid` — `/calendar`. The phone grid and the desktop grid; one is hidden.
- `BackgroundSectionsView` — background and interview. The section stacks.
- `AssessmentDetailsCard` — drawn by the results header. The details card and the side panel. The side panel keeps `mt-0`.

## 3. Choices and assumptions

- A folding summary stays on the heading row, at most 45% of that row, and is cut short with "…". The title takes the rest and wraps.
- The corner column is at most 55% of the header, so the title keeps the rest. "Edit / Create new version" wraps inside that column.
- `overflow-wrap: anywhere` is on card titles and bodies so one long word breaks. A table still scrolls in its own `overflow-x-auto` area.
- The wording guard reads nearby source when a class list is built with `cn()`, because the shared tools cannot read those classes.
- `PageBody` now matches the markup in the prompt. A fragment written on the page, or returned by a component, does not create a box, so its parts become children of the column and are spaced.
- A fixed panel or preview uses `mt-0!` so `space-y-4` cannot add a top margin to it.

## 4. Anything unsure

- At 320 px, a folding card with a letter, "2 to answer" and an 80-character summary leaves the title about 41 px wide. The title then breaks inside words ("lette", "red"). At 375 px the same title wraps on word boundaries. The letter, progress words, summary and arrow stay visible at both widths. Claude should check whether 320 px should give the title more of the row.
- The title that "needs three lines" takes more than three lines at 320 and 375 px, because the summary sits beside it. It stays inside the card.
- `FundingFoldingCard` still has `overflow-hidden`. The long heading and the closed summary wrapped, so nothing was clipped in the check.

## 5. Checks run

- `npx tsc --noEmit` — pass
- `npm run test:guards` — pass
- `npm run build` — pass
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts` — 179 files, all pass
- `npx eslint .` — 23 errors, 61 warnings
- `lib/navigation/page-registry-guard.selftest.ts` — pass, inside `test:guards`
- `lib/ui/status-colours-guard.selftest.ts` — pass, inside `test:guards`

### Measurements

Temporary page `app/q/fdtest/page.tsx`, invented wording only, then deleted. No real client details. At 320, 375, 700 and 1200 px, no measured part of a card went past that card's right edge, and the page did not scroll sideways (`scrollWidth` equalled the width).

| Width | Page scroll | Cards past the edge | Table |
| --- | --- | --- | --- |
| 320 | 0 | 0 | scroll area inside the card; table wider than that area |
| 375 | 0 | 0 | same |
| 700 | 0 | 0 | same |
| 1200 | 0 | 0 | table fits; scroll area still inside the card |

At 320 px, card right edge 304:

- Short folding card: title 100 px, summary 114 px and cut short, arrow right edge 287.
- Three-line title: title 138×192, summary 76 px and cut short, arrow right edge 287.
- Letter and progress: letter right edge 69, title 41×288, "2 to answer" right edge 200, summary 47 px and cut short, arrow right edge 287.
- Not asked: title 186×48, "Not asked" right edge 287.
- Section card: 45-letter title 108×96, "Edit / Create new version" right edge 251, menu right edge 287. The 90-letter body word ends at 287.
- Funding card: long heading and closed summary wrap; summary 228×60, and its scroll width equals its width. Arrow right edge 290.

At 375 px the same controls stay inside. The lettered title is 66 px wide and wraps on words. The summary is cut short. The arrow ends at 342, inside the card edge at 359.

At 700 and 1200 px the corner controls stay on one line, 28 px tall, inside the card.

### Planted fault

`min-w-0` was taken off the `h2` in `fold-heading.tsx`. The guard failed with `fold-heading.tsx: h2 may shrink`. The class was put back, and the guard passed.

### Part 2 measurements

Temporary page `app/q/fdtest/page.tsx`, invented wording only, then deleted. It drew `SharedPractitionerResultView` with a summary, a comparison table and two answer sections, inside `PageBody`. At 320, 375 and 1200 px the page did not scroll sideways.

| Width | Summary to first answer card | First answer card to second |
| --- | --- | --- |
| 320 | 16 px | 16 px |
| 375 | 16 px | 16 px |
| 1200 | 16 px | 16 px |

The wrapper fix was taken out of `PageBody` and the spacing test failed, because the cards were no longer direct children of the element that sets the spacing. The fix was put back, and the test passed. A broken example that draws a fragment of two cards inside a plain `div` fails the guard.

## 6. Noticed outside the round

- GU-9's section card row does not yet name `card-wording-guard.selftest.ts`. This prompt asked only for the card corner row.
- At 320 px the lettered folding title breaks inside words, as above.
- Several list pages still set `mb-6` on a filter row. The gap below that row stays 24 px, because that margin is larger than the column's 16 px.
