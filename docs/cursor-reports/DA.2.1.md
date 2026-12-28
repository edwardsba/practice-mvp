# Round DA.2.1 — date picker: five fixes

Branch `test/da2-date-picker`, continued from `4a4391f26e80fa15d09b3ddfe1b28f1416703ef4` (checked: `origin/test/da2-date-picker` was there, and `origin/main` was at `8178125aadfc4b5e02060ed7fc9981853a257e69`). Pushed only. No pull request. Not merged. No migration. No shared-database writes. Made-up names only. No page was edited: every fix is in a shared part.

- **Started:** Mon 28 Dec 2026, 3:53 pm AEDT
- **Pushed:** Mon 28 Dec 2026, 4:49 pm AEDT

## 1. What changed

- `components/shared/overlay-stack.ts` (item 1) — a layer can name where focus goes when it closes (`returnFocus`). Without one, the stack keeps a short focus history, so a layer that took focus while it was being drawn (before it registered) still returns focus to what opened it, not to something inside itself. Focus is given back only once the layers under it are usable (no longer `inert`). The hook now unregisters before dropping its handlers, so the layer's root and `returnFocus` are still there when it closes.
- `lib/testing/real-dom.tsx` (item 1, item 5) — the in-memory page refuses focus inside `inert`, as a browser does. `tap` now sends the finger-down and finger-up halves as separate steps, gives mouse events `detail: 1` like a browser, can hold the finger down (`hold`), and waits for one zero-delay timer instead of a fixed 20 ms. New `drag` (finger down, move, cancelled because it became a scroll) and `settle`.
- `components/shared/date-fields/date-picker.tsx`:
  - item 1: names the box as its `returnFocus`;
  - item 2: the days, years and months sit in one body of fixed height (`datePickerBodyLook`);
  - item 3: `swallowRestOfTap` follows the tap, not a clock (below);
  - item 4: with no room above or below, it scrolls the whole field (`[data-date-field]`), label included;
  - Also: the open picker is named by the field's label (`aria-labelledby`), and the list shown (days, years or months) carries the id the box controls.
- `components/shared/date-fields/month-grid.tsx` (item 2) — always six weeks (`getMonthGridDays(month, { sixWeeks: true })`); takes an `id`.
- `lib/calendar/dates.ts` (item 2) — `getMonthGridDays` takes `{ sixWeeks }`: the same start, with the grid run to 42 days. No second set of date sums. The calendar's Month view calls it as before and is unchanged.
- `lib/ui/field-look.ts` (item 2) — `datePickerBodyLook`: `h-74` (296 px: the 32 px weekday row and six 44 px weeks), scrolling inside if a list is ever longer.
- `components/shared/date-fields/date-field.tsx` — `aria-haspopup="listbox"` and `aria-controls` pointing at the list shown (Also); the field wrapper gets `scroll-mt-2` so the label isn't flush against the edge when scrolled into view (item 4).
- `components/shared/date-fields/date-picker.dom.selftest.tsx` — the new checks and plants (section 3), and the speed work (section 4).
- `docs/design-guide.md` — DT-8 point 11: six weeks and one height, focus back to the box in side panels, the tap rule, the whole field scrolled into view, the box's roles. Change log row DA.2.1.
- `PROJECT_MAP.md` — the shared dates row mentions DA.2.1.

### The tap outside (item 3)

On finger down outside, the picker closes and swallows the rest of that tap (mouse down, finger up, mouse up and the click) until:
- that tap's own click has passed;
- the browser cancels that pointer because it became a scroll (`pointercancel`), which ends it at once; or
- the next finger down starts, which always gets through.

`touchend` is stopped from reaching the page but not cancelled, so the browser still sends the click that ends the tap. A click with `detail: 0` (the keyboard) is never swallowed.

## 2. The completeness check

- **Searched for:**
  - other callers of `getMonthGridDays`: only the calendar's Month view, unchanged;
  - checks expecting four or five weeks: only the picker test, updated;
  - other `aria-haspopup="grid"`: none;
  - other timer-based tap swallowing, and fixed `setTimeout` waits after taps in the shared test tool: only the one swallow, and the 20 ms in `tap`, both changed;
  - other overlay layers that take focus while drawn: `SidePanel` and `FullSizeView` focus in their own effects after registering, and Radix focuses after registering, so they were already right. The focus history covers any future one.
- **The `inert` rule in the test tool:** I ran every other DOM self-test with it (15 files). None failed because of it.
- **Left:** `TreeAddControl` has its own outside-tap handling (a transparent backdrop), separate from the picker's. It isn't a copy of the picker's swallow and wasn't in scope (section 6).

## 3. Tests and plants

New in `date-picker.dom.selftest.tsx` (145 checks per zone, up from 105):
- focus is on the box after a pick, Today, Clear, Escape and a tap outside, inside a first and a second `SidePanel`;
- Enter straight after picking reopens the picker and doesn't leave the panel (the test presses a focused button on Enter, as a browser does);
- six weeks for four-, five- and six-week months, filled with next month's days, one of which can be picked; the same body height in the days, years and months;
- a tap outside held for a second closes only the picker (on a page, and on a side panel's ×), and the next tap works;
- a tap straight after a drag works;
- `onBlur` runs once, only when really leaving, in a side panel;
- a confirm pop-up and a second panel still give focus back to what opened them;
- the box's `aria-haspopup` is the role of what it controls (days and years), and the picker's name is the label;
- with no room above or below, the element scrolled into view holds the label and the box.

**Plants.** Each fault was put in a throwaway copy, run under UTC, with that copy's `check` collecting every failure instead of stopping at the first:

| Fault planted | Caught by |
| --- | --- |
| The DA.2 overlay stack (focus saved when the layer registers; nothing named) | All ten "focus is on the box after …" checks (first and second panel), both "Enter straight after picking" checks, and both side-panel `onBlur` checks |
| The same DA.2 overlay stack with the DA.2 test tool (focus allowed inside `inert`) | Nothing: every check passes. This is the gap the test had |
| The DA.2 swallow (700 ms from finger down) | "a tap outside held for a second does nothing else either", "a tap on × held for a second closes only the picker", and, with the held taps made quick, "a tap straight after a drag works" |
| A swallow that ignores a cancelled tap and the next tap | "a tap straight after a drag works" |
| Only the month's own weeks | "… shows six weeks" (5 months), "fills with next month's days", "a grey day of next month in the sixth week" |
| The years and months lists take their own height | "the days, years and months lists are the same height" |
| `aria-haspopup="grid"` | "the box says what it opens, and it is that" |
| With no room, only the box is scrolled into view | "with no room, the scrolled element holds the label and the box" |
| `onBlur` runs when the picker opens | both page and side-panel `onBlur` checks |

## 4. The picker test's time

On two cores (`taskset -c 0,1`), the whole file with all three zones and 2,100 random runs:
- **Before:** 174 s (2 min 54 s).
- **After:** 34.3 s.

How:
- The three zones run at the same time, each in its own process.
- No fixed waits after a tap: the test tool waits for one zero-delay timer, so anything a tap starts still finishes.
- The random runs reuse one drawn field, given new limits and a new value each run.

Every check, all three zones and all 2,100 random runs are kept, and the zones still must give the same answers. What's left is React's own rendering, plus about 2 s per zone for the two one-second held taps.

`npm run test:guards` on this 4-core VM: 185 s for the whole run, with the picker test 26.3 s of it (the DA.2 run here was 5 min 10 s, with the picker 2 min 54 s).

## 5. In the browser

A temporary page (`app/q/da21-preview/`, under the public `/q` path, with a dummy Supabase address) held the real parts:
- a date field in the middle of the page;
- a range;
- a `SaveForm` with a required date and a failing save;
- a field near the bottom;
- a side panel with a date in the middle, a confirm pop-up, a long body and a second panel with its own date.

I drove it in Chrome with Playwright at 320 × 568 and 375 × 640 (touch, phone) and at 700 × 900 and 1200 × 900 (mouse): **140 of 140 checks passed** (37 at each phone size, 33 at each wider one). Videos: `date-picker-{320,375,700,1200}-da21-walkthrough.webm`. Screenshots are in `/opt/cursor/artifacts/da21/`.

- **Item 1.** On the page and in a first and second panel, focus was on the box after a pick, Today, Clear, Escape and a tap outside. Enter straight after picking reopened the picker, with no "Discard changes?". `onBlur` ran once, only on Tab away, on the page and in the panel.
- **Item 2.** Near the bottom it opened above. The month button's top stayed in the same place, and the picker's height stayed the same, through Aug to Dec 2027, the years list, the months list and back to Feb 2028 (six weeks).
- **Item 3.**
  - Holding 0.95 s on the panel's × (a real touch hold at phone sizes, a mouse hold on the wider ones) closed only the picker.
  - A touch drag (or a mouse drag) closed the picker, and a tap straight after on a button worked, on the page and in the panel.
  - The browser cancels the dragged touch (`pointercancel`), which ends the swallow.
- **Item 4.** At 320 × 568 and 375 × 640, with the field in the middle of the page and of the panel, opening it scrolled the whole field up. The label was in view (inside the panel's body in a panel), not under the picker, and the picker opened below. The same for the end of a range.
- **DA.2 checks.**
  - An empty required date refused Save with "Choose a date." and focus on the box.
  - Save twice sent once.
  - The failed save kept both dates, and the next save sent both.
  - A panel with a changed date asked "Discard changes?".
- **Other shared overlays.** A confirm pop-up in the panel gave focus back to "Remove line". The second panel's Back gave focus back to "Open second panel".
- **Nothing ran sideways** at any width.

**The same browser run against the DA.2 code** (shared files from `4a4391f` put back for one run at 375 px) reproduced every fault in the brief:
- focus on the panel's Close button after every way of closing;
- Enter after a pick asking "Discard changes?";
- the 0.95 s hold on × reaching the panel;
- the top row in four different places;
- the label above the edge;
- the tap after a drag lost;
- `aria-haspopup="grid"`.

It also showed one more: tapping the box again within 0.7 s of a tap outside did nothing, as the old swallow ate it.

While writing the browser script I hit three faults of the script itself, not the app, and fixed them:
- a fling after the drag still scrolling the page;
- a "tap outside" landing on the picker;
- at 320 px a drag starting inside the near-full-width picker.

## 6. Choices and assumptions

- **Focus: both ways.** The picker names the box (`returnFocus`), and every layer also gets the focus-history fallback, so "any layer that takes focus while it is being drawn" is covered without each layer naming something.
- **The years and months lists scroll inside** if they're ever longer than six rows of days (a saved year far outside the limits could make a 22nd year). Today the most is 21 years, 6 rows, and it fits.
- **The box opens a `listbox`.** The days, years and months are each a listbox, and the box's `aria-controls` points at the one shown. The picker stays a labelled group (DA.2 section 5: the record-panel guard keeps `role="dialog"` for the shared panels). It is now named by the field's label element, not a copied string.
- **The swallow ends on the next finger down,** as well as on its click or a cancel. So on a phone where a long press sends no click, the next tap still works.
- **The shared `tap` changed for every test:** split halves, `detail: 1`, and no fixed 20 ms. All 16 DOM self-tests pass with it.

## 7. Anything unsure

- **iOS Safari and Firefox weren't tested.** I tested Chrome with emulated touch. iOS Safari sends no click for a tap on plain content; the swallow then ends on the next finger down, which is what the brief asks, but I couldn't see it on an iPhone.
- **Focus history** is one `focusin` listener on the document, added when the overlay stack first loads in the browser. It keeps the last 8 focused elements (references only, never text).
- **The label is scrolled to the top edge** (8 px below it). If a page ever gets a sticky header, the field would need its height as `scroll-margin-top`.
- **`messages.dom.selftest.tsx` can fail when many tests run at once.** It races a real 30 ms timer against a tap. Under the same parallel load it fails on the untouched DA.2 branch too, so it isn't from this round. `test:guards` runs tests one at a time, where it passes.

## 8. Checks run, with results

All after `rm -rf .next`, once, on the final code:
- `npx tsc --noEmit`: passes.
- `npm run test:guards`: passes (185 s), including the picker test (145 checks, the same in UTC, Sydney and Los Angeles, 2,100 random runs).
- `npm run build`: passes.
- Every self-test except `lib/reports/tom-example-db.selftest.ts`: 198 run, 198 pass (one at a time).
- `npx eslint .`: 21 errors, 55 warnings: the same 76 messages as `main` (compared file by file and rule by rule).
- Browser: 140 of 140 (section 5). Phone width: 320 × 568 and 375 × 640 with touch, on a page and in first and second side panels.

## 9. Noticed outside the round

- `components/shared/messages/messages.dom.selftest.tsx` depends on wall-clock time (a 30 ms timer against the next tap). It is flaky under load (section 7).
- `TreeAddControl` closes its menu with its own transparent backdrop, not the picker's way. They work differently but do the same job (an outside tap that does nothing else). Worth one shared rule later.
- `next dev` still rewrites `AGENTS.md` on start (as in DA.2). I reverted it, and it isn't in this branch.

## Privacy impact

None. No new data, field, column, log, service or flow. The focus history keeps references to page elements in memory only, never their text, and is never stored or sent. The test page, tests, screenshots and videos use made-up names and dates only.
