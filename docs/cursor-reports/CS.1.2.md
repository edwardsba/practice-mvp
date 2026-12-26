# Round CS.1.2 — the card corner, and the last gaps in the check

Branch `test/cs1-cards` from `f3bdac06721913696f43cfc3b43c3a7145eed34a`. `main` is still `acc951721b7bf558735913aee8438f00a3cdf8ec`. Pushed only. No pull request. Not merged. No migration. No database writes.

## 1. What changed

- `components/shared/section-card/section-card.tsx` — `SectionCard` draws `CardCorner` around whatever is passed as `corner`.
- `components/shared/card-corner/index.ts` — `CardCorner` is no longer exported. Pages and components pass only the controls.
- Corner controls moved out of the card body and into `corner` on the saved report view (three places), the SAGE-SR report page, organisation details, professional details, and session note actions. The session note form still submits and creates the version straight away.
- Every other page and component that wrapped `CardCorner` now passes the controls alone.
- `components/shared/section-card/folding-card.tsx` — the heading is one row, centred, so a closed card has the same space above and below.
- `components/shared/page-body/page-body.tsx` — a child that draws nothing takes no gap.
- `components/client-background/demographics-section.tsx` — the three `max-w-xl` columns are gone, and so are their exceptions.
- `app/clients/[client_id]/results/[result_id]/page.tsx` — the empty-response card is no longer inside a plain `div`.
- `lib/ui/section-card-guard.selftest.ts` — corner controls must sit in a `corner`. A card's parent must be the stack. `border-x border-y` and a `createElement` box fail. A toggled true/false state that shows or hides content is a fold.
- `lib/ui/fields.selftest.ts` — the demographics source checks allow the wrapped lines.
- Tests: a corner control is in the header, with a title and without one. `PageBody` gives no gap to a child that draws nothing.
- `docs/design-guide.md` — PG-3, PG-4, PG-7, TX-4, and a change log row.

## 2. Completeness check

Searched for `CardCorner`, `CardEditLink`, `CardEditButton`, `CardCornerLink`, `CardCornerButton`, `DocumentMenu`, `ClientMenu`, and `max-w-xl`.

No page or component outside `components/shared/` imports `CardCorner`. No corner control sits in a card body.

Left alone: results keep Edit beside the title (AT-23).

## 3. Choices and assumptions

- A form or a scroll target with no look classes may sit between a card and its stack.
- The tree add control opens a menu, so it is not a fold.
- Two controls in one corner are wrapped in a fragment, so both stay in the corner.

## 4. Waiting for Ben

- `components/practitioner/membership-form.tsx` line 212, on `/practitioner/memberships/new` and `/practitioner/memberships/[membership_id]/edit`. The "Create new practice" button turns a true/false state over and shows or hides the create-practice card. The CS.1 rules do not clearly say this must be a folding card. Left as it is. Named exception, waiting for Ben.

## 5. Checks run

- `npx tsc --noEmit` — pass
- `npm run test:guards` — pass
- `npm run build` — pass
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts` — 178 files, all pass
- `npx eslint .` — 23 errors, 61 warnings
- Temporary page `app/q/fdtest/page.tsx`, invented details only, then deleted. At 320 and 375 px, each of the five cards had its corner control on the same row as the heading. The saved-report and SAGE-SR pages need the database, so those two Status cards were drawn with the same corner controls. At 320 px the session note button label wraps, and the control stays on the heading row.

### Planted faults

Each was put in a real file, the guard was run, and the file was put back. The clean guard then passed.

| Planted | File | Result |
| --- | --- | --- |
| Fold in its own small component | `app/clients/page.tsx` | caught |
| `div` with `mt-8` around a `SectionCard` inside `SectionCards` | `app/dashboard/page.tsx` | caught |
| `border-x border-y` | `app/practice/page.tsx` | caught |
| `createElement` box | `app/reports/page.tsx` | caught |

## 6. Noticed outside the round

- GU-9 still names `CardCorner` as the page's corner part. This prompt did not ask to change GU-9.
