# Round BT.1.4 — one answer row

Branch `test/bt1-buttons` from `b41f9c8626c73beffd8f332a3b3730b39f2841bf`. `main` is still `51027697ac7a883142cf7ab5dd587ee9f20d5038`. Pushed only. No pull request. Not merged. No migration. No database writes.

## 1. What changed

- `components/shared/fields/answer-row.tsx` — one row for a circle or a tick. The place for the control is one line high (`h-[1lh]`, same text size and line height as the words) and centres the control. The words sit beside it.
- `RadioOptionList`, `MultiChoiceField` and `TickField` use `AnswerRow`. None of them places its own circle, tick or words.
- `lib/ui/field-look.ts` — one answer-row look. The tick row look is gone. The circle and the tick are `block`.
- `components/ui/checkbox.tsx` and `fieldChoiceLook` are deleted. Nothing used them.
- `components/shared/fields/field.tsx` — when the action holds a `ButtonRow`, the slot is full width below 640 px.
- The fields guard and the button guard read class pieces inside a template string, a `+` join and `.concat`.
- The fields guard fails when `RadioGroupItem` or `TickBox` is drawn outside `AnswerRow` or the report appointments table, when `AnswerRow` is used outside the three choice fields, and when a margin, `top`, `translate` or `self-` class sits on the circle, the tick, or the place round them.

The Yes and No buttons in the interview, and the ticks in the report appointments table, are unchanged.

A tap, clearing a choice by tapping it again, the keyboard, names, ids, values, and screen-reader names are unchanged.

## 2. Measurements

Temporary page `app/q/fdtest`, invented wording, then deleted. Chromium and WebKit, at 320, 375 and 1200 px.

The middle of the circle or tick, against the middle of the first line of the words, was 0 px apart in every row, in both browsers, at every width. That includes rows whose words wrap. At 320 and 375 px the long words wrapped to three lines. At 1200 px they wrapped to two, because the column is wider, and the circle still sat on the first line.

The same circle, before and after it was chosen, moved 0 px.

On one-line rows, the space above the words and the space below were equal, 0 px apart. One-line rows were 48 px high at 320 and 375 px, and 45 px at 1200 px.

At 375 px, "+ Add profession" filled the field action, 343 px wide in a 343 px row.

## 3. Look

I looked at the screenshots. Circles and ticks sit with the words, chosen and not chosen. The chosen circle does not drop. Error rows keep the red border. Disabled rows are faded. Duration on the approval type form lines up. The profession add button is full width on the phone.

## 4. Planted faults

Each was planted in a real file, caught, and put back. After the last restore both guards passed.

| Plant | Result |
| --- | --- |
| `RadioGroupItem` in `radio-option-list.tsx` | caught |
| `TickBox` in `tick-field.tsx` | caught |
| `AnswerRow` on the login page | caught |
| `mt-0.5` on the control place | caught |
| `` className={`${fieldSelectLook()} h-9`} `` | caught |
| button class from a template, `+`, and `.concat` | caught |

Both guards stay under 10 seconds. The button guard took about 5 seconds.

## 5. Checks

- `npx tsc --noEmit`: pass
- `npm run test:guards`: pass
- `npm run build`: pass
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts`: 181 ran, 0 failed
- `npx eslint .`: 23 errors, 57 warnings

## 6. Comparison with `main`

What each choice saves is the same. The row, the ids, the values and the tap behaviour are unchanged. The circle and the tick now sit with the words.

## 7. Choices

- An uncontrolled tick keeps its own checked state, so the chosen look still follows the tick. The value it saves is unchanged.
- `TickField` now uses the same chosen, error and disabled look as the other two.

## Privacy

None. No new field, log, or client data. The temporary page used invented wording and was deleted.
