/**
 * FD.3 field templates: rows or dropdown, clearing, None, decimals, one tick look.
 * Reads source and pure helpers only (no database).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  singleChoiceDropdownShowsEmpty,
  singleChoiceUsesDropdown,
  stepAllowsDecimals,
} from "@/lib/ui/field-choice"

const root = join(import.meta.dirname, "../..")

function source(rel: string): string {
  return readFileSync(join(root, rel), "utf8")
}

const seven = Array.from({ length: 7 }, (_, i) => ({ value: `v${i}` }))
const ten = Array.from({ length: 10 }, (_, i) => ({ value: `v${i}` }))

assert.equal(singleChoiceUsesDropdown(), false, "7 and 10 fixed choices stay rows")
assert.equal(singleChoiceUsesDropdown(false), false, "a fixed list stays rows")
assert.equal(singleChoiceUsesDropdown(true), true, "a growing list is a dropdown at any count")
assert.equal(seven.length, 7)
assert.equal(ten.length, 10)

const single = source("components/shared/fields/single-choice-field.tsx")
assert.match(single, /singleChoiceUsesDropdown/)
assert.match(single, /RadioOptionList/)
assert.match(single, /clearable/)
assert.match(single, /singleChoiceDropdownShowsEmpty/)
assert.match(single, /value=\{current\}/)
assert.doesNotMatch(source("lib/ui/field-choice.ts"), /SINGLE_CHOICE_ROW_MAX/)

// Required dropdown, no value: Select… is shown.
assert.equal(singleChoiceDropdownShowsEmpty("", true, false), true)
assert.equal(singleChoiceDropdownShowsEmpty("", false, false), true)
assert.equal(singleChoiceDropdownShowsEmpty("behaviour", true, false), false)
assert.equal(singleChoiceDropdownShowsEmpty("", true, true), false)

const funding = source("components/funding/funding-approval-form.tsx")
assert.match(funding, /id="form_kind"[\s\S]*?required[\s\S]*?clearable=\{false\}/)

const tickControl = source("components/assessments/form/element-control.tsx")
assert.match(tickControl, /requiredMark=\{showRequiredMark\}/)
assert.match(tickControl, /onActivate=\{\(\) => onActivate\?\.\(\)\}/)
assert.match(tickControl, /clearable=\{false\}/)
const tickField = source("components/shared/fields/tick-field.tsx")
assert.match(tickField, /requiredMark \?/)

// A pre-filled 9-choice assessment answer is confirmed by tapping the selected row.
const radios = source("components/shared/fields/radio-option-list.tsx")
assert.match(radios, /onOptionActivate\?\.\(option\.value\)/)
assert.match(radios, /clearable=\{canClear\}|clearable/)
const assessmentChoice = source("components/assessments/form/element-control.tsx")
assert.match(assessmentChoice, /onActivate=\{\(\) => onActivate\?\.\(\)\}/)
assert.match(assessmentChoice, /clearable=\{false\}/)
assert.doesNotMatch(assessmentChoice, /\bgrows\b/)
const behaviour = source("db/seed-mse.ts").match(
  /key: "mse_behaviour"[\s\S]*?options: opts\(\[([\s\S]*?)\]\)/
)
assert.ok(behaviour, "MSE Behaviour is seeded")
assert.equal((behaviour[1].match(/"/g) ?? []).length / 2, 9, "MSE Behaviour has 9 choices")
assert.match(single, /singleChoiceUsesDropdown\(grows\)/)
assert.doesNotMatch(single, /options\.length/)
assert.match(single, /RadioOptionList/)

const demographics = source("components/client-background/demographics-section.tsx")
for (const id of ["sexual_orientation", "housing_type", "education_level", "work_status"]) {
  assert.match(demographics, new RegExp(`<SingleChoiceField[\\s\\S]*?id="${id}"`))
  assert.doesNotMatch(demographics, new RegExp(`<SelectField[\\s\\S]*?id="${id}"`))
}
assert.match(
  demographics,
  /sexualOrientationOther:\s*sexualOrientation === "another"/,
)
assert.match(demographics, /value\.sexualOrientation === "another"/)
assert.match(demographics, /withWorkStatus\(value, next as WorkStatus \| ""\)/)
assert.match(demographics, /employedWorkStatus\(value\.workStatus\)/)
assert.match(demographics, /value\.workStatus === "other"/)
assert.match(
  demographics,
  /sexualOrientation:\s*sexualOrientation as IdentityFields\["sexualOrientation"\]/,
)
assert.match(demographics, /onChange=\{\(next\) => onChange\(\{ \.\.\.value, housingType: next \}\)\}/)
assert.match(demographics, /onChange=\{\(next\) => onChange\(\{ \.\.\.value, level: next \}\)\}/)
assert.match(
  source("lib/client-background/sanitize.ts"),
  /level: str\(raw\.level\)/
)

const selectField = source("components/shared/fields/select-field.tsx")
const dropdown = source("components/shared/fields/dropdown.tsx")
const fieldLook = source("lib/ui/field-look.ts")
assert.match(fieldLook, /appearance-none/)
assert.match(fieldLook, /h-11/)
assert.match(fieldLook, /min-h-11/)
assert.match(selectField, /Dropdown/)
assert.doesNotMatch(dropdown, /\bempty\b/)
assert.match(fieldLook, /option\[value=''\]:checked/)
assert.match(fieldLook, /bg-muted/)
assert.doesNotMatch(source("components/shared/fields/index.ts"), /Dropdown/)
assert.equal((dropdown.match(/<ChevronDown/g) ?? []).length, 1)
assert.match(dropdown, /aria-hidden/)
assert.match(fieldLook, /pointer-events-none/)
assert.match(dropdown, /disabled && "opacity-50"/)
assert.match(fieldLook, /pr-8/)

assert.match(radios, /onClickCapture/)
assert.match(radios, /event\.target instanceof HTMLInputElement/)
assert.match(radios, /event\.stopPropagation\(\)/)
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
assert.match(tick, /AnswerRow/)
assert.match(multi, /AnswerRow/)
assert.match(source("components/shared/fields/radio-option-list.tsx"), /AnswerRow/)
assert.doesNotMatch(tick, /TickBox/)
assert.doesNotMatch(multi, /TickBox/)
assert.match(box, /fieldTickBoxLook/)
assert.match(fieldLook, /fieldTickBoxLook/)

const fieldSource = source("components/shared/fields/field.tsx")
const controlAt = fieldSource.indexOf("children(control)")
const helpAt = fieldSource.indexOf("{error ?")
const actionAt = fieldSource.indexOf("{action ?")
assert.ok(controlAt > 0 && helpAt > controlAt && actionAt > helpAt, "control, then help or error, then action")
assert.match(fieldSource, /w-full/)
assert.doesNotMatch(fieldSource, /action \?[\s\S]*flex-1/)
assert.match(source("components/shared/fields/select-field.tsx"), /action=\{action\}/)
assert.match(source("components/shared/fields/text-field.tsx"), /action=\{action\}/)
assert.doesNotMatch(source("components/shared/fields/select-field.tsx"), /className\?:/)
assert.doesNotMatch(source("components/shared/fields/text-field.tsx"), /className\?:/)
assert.doesNotMatch(source("components/shared/fields/long-text-field.tsx"), /className\?:/)
assert.doesNotMatch(source("components/shared/fields/long-text-field.tsx"), /controlClassName\?:/)

const professions = source("components/contacts/professions-manager.tsx")
assert.match(professions, /action=\{[\s\S]*type="submit"[\s\S]*Add profession/)
const claimTypes = source("components/funding/claim-types-manager.tsx")
assert.match(claimTypes, /action=\{[\s\S]*type="submit"[\s\S]*Add claim type/)
assert.match(claimTypes, /type="submit"[\s\S]*Save[\s\S]*Cancel/)
const fundingForm = source("components/funding/funding-approval-form.tsx")
assert.match(fundingForm, /id="claim_id"[\s\S]*action=\{[\s\S]*\+ Add claim/)
assert.match(fundingForm, /claims\/new/)
assert.match(fundingForm, /id="referrer_id"[\s\S]*action=\{[\s\S]*setAddingProfessional\(true\)[\s\S]*\+ Add professional/)

console.log("fields.selftest.ts: ok")
