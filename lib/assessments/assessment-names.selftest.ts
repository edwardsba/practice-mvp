/**
 * DB-free selftest for assessment name helpers (AT-2).
 */

import assert from "node:assert/strict"

import {
  clientFacingNameOf,
  formalNameOf,
  nicknameOf,
  resultInstructionsOf,
  templateLabelOf,
} from "@/lib/assessments/assessment-names"
import { TB1_NAMES_BY_CODE } from "@/db/tb1-assessment-names"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

check(
  "nicknameOf returns nickname",
  nicknameOf({ nickname: "GAD-7" }),
  "GAD-7"
)

check(
  "formalNameOf returns formal name",
  formalNameOf({
    formalName: "Generalised Anxiety Disorder 7-item (GAD-7)",
  }),
  "Generalised Anxiety Disorder 7-item (GAD-7)"
)

check(
  "clientFacingNameOf returns trimmed client-facing name",
  clientFacingNameOf({
    clientFacingName: "  Anxiety  ",
    clientCompletable: true,
    assessmentCode: "GAD7",
  }),
  "Anxiety"
)

assert.throws(
  () =>
    clientFacingNameOf({
      clientFacingName: null,
      clientCompletable: true,
      assessmentCode: "GAD7",
    }),
  /client-completable but has no client_facing_name/,
  "clientFacingNameOf throws when client-completable and missing"
)
console.log("ok — clientFacingNameOf throws when client-completable and missing")

assert.throws(
  () =>
    clientFacingNameOf({
      clientFacingName: "   ",
      clientCompletable: true,
      assessmentCode: "PHQ9",
    }),
  /client-completable but has no client_facing_name/,
  "clientFacingNameOf throws on whitespace-only when client-completable"
)
console.log("ok — clientFacingNameOf throws on whitespace-only when client-completable")

assert.throws(
  () =>
    clientFacingNameOf({
      clientFacingName: null,
      clientCompletable: false,
      assessmentCode: "LRAMP",
    }),
  /has no client_facing_name/,
  "clientFacingNameOf throws when non-client-completable and missing"
)
console.log("ok — clientFacingNameOf throws when non-client-completable and missing")

check(
  "templateLabelOf questionnaire",
  templateLabelOf("questionnaire"),
  "Questionnaire"
)
check(
  "templateLabelOf practitioner_assessment",
  templateLabelOf("practitioner_assessment"),
  "Practitioner assessment"
)
check(
  "templateLabelOf client_form",
  templateLabelOf("client_form"),
  "Client form"
)
check(
  "templateLabelOf imported",
  templateLabelOf("imported"),
  "Imported"
)

console.log("assessment-names.selftest.ts: ok")

// AT-28: the type decides whether a result shows the instructions.
const words = "Over the last 2 weeks"
check(
  "a questionnaire's result shows its instructions",
  resultInstructionsOf({ template: "questionnaire", instructions: ` ${words} ` }),
  words
)
for (const template of ["practitioner_assessment", "client_form", "imported", "unknown"]) {
  check(
    `a ${template} result never shows instructions`,
    resultInstructionsOf({ template, instructions: words }),
    null
  )
}
check(
  "blank instructions show nothing",
  [null, undefined, "  "].map((instructions) =>
    resultInstructionsOf({ template: "questionnaire", instructions })
  ),
  [null, null, null]
)
// Every questionnaire has instructions. ASQ is a known gap until Ben settles
// its wording (29 Dec 2026); take it out of this list when it has some.
check(
  "the only questionnaire with no instructions is ASQ",
  Object.entries(TB1_NAMES_BY_CODE)
    .filter(([, row]) => row.template === "questionnaire" && !row.instructions?.trim())
    .map(([code]) => code),
  ["ASQ"]
)
