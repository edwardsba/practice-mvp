/**
 * MD.1: list maxItems, intake prescribers, and old answers over the limit.
 */
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { INTAKE_ELEMENTS } from "@/lib/assessments/definitions/intake"
import {
  listAtItemLimit,
  listCardTitle,
  listMaxItems,
  parseFormListConfig,
  serializePersonListEntry,
} from "@/lib/assessments/form-lists"
import { validateAnswers } from "@/lib/assessments/form-rules"
import { buildAnswerSections } from "@/lib/assessments/answer-rows"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

check(
  "parseFormListConfig keeps a whole-number maxItems",
  parseFormListConfig({ maxItems: 1 })?.maxItems,
  1
)
check(
  "parseFormListConfig drops a bad maxItems",
  parseFormListConfig({ addButtonLabel: "+ Add", maxItems: 0 })?.maxItems,
  undefined
)

const prescribers = INTAKE_ELEMENTS.find((element) => element.elementKey === "in_prescribers")
check("in_prescribers uses maxItems 1", prescribers?.listConfig?.maxItems, 1)
check("intake at the limit hides another add", listAtItemLimit(1, prescribers?.listConfig), true)
check("cleared intake list is under the limit", listAtItemLimit(0, prescribers?.listConfig), false)
check(
  "limit of one untitled card has no number",
  listCardTitle("person", {}, prescribers?.listConfig, 0, { omitNumber: true }),
  "Person"
)

const one = serializePersonListEntry({ lastName: "Patel" })
const two = serializePersonListEntry({ lastName: "Singh" })
check(
  "intake at the limit is accepted",
  validateAnswers(INTAKE_ELEMENTS, {
    in_medication: ["yes"],
    in_prescribers: [one],
  }).some((error) => error.elementKey === "in_prescribers"),
  false
)
check(
  "intake over the limit is refused on the server",
  validateAnswers(INTAKE_ELEMENTS, {
    in_medication: ["yes"],
    in_prescribers: [one, two],
  }).some((error) => error.elementKey === "in_prescribers"),
  true
)

const oldTwo = buildAnswerSections(
  INTAKE_ELEMENTS,
  {
    in_medication: ["yes"],
    in_prescribers: [one, two],
  }
)
const prescriberHeadings = oldTwo
  .flatMap((section) => section.rows)
  .filter((row) => row.kind === "subheading")
  .map((row) => row.label)
check(
  "an old intake answer with two prescribers still shows both",
  prescriberHeadings.filter((label) => label === "Person 1" || label === "Person 2"),
  ["Person 1", "Person 2"]
)

const migration = readFileSync(
  join(import.meta.dirname, "../../db/migrations/0117_one_prescribing_doctor.sql"),
  "utf8"
)
const match = migration.match(
  /list_config_json = '(\{[\s\S]*?\})'::jsonb\nFROM assessment_definitions d[\s\S]*?in_prescribers/
)
assert.ok(match?.[1], "migration 0117 writes in_prescribers list_config_json")
const migrated = parseFormListConfig(JSON.parse(match[1]))
check(
  "the definition in code and the migration match",
  migrated,
  parseFormListConfig(prescribers?.listConfig)
)

check("listMaxItems reads the intake limit", listMaxItems(prescribers?.listConfig), 1)

console.log("list-max-items.selftest.ts: ok")
