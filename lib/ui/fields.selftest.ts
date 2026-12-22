/**
 * FD.3 field templates: cut-off, clearing, None, decimals, one tick look.
 * Reads source and pure helpers only (no database).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  realChoiceCount,
  singleChoiceDropdownShowsEmpty,
  singleChoiceUsesDropdown,
  stepAllowsDecimals,
} from "@/lib/ui/field-choice"

const root = join(import.meta.dirname, "../..")

function source(rel: string): string {
  return readFileSync(join(root, rel), "utf8")
}

const six = Array.from({ length: 6 }, (_, i) => ({ value: `v${i}` }))
const seven = Array.from({ length: 7 }, (_, i) => ({ value: `v${i}` }))

assert.equal(realChoiceCount([{ value: "" }, ...six]), 6)
assert.equal(singleChoiceUsesDropdown(six), false, "6 choices stay rows")
assert.equal(singleChoiceUsesDropdown(seven), true, "7 choices become a dropdown")
assert.equal(singleChoiceUsesDropdown(six, true), true, "a growing list is a dropdown")

const single = source("components/shared/fields/single-choice-field.tsx")
assert.match(single, /singleChoiceUsesDropdown/)
assert.match(single, /clearable/)
assert.match(single, /singleChoiceDropdownShowsEmpty/)
assert.match(single, /value=\{current\}/)

// Required dropdown, 7+ options, no value: Select… is shown (controlled and uncontrolled both use current).
assert.equal(singleChoiceDropdownShowsEmpty("", true, false), true)
assert.equal(singleChoiceDropdownShowsEmpty("", false, false), true)
// With a value, a required dropdown has no empty option.
assert.equal(singleChoiceDropdownShowsEmpty("behaviour", true, false), false)
// An existing empty choice is not doubled.
assert.equal(singleChoiceDropdownShowsEmpty("", true, true), false)

const funding = source("components/funding/funding-approval-form.tsx")
assert.match(funding, /id="form_kind"[\s\S]*?required[\s\S]*?clearable=\{false\}/)

const tickControl = source("components/assessments/form/element-control.tsx")
assert.match(tickControl, /requiredMark=\{showRequiredMark\}/)
const tickField = source("components/shared/fields/tick-field.tsx")
assert.match(tickField, /requiredMark \?/)

const radios = source("components/shared/fields/radio-option-list.tsx")
assert.match(radios, /clearable && selected === next/)
assert.match(radios, /Backspace/)
assert.match(radios, /value=\{selected\}/)

assert.equal(stepAllowsDecimals("0.01"), true)
assert.equal(stepAllowsDecimals(1), false)
assert.equal(stepAllowsDecimals(undefined), false)
assert.match(source("components/shared/fields/number-field.tsx"), /stepAllowsDecimals/)
assert.match(source("components/shared/fields/number-field.tsx"), /"decimal"/)

const tick = source("components/shared/fields/tick-field.tsx")
const multi = source("components/shared/fields/multi-choice-field.tsx")
const box = source("components/shared/fields/tick-box.tsx")
assert.match(tick, /TickBox/)
assert.match(multi, /TickBox/)
assert.match(box, /tickBoxClassName/)
assert.match(source("components/shared/fields/select-class.ts"), /tickBoxClassName/)

console.log("fields.selftest.ts: ok")
