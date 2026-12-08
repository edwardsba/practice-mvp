/**
 * DB-free selftest for assessment name helpers (AT-2).
 */

import assert from "node:assert/strict"

import {
  clientFacingNameOf,
  formalNameOf,
  nicknameOf,
  templateLabelOf,
} from "@/lib/assessments/assessment-names"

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
