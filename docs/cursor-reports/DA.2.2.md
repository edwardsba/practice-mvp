# Round DA.2.2 — date picker: two last fixes

Branch `test/da2-date-picker`, continued from `b6cf9d620eefadf06a14d53a7aee5e6ac52ca5ad`. Checked first: `origin/test/da2-date-picker` was at `b6cf9d620eefadf06a14d53a7aee5e6ac52ca5ad`, and `origin/main` was at `8178125aadfc4b5e02060ed7fc9981853a257e69`. Pushed only. No pull request. Not merged. No migration. No shared-database writes (no `DATABASE_URL` on this VM). Made-up names only. No page was edited: every fix is in a shared part.

- **Started:** Mon 28 Dec 2026, 5:13 pm AEDT
- **Pushed:** Mon 28 Dec 2026, 5:45 pm AEDT

## 1. What changed

- `components/shared/overlay-stack.ts` (item 1) — the eight-entry focus history is gone. The stack keeps two references: what has focus now, and what had it immediately before. Focus moving to nothing (a `focusout` with no next element, as the phone's Done key does) clears "now". When a layer registers:
  - if what has focus is outside the layer, that is what focus returns to (as before);
  - if nothing usable has focus, nothing: closing the layer leaves focus where it is (on the page) or puts it in the layer now on top;
  - only if focus is **inside** the layer (it took focus while drawn) does it look back, and then only one step: to what had focus immediately before, if that is outside the layer. If focus had been let go first, nothing.
  - A layer that names `returnFocus` (the picker names its box) still uses that.
- `components/shared/date-fields/picker-place.ts` (item 2) — `placePicker` takes the top of the field's label (`fieldTop`, defaulting to the box's top). The room above, and the place above, are measured from it, with the same 4 px gap. "Below" and "neither" are unchanged.
- `components/shared/date-fields/date-picker.tsx` (item 2) — takes `shownLabel`, a ref to the field's shown label, and passes its top to `placePicker`. Also: the picker is placed by its whole height, borders included (`scrollHeight + offsetHeight − clientHeight`); see section 4.
- `components/shared/date-fields/date-field.tsx` (item 2) — attaches that ref to the shown `Label` only. With `hideLabel` the label is a screen-reader-only span with no ref, so the picker is measured from the box, as before.
- `components/shared/side-panel.pn32.dom.selftest.tsx` (item 1) — the new focus checks (section 3).
- `components/shared/date-fields/date-picker.dom.selftest.tsx` (item 2) — the new placement checks (section 3). 151 checks per zone, up from 145.
- `docs/design-guide.md` — PN-2 point 1 (where focus goes when a layer closes), DT-8 point 11 "Layers and room" (above the whole field, measured from the label), Change log row DA.2.2.
- `PROJECT_MAP.md` — the shared dates row mentions DA.2.2.

## 2. The completeness check

- **Other layers that take focus while drawn.** Searched every `useOverlayLayer` caller (`SidePanel`, `FullSizeView`, `ConfirmDialog`, the dropdown menu, `TreeAddControl`, the picker). Only the picker takes focus before it registers (its month grid focuses in a child layout effect), and it names `returnFocus`. The others focus after registering, so for them the "what has focus now" rule applies: when nothing had focus, they now return nothing, which is the fix.
- **Other ways a layer could give focus to something already left.** `SidePanel` and `FullSizeView` also restore focus themselves on close, to what `document.activeElement` was when they opened. With nothing focused that is the page body, which is harmless. No change needed.
- **Other callers of `placePicker` or `DatePicker`.** Only `DateField`, which every date field (`DateRangeField`, `DateTimeField`, assessment dates) is built from. `DateOfBirthField`, `FlexibleDateField`, `MonthYearField` and `TimeField` use selects, not the picker.
- **Other "4 px above" maths using `scrollHeight`.** None besides the picker.
- **First attempt found by a guard.** My first version found the label with `document.getElementById`; the record-panel guard refuses that in panel and form code. I changed it to a ref passed from `DateField` rather than touch the guard's allow-list.

## 3. Tests and plants

**Item 1**, in the shared overlay test `side-panel.pn32.dom.selftest.tsx`, on a page and inside a side panel. Taps in the in-memory page give no focus to what they tap, as in Safari. Each time: type in a text box, blur it, then open and close:
- a side panel closed with × (or Back when it's the second);
- a side panel closed with Escape;
- a pop-up closed with Cancel;
- a pop-up closed with Escape;
- a test layer that takes focus while it's drawn, closed with Escape.

After each close, focus must not be on the text box. A positive check too: with focus on the opener, the layer that takes focus while drawn gives focus back to the opener.

| Fault planted (in `overlay-stack.ts`) | Caught by |
| --- | --- |
| The DA.2.1 version (eight-entry history searched whenever nothing has focus) | All 10 "after …, focus isn't on the text box" checks (5 ways × page and panel) |
| One step back, but blurring doesn't clear "now" (no `focusout` handling) | Both "after a layer that takes focus while drawn …" checks |
| Never looks back (only what has focus when the layer registers) | Both "and gives it back to what opened it" checks |

**Item 2**, in `date-picker.dom.selftest.tsx`:
- placement sums: above with a label (picker ends 4 px above the label), above with a hidden label (4 px above the box), room above the box but not above the label (neither), the same with a hidden label (above);
- in the page: a field near the bottom opens above and ends 4 px above its label, and with `hideLabel` 4 px above its box. The picker here is 400 px inside its borders and 402 px in all.

| Fault planted | Caught by |
| --- | --- |
| The DA.2.1 `picker-place.ts` (ignores the label) | "above: over the whole field, 4 px above the label", "room above the box but not above the label is neither", "opened above with a shown label …" |
| Room measured from the box, but placed above the label | "above: over the whole field …", "room above the box but not above the label is neither" |
| The picker passes no label | "opened above with a shown label, it ends 4 px above it" |
| The ref attached to the hidden label's screen-reader span too | "opened above with a hidden label, it ends 4 px above it" |
| Height from `scrollHeight` only (the DA.2.1 measure) | "opened above with a shown label, it ends 4 px above it" |

Each plant was run in a throwaway copy whose `check` lists every failure instead of stopping, under UTC.

The picker's test: 21.6 s inside `npm run test:guards` (the limit is 45 s).

## 4. In the browser

A temporary page (`app/q/da22-preview/`, under the public `/q` path, with a dummy Supabase address; deleted before the push) held the real shared parts: a text box, buttons that open a side panel, a pop-up and a first/second panel pair, a date field and a range near the bottom of the page, and the same near the bottom of a long side panel.

I drove it in Chrome with Playwright at 320 × 568 and 375 × 640 (touch, phone) and at 700 × 900 and 1200 × 900 (mouse): **328 of 328 checks passed** (82 at each size), on the final code. Videos: `date-picker-{320,375,700,1200}-da22-walkthrough.webm`. Screenshots of each picker opened above: `/opt/cursor/artifacts/da22/`.

- **Item 1.** The person's side was copied: tap the text box, type "Sam", then blur it (as the Done key does). The panels and pop-ups were then opened by a click event that gives the button no focus (as Safari does). After each close (panel ×, panel Escape, pop-up Cancel, pop-up Escape), focus was not on the text box, and no text box had focus. The picker, opened the same way, took focus while drawn, and Escape gave focus to its own box, not the text box. A panel opened from a focused button (Enter) gave focus back to that button.
- **Item 2.** Near the bottom of the page and of the side panel, for the single date and both dates of a range:
  - the picker opened above and ended 4 px (±1) above the label;
  - the label and the box were both on screen and not covered;
  - the picker stayed inside the screen.
  - At 320 and 375 the range stacks, so the end date's picker covers the start field above it, but not the end date's own label.
  - Through four "next month" steps, the years list, the months list and back, the top row's top stayed within 0.5 px, and the label stayed uncovered.
- **DA.2.1 items 1 to 4, again.**
  - Focus was on the box after a pick, Escape and a tap outside, in a first and a second panel.
  - The top row was steady through the arrows and lists (above).
  - A 0.95 s hold (a real touch hold at phone sizes, a mouse hold wider) on the second panel's Back, and on the first panel's ×, closed only the picker. Back then gave focus to "Open second panel".
  - A drag on the page closed the picker, and a tap on a button straight after worked.
- **Nothing ran sideways** at any width.

**The same browser run against the DA.2.1 shared files** (the four files from `b6cf9d6` put back for one run at 375 px; `date-picker-375-da21-code-faults.webm`, screenshots in `da22/da21-code/`) failed 19 checks:
- focus went back to the Note box after a side panel was closed with × and with Escape (as in the brief);
- for all six fields, the picker opened above sat 18 px past the label's top, over the label.

In Chrome, the DA.2.1 code didn't send focus back to the text box after the **pop-up** closed. The pop-up's own focus handling seems to run after the stack's. The in-memory test catches the pop-up case all the same (section 3).

**Found in the browser and fixed:** opened above, the gap was 2 px, not 4. The picker was placed by its `scrollHeight`, which leaves out its 1 px top and bottom borders. This was so since DA.2, for the box as well. It now uses the whole height, and the in-memory test covers it.

## 5. Choices and assumptions

- **"Immediately before" is one element.** If a layer ever moved focus twice while being drawn (first to one of its parts, then another), what had focus immediately before would be inside the layer, and the stack would return nothing. No layer does that today (section 2). If one ever does, it should name `returnFocus`.
- **When nothing had focus and a layer under it is still open**, closing the top layer puts focus on the first control of the layer now on top (unchanged from DA.2.1). In a side panel that is its × or Back, never a text box further down.
- **The label is found by a ref**, not by its id, because of the record-panel guard (section 2).
- **"Above the whole field" is above the label.** The hint or error under the box isn't part of the measure: below placement still starts under the box, as before.

## 6. Anything unsure

- **iOS Safari and Firefox weren't tested.** I copied Safari's "a tap gives the button no focus" with a click event that gives none, in Chrome. Worth a look on an iPhone: blur a text box with Done, open a panel, close it, and check the keyboard stays shut.
- **A window switch.** When the browser window loses focus, the focused element gets a `focusout` with nothing next, so "now" is cleared. When the window comes back, the element gets focus again and "now" is set again. So nothing should change, but I didn't test a window switch.

## 7. Checks run, with results

All after `rm -rf .next`, once, on the final code (before this note was written):
- `npx tsc --noEmit`: passes.
- `npm run test:guards`: passes in 157 s. The picker test takes 21.6 s of that: 151 checks, the same in UTC, Sydney and Los Angeles, and 2,100 random runs.
- `npm run build`: passes.
- Every self-test except `lib/reports/tom-example-db.selftest.ts`: 198 run, 198 pass (one at a time).
- `npx eslint .`: 21 errors, 55 warnings, the same count as DA.2.1. None are in a file this round touched.
- Browser: 328 of 328 (section 4). Phone width: 320 × 568 and 375 × 640 with touch, on a page and in first and second side panels.
- `git status` clean after deleting the temporary page. `next dev` rewrote `AGENTS.md` again; I reverted it.

## 8. Noticed outside the round

- The picker's 4 px gap above was really 2 px since DA.2 (fixed here, as it's the same shared part and the brief says "keep the 4 px gap").
- `next dev` still rewrites `AGENTS.md` on start (as in DA.2 and DA.2.1). Setting `agentRules: false` in `next.config` would stop it; that's Ben's call.
- `SidePanel` and `FullSizeView` each still keep their own "focus before open" and restore it on close, as well as the overlay stack. They agree today, but it is two places doing one job.

## Privacy impact

None. No new data, field, column, log, service or flow. The overlay stack now holds fewer references to page elements than before: two instead of eight, in memory only, never their text, never stored or sent. The test page, tests, screenshots and videos use made-up names and dates only.
