# Round DA.1.1 — four small fixes from the DA.1 review

Branch `test/da1-dates-and-calendar`, continued from `d70e6c5d7640305df8e2aa33c04c25ee81ba1a83`. `main` is still `f37e3777572a818b4af3ae1795edecdf64e1aafa`. Pushed only. No pull request. Not merged. No migration. No shared-database writes. Made-up names only.

## 1. What changed

- `components/calendar/calendar-timed-grid.tsx`
  - **Solid blocks (fix 1).** The one placed box (`data-calendar-block`) is `rounded-md bg-background`: a solid page background with the block's own corners, under the appointment's fill. The block's own classes are unchanged, so the colours are the same fill over the page background as on `main`, for booked and cancelled, Day and Week, phone and computer.
  - **"+N" is the whole block (fix 2).** In a phone week, a block with "+N" is one link to that day's Day view. It fills the block. Inside: the name first (cut short with "…"), then "+N" whole at the right. There is no separate "+N" link. Accessible name: "Alexandra Sample and 1 more at this time. Open Mon, 15 Feb 2027". A block with no "+N" still opens its appointment. The drawn one is still booked whenever a booked one is there (unchanged in the layout).
  - Rows now come from the layout as `{ time, heightPx }`, so a last row cut short at midnight is drawn shorter.
- `lib/calendar/layout.ts`
  - **Midnight (fix 3).** No row starts at or after midnight, and the grid ends there at the latest (a last row that would cross it is cut short). Before, hours of 8:30 am to 11:59 pm with an early appointment gave a `24:00` row.
  - **Late appointments (fix 3).** Block heights are fitted in two passes. Going down the day, each block grows to 24 px where there is room below. Going back up, a block that still has under 24 px (such as 50 minutes at 11:55 pm, the last thing on the grid) moves its top up and shortens the block above it in the same lane, never covering it. Nothing leaves the grid and every block keeps some height. The old pass could leave the 11:55 pm block at 0 px or less.
  - `CalendarGridRow` type added; `CalendarGridLayout.rows` holds rows.
- `lib/calendar/layout.selftest.ts` — new. The two midnight cases at every row length, and 2,000 random days from a fixed seed (section 2). Added to `npm run test:guards`.
- `components/calendar/calendar-layout.dom.selftest.tsx` — every placed box must have `bg-background` and `rounded-md`, hold exactly one link that is the block and fills it; a block with "+N" links to that day's Day view with the new accessible name and ends with the whole "+N"; a block without opens its appointment. The tap test now taps the block. The "drawn or counted" check is kept.
- `lib/dates/format-guard.selftest.ts` — **fix 4.** Also fails `toDateString`, `toTimeString`, `toUTCString` and `toGMTString`; `toJSON()` cut to a day (every cut already covered for `toISOString()`, including through a named variable and with a regular expression); and date words joined with `+` (`day + " " + month + " " + year`, `dd + "/" + mm + "/" + yyyy`). No exceptions. The wider guard finds nothing in `app/`, `components/` or `lib/`, so nothing needed moving.
- `docs/design-guide.md` — DT-9 point 4 (the whole block opens the day), point 6 (the grid ends at midnight; a late appointment is still drawn), new point 9 (solid blocks); DT-1's guard list adds the new forms; Change log row DA.1.1.
- `package.json` — `test:guards` runs `lib/calendar/layout.selftest.ts`.

## 2. Plants and what caught them

**Date guard.** Each planted in an in-memory copy of `lib/funding/format.ts`. The DA.1 guard (run from a copy of `d70e6c5`) missed all 11 new ones; the new guard catches all 32 plants:
| Plant | DA.1 guard | Now |
| --- | --- | --- |
| `x.toDateString()` | missed | caught: toDateString |
| `x.toTimeString()` | missed | caught: toTimeString |
| `x.toUTCString()` | missed | caught: toUTCString |
| `x.toGMTString()` | missed | caught: toGMTString |
| `x.toJSON().slice(0, 10)` | missed | caught: toJSON() cut with slice |
| `x.toJSON().split("T")[0]` | missed | caught: toJSON() cut with split |
| `x.toJSON().substring(0, 10)` | missed | caught: toJSON() cut with substring |
| `const json = new Date().toJSON()` then `json.slice(0, 10)` | missed | caught: toJSON() cut with slice |
| `/…/.exec(new Date().toJSON())` | missed | caught: toJSON() cut with a pattern |
| `day + " " + month + " " + year` | missed | caught: date words built from their parts |
| `dd + "/" + mm + "/" + yyyy` | missed | caught: date words built from their parts |

The 21 DA.1 plants are still caught. Still allowed: `year + "-" + month`, `first + " " + last`, `years + " years and " + months + " months"`, money and plain numbers.

**Layout tests on the DA.1 layout.** Run in a copy of `d70e6c5`, with only the shape of `rows` adapted so the test could read it:
- Hours 8:30 am to 11:59 pm with a 6:30 am appointment: fails (a `24:00` row; the grid runs past midnight).
- 50 minutes at 11:55 pm: fails ("at least 24 px tall (12), 15-minute rows").
- Random days: 265 of 2,000 broke a rule (262 ran past midnight, 86 had a `24:00` row, 3 had a block with no height).

**Random days on the fixed layout.** 2,000 days from seed `20261228`, 0 to 8 appointments (all nine counts seen, including 0 and 8), starts in 5-minute steps over the whole day, lengths 10 to 90 minutes, about 30% cancelled, row lengths 15, 20, 30, 45 and 60 (all seen), both overlap kinds (both seen), and practitioner hours from 6:00–10:30 am to 5:00 pm–11:59 pm. Every day passes: each appointment drawn or counted exactly once; no block covers another in its lane or leaves the grid; every height above 0; no cancelled block drawn over a hidden booked one it overlaps; no row at or after midnight; rows add up to the grid.

**Calendar DOM test without the fixes.** On the DA.1 component there is no solid box and "+N" is a separate link, so the new block checks fail.

## 3. What I saw at each width

The calendar page needs sign-in and a database, which this VM doesn't have, so I drew the real `CalendarControls` and `CalendarTimedGrid` to static HTML with the app's Tailwind CSS (a temporary script, now deleted) and opened them in Chrome at 320, 375, 700 and 1200 px. Week and Day (four days) had: a booked and a cancelled appointment from 10:30 to 11:20; booked and cancelled at 9:00; three at 9:00; a booked and a cancelled appointment at 6:30 pm in shaded unavailable time; and 50 minutes at 11:55 pm with hours to 11:59 pm.
- **320 and 375 px (phone).** The 10:30 booked block has no hour line through the name; the only line through a name is the cancelled block's own strike-through. The 6:30 pm blocks show no shading through them. Wednesday shows the booked one with "+1", Thursday one with "+2". The whole block is the link. "+1"/"+2" are whole; at 320 px the name shrinks to "A". The 11:55 pm block is 24 px, inside the grid at the bottom. The last row is 11:00 pm; no midnight row. Nothing runs past the screen.
- **700 px (still the phone layout, below 768 px).** As above, with more of each name.
- **1200 px (computer).** Blocks side by side, booked first; solid backgrounds, no hour lines or shading through them. The last row is 11:30 pm; the 11:55 pm block sits whole at the bottom.
- Day views at every width: each block solid, opens its appointment, nothing past the screen.

Measured at every width: each placed box's background is opaque white (`oklch(1 0 0)`), the link fills its box exactly, "+N" is never cut, no block is under 24 px or past the grid, and no page scrolls sideways.

## 4. Checks run, with results

All run after `rm -rf .next`, on the final code:
- `npx tsc --noEmit` — passes.
- `npm run test:guards` — passes, including `lib/calendar/layout.selftest.ts`, the calendar DOM test and the date guard.
- Every self-test except `lib/reports/tom-example-db.selftest.ts`: 197 run (196 tracked before this round, plus `lib/calendar/layout.selftest.ts`), 197 pass.
- `npx eslint .` — 21 errors, 55 warnings: the same messages as `main`.
- `npm run build` — passes.

## 5. Choices and anything unsure

- When a late block needs room, the block above it in the same lane is shortened (to 24 px first, and only to 1 px if nothing else works) rather than moving every block up the day. Only very dense days (many short appointments back to back right at the top or bottom of the grid) get blocks under 24 px; the random test checks that they never cover each other or leave the grid.
- A last row cut short at midnight is drawn shorter than 48 px (for example 8:30 am to 11:59 pm with hour rows: the 11:30 pm row is 24 px).
- The name in a "+N" block is cut to a letter or two at 320 px, so "+N" stays whole as asked. The accessible name carries the full name.

## Privacy impact

None. No new data, field, log, service or flow. Tests and screenshots use made-up names.
