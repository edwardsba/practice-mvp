# Round CS.1.1 — spacing, width and a guard that catches real faults

Branch `test/cs1-cards` from `e3dbe3ebd1f05564dbef03e376c494296d94757b`. `main` is still `acc951721b7bf558735913aee8438f00a3cdf8ec`. Pushed only. No pull request. Not merged. No migration. No database writes.

## 1. What changed

### Shared parts
- `components/shared/page-body/page-body.tsx` — `PageBody`. The page passes its route. It is the one column and the one stack. Fragments are opened. 16 px between contents. The child after `PageHeader` gets no extra gap, so the 24 px under the header stays.
- `lib/ui/page-width.ts` — width from the page label. Home, calendar, and the three wide lists stay as wide as `AppShell`. Every other label is `max-w-3xl`, centred. A missing label is a type error.
- `components/shared/section-card/section-card.tsx` — contents use `space-y-4`. Title is an `h2`. `transition-colors duration-300` stays on, so `highlighted` can fade.
- `components/shared/section-card/folding-card.tsx` and `funding-folding-card.tsx` — body contents use `space-y-4`.
- `components/shared/section-card/card-group.tsx` — contents use `space-y-4`. Thin line, 16 px above and below. The first group has no line.
- `components/shared/section-card/section-cards.tsx` — 16 px between cards.
- `components/shared/record-list/record-list.tsx` — a wide table scrolls inside its own area.
- `lib/ui/guard-tools.ts` — `PageBody` is a shared part.
- `components/shared/page-body/page-spacing.dom.selftest.tsx` — a page body, a stack, a card and a group each space their contents.

### Pages
Every signed-in page puts its header and content in one `PageBody` with its own route. Sign-in, `/q`, and redirect pages are unchanged. Page-level `max-w-3xl` and `max-w-2xl` wrappers were removed, including the client page, client edit, claims, results and the interview.

Cards that sat straight in `AppShell` now sit in `PageBody` or `SectionCards`. Hand spacing that only separated cards was removed.

### Small corrections
- Sentence-only report cards use the small muted text again.
- Practitioner membership: the practice name is the group heading, level with Edit, and stays a link. The separate "Practice" line is gone.
- `HistorySection` is deleted. `EventEditor` stays in that file.
- Client edit hides the tree cards' own chrome, so a tree is not a card inside an Expand card.
- Touched files were indented again.

## 2. Completeness check

Searched for `PageBody`, page-level `max-w-3xl` and `max-w-2xl`, `HistorySection`, `components/ui/card`, and hand `mb-6` / `space-y-6` on pages.

Left alone:
- Sign-in and `/q` — the prompt says they do not change.
- Document paper, the start-assessment sticky bar, and dialogs still set their own width. The guard allows paper, a sticky or fixed ancestor, and dialogs.
- Demographics forms still set `max-w-xl` on their own columns. Named exceptions. Listed for Ben.
- `app/appointments/page.tsx`, `app/calendar/page.tsx` and `app/session-notes/page.tsx` still use `mb-6` under their own header rows. Those rows are not cards.
- TX-4 still says 12–14 px inside a card. This prompt did not ask to change TX-4. PG-4 now says 16 px.

## 3. Choices and assumptions
- `PageHeader` keeps `mb-6`. `PageBody` does not add a second gap after it.
- Claims is `list:client-reference`, so it uses the narrow column.
- A card passed as a prop is followed to where that prop is drawn. Session note cards sit in `rightColumn`, and that prop is drawn inside `SectionCards`.
- `components/ui/` and `components/shared/section-card/` draw the shared edges, so the box check does not treat those files as hand-made cards.
- Buttons, links, fields and tables are controls. A border on a control is not a section card.
- Funding cards may sit inside funding cards, because approvals sit inside a claim.

## 4. Anything unsure
- Please check the demographics `max-w-xl` columns. They are not the page column. I left them and named them.
- Please check the tree avatars. A deceased person has a dashed border. I named those as tree avatars, not section cards.
- The progress chip border is named as a chip. Please confirm that is right.
- `PageBody` wraps each child in a plain `div` so it can space fragments. Sticky assessment bars still use `-mx-4`. I checked the temporary page, not a live assessment.
- The spacing test reads the spacing classes. The browser check is the one that saw the gaps.

## 5. Checks run
- `npx tsc --noEmit` — pass
- `npm run test:guards` — pass
- `npm run build` — pass
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts` — 178 files, all pass
- `npx eslint .` — 23 errors, 61 warnings
- Phone width: temporary page `app/q/fdtest/page.tsx`, invented details only, then deleted. Looked at 320, 375, 700 and 1200 px. The page did not scroll sideways. Forms, both plan views, the Summary table, answer sections, folding cards open, closed and Not asked, a funding card, and a card with three groups were visible, with gaps. At 320 px the comparison table scrolled inside its own box.

### Planted breaks
Each break was put in a real file, the guard was run, and the file was put back. The clean guard then passed.

| Planted | File | Result |
| --- | --- | --- |
| Bordered `div` with no padding inside a card | `app/dashboard/page.tsx` | caught |
| `import * as C from "@/components/ui/card"` | `app/clients/page.tsx` | caught |
| `await import("@/components/ui/card")` | `app/reports/page.tsx` | caught |
| Box drawn with `ring-1` | `app/practice/page.tsx` | caught |
| Box drawn with an inline `style` | `app/settings/professions/page.tsx` | caught |
| Bordered `p` | `app/funding/claims/page.tsx` | caught |
| Bordered `ul` | `app/contacts/organisations/page.tsx` | caught |
| Classes that come from a function | `app/session-notes/page.tsx` | caught |
| Hand-made card in session notes | `components/session-notes/session-note-actions.tsx` | caught |
| Hand-made card in report | `components/report/report-document.tsx` | caught |
| Hand-made card in `app/q` | `app/q/page.tsx` | caught |
| Fold with `ChevronRight` | `app/calendar/page.tsx` | caught |
| Button that shows and hides, no arrow and no `aria-expanded` | `app/appointments/page.tsx` | caught |
| `SectionCard` inside another, through a component | `app/practice/edit/page.tsx` | caught |
| Two `SectionCard`s with no stack | `app/funding/approvals/page.tsx` | caught |
| `div` with `max-w-xl` around a `SectionCard` | `app/contacts/professionals/page.tsx` | caught |
| `page={page}`, with the route in a comment | `components/client-background/background-sections-view.tsx` | caught |

The first plant of `page={page}` was missed, because the guard kept the last readable page in the file. It now reads the page on that element. The replant was caught.

### Named exceptions
Each exception is one file, one component, and that element's classes.

- Methodology note — waiting for Ben
- Question panel, client form sections, subgroup cards, entry cards — AT-7, CP-7, CP-9
- One-section practitioner form panel — FM-15
- Question error outline, list-entry collapsed line, element control — field controls
- Interview Yes/No buttons — a control
- Smart history new-issue box, questionnaire link panel — inside a side panel or pop-up
- Signature preview — not a section card
- SAGE-SR import dialog — inside a pop-up
- Start assessment list, status chip, choice mark — choices, not cards
- Six score tables — tables
- Client questionnaire notice — not a section card
- Calendar controls, month view, timed grid — the calendar
- Tree add choice row — the tree add control
- Session note tables — tables
- RecordList table and phone list — RecordList
- Demographics, living situation, and demographics read-only columns — form columns, not the page column
- Side panel shell — side panel
- Report paper, SAGE-SR paper, SAGE-SR editor paper — the white paper
- Worth checking notice — status notice
- Caregiver, person, and tree-node avatars — tree avatars
- PDF viewer frame and page — the PDF viewer
- Section number badge — progress chip

## 6. Noticed outside the round
- TX-4 still says 12–14 px inside a card.
- Start assessment still sets `max-w-3xl` on its fixed bottom bar.
- Document paper still sets `max-w-3xl`.
