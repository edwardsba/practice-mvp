/**
 * FD.2.1: both tick looks, both radio looks, empty "None" selection,
 * decimal keypad, and required stars only when asked.
 * Reads source files only (no database).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { numberFieldInputMode } from "@/lib/ui/number-field-input-mode"

const REPO_ROOT = join(import.meta.dirname, "../..")

function read(rel: string): string {
  return readFileSync(join(REPO_ROOT, rel), "utf8")
}

const tick = read("components/shared/fields/tick-field.tsx")
assert.match(tick, /look\?: TickLook/, "TickField has a look setting")
assert.match(tick, /look = "row"/, "TickField defaults to the bordered row look")
assert.match(tick, /const plain = look === "plain"/, "TickField implements the plain look")
assert.match(tick, /When `look="plain"`/, "TickField documents the plain look")

const radio = read("components/shared/fields/radio-option-list.tsx")
assert.match(radio, /look\?: RadioLook/, "RadioOptionList has a look setting")
assert.match(radio, /look = "row"/, "RadioOptionList defaults to rows")
assert.match(radio, /const plain = look === "plain"/, "RadioOptionList implements the plain look")
assert.match(radio, /EMPTY = "__empty__"/, "empty-string options (None) stay selectable")

const single = read("components/shared/fields/single-choice-field.tsx")
assert.match(single, /look\?: RadioLook/, "SingleChoiceField passes look through")
assert.match(single, /value=\{value\}/, "SingleChoiceField passes the value, including empty None")

const field = read("components/shared/fields/field.tsx")
assert.match(field, /showRequiredMark/, "stars are a separate setting")
assert.match(field, /\{showRequiredMark \?/, "stars draw only when showRequiredMark is set")
assert.doesNotMatch(
  field,
  /\{required \?/,
  "required alone must not draw a star"
)

assert.equal(numberFieldInputMode("0.01"), "decimal")
assert.equal(numberFieldInputMode(0.01), "decimal")
assert.equal(numberFieldInputMode("any"), "decimal")
assert.equal(numberFieldInputMode(1), "numeric")
assert.equal(numberFieldInputMode(undefined), "numeric")

console.log("fields-look.selftest.ts: ok")
