import assert from "node:assert/strict"

import {
  acceptClientChangesButtonLabel,
  applyClientField,
  clientFieldDisplayLabel,
  CLIENT_FIELD_KEYS,
  clientFieldStates,
  clientFieldStatesForItem,
  compareClientField,
  isClientFieldKey,
  waitingClientFields,
  waitingClientFieldsForSection,
  type ClientFieldKey,
} from "@/lib/client-background/interview-client-fields"
import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import { emptyDemographics, type Demographics } from "@/lib/client-background/types"
import {
  emptyInterviewAnswers,
  prefillAnswersForReview,
  sanitizeInterviewAnswers,
  setClientDecision,
  type InterviewAnswersJson,
} from "@/lib/client-background/interview-answers"

function check(name: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, name)
  console.log(`ok — ${name}`)
}

const emptyDemo = emptyDemographics()
const suggestions: ClientBackgroundSuggestions = {
  identity: {
    pronouns: { label: "he/him", apply: "he/him" },
    sex: { label: "Male", apply: "Male" },
  },
  education: {},
  occupation: {
    financialConcerns: { label: "Yes", apply: true },
  },
  living: {
    housingType: { label: "Own home", apply: "Own home" },
    whoLivesWithLabel: "a partner, children",
  },
}

check(
  "no client answer → null",
  compareClientField("identity.religion", suggestions, emptyDemo),
  null
)
check(
  "file empty → empty",
  compareClientField("identity.pronouns", suggestions, emptyDemo),
  { label: "he/him", kind: "empty" }
)

const withPronouns = {
  ...emptyDemo,
  identity: { ...emptyDemo.identity, pronouns: "he/him" },
}
check(
  "same as file → same",
  compareClientField("identity.pronouns", suggestions, withPronouns),
  { label: "he/him", kind: "same" }
)

const differentPronouns = {
  ...emptyDemo,
  identity: { ...emptyDemo.identity, pronouns: "she/her" },
}
check(
  "different → different",
  compareClientField("identity.pronouns", suggestions, differentPronouns),
  { label: "he/him", kind: "different" }
)

const states = clientFieldStates(suggestions, differentPronouns, {})
const waiting = waitingClientFields(states)
assert.ok(
  waiting.some((s) => s.fieldKey === "identity.pronouns" && s.kind === "different"),
  "pronouns waiting"
)
assert.ok(
  waiting.some((s) => s.fieldKey === "identity.sex" && s.kind === "empty"),
  "sex waiting empty"
)
assert.ok(
  waitingClientFieldsForSection(states, 5).length >= 2,
  "section 5 (gender and sexuality) has waiting fields"
)
assert.equal(waitingClientFieldsForSection(states, 1).length, 0, "section 1 no client fields")
console.log("ok — waiting fields by section")

const decided = clientFieldStates(suggestions, differentPronouns, {
  "identity.pronouns": { choice: "kept", at: "2026-01-01T00:00:00.000Z" },
})
assert.equal(
  waitingClientFields(decided).some((s) => s.fieldKey === "identity.pronouns"),
  false,
  "kept stops waiting"
)
console.log("ok — Keep stops waiting")

check(
  "display label multi-field",
  clientFieldDisplayLabel("identity.pronouns", "he/him"),
  "Pronouns · he/him"
)
check(
  "display label financial is plain (row names it)",
  clientFieldDisplayLabel("occupation.financialConcerns", "Yes"),
  "Yes"
)
check("accept button singular", acceptClientChangesButtonLabel(1), "Accept 1 client change and confirm")
check(
  "accept button plural",
  acceptClientChangesButtonLabel(3),
  "Accept 3 client changes and confirm"
)

let answers = emptyInterviewAnswers()
answers = setClientDecision(answers, "identity.pronouns", "used", "2026-06-01T00:00:00.000Z")
check("setClientDecision records used", answers.clientDecisions["identity.pronouns"], {
  choice: "used",
  at: "2026-06-01T00:00:00.000Z",
})

const source: InterviewAnswersJson = {
  version: 1,
  items: { s3_identity: { value: "confirmed", confirmed: true } },
  sections: { "3": { confirmed: true, confirmedAt: "2026-01-01T00:00:00.000Z" } },
  clientDecisions: {
    "identity.pronouns": { choice: "kept", at: "2026-01-01T00:00:00.000Z" },
  },
}
const review = prefillAnswersForReview(source)
check("review prefill drops clientDecisions", review.clientDecisions, {})
check("review prefill drops sections", review.sections, {})

const sanitized = sanitizeInterviewAnswers({
  version: 1,
  items: {},
  clientDecisions: {
    "identity.sex": { choice: "used", at: "2026-02-02T00:00:00.000Z" },
    bad: { choice: "maybe", at: "x" },
  },
})
check("sanitize keeps valid decision", sanitized.clientDecisions["identity.sex"], {
  choice: "used",
  at: "2026-02-02T00:00:00.000Z",
})
check("sanitize drops bad decision", sanitized.clientDecisions.bad, undefined)

// --- Field states: same / empty / different / none, with decisions ---

function stateOf(
  fieldKey: ClientFieldKey,
  demographics: Demographics,
  decisions: Parameters<typeof clientFieldStates>[2] = {}
) {
  const state = clientFieldStates(suggestions, demographics, decisions).find((s) => s.fieldKey === fieldKey)!
  return { kind: state.kind, decision: state.decision, waiting: state.waiting }
}

const fileWithSex = { ...emptyDemo, identity: { ...emptyDemo.identity, sex: "Male", pronouns: "she/her" } }
check("state same: not waiting", stateOf("identity.sex", fileWithSex), {
  kind: "same",
  decision: null,
  waiting: false,
})
check("state empty: waiting", stateOf("identity.sex", emptyDemo), { kind: "empty", decision: null, waiting: true })
check("state different: waiting", stateOf("identity.pronouns", fileWithSex), {
  kind: "different",
  decision: null,
  waiting: true,
})
check("state none: no client answer, not waiting", stateOf("identity.religion", fileWithSex), {
  kind: "none",
  decision: null,
  waiting: false,
})
check(
  "state different + kept: still different, not waiting",
  stateOf("identity.pronouns", fileWithSex, { "identity.pronouns": { choice: "kept", at: "x" } }),
  { kind: "different", decision: "kept", waiting: false }
)
check(
  "state empty + kept: stays empty, not waiting",
  stateOf("identity.sex", emptyDemo, { "identity.sex": { choice: "kept", at: "x" } }),
  { kind: "empty", decision: "kept", waiting: false }
)
check(
  "a decision without a client answer is ignored",
  stateOf("identity.religion", fileWithSex, { "identity.religion": { choice: "kept", at: "x" } }),
  { kind: "none", decision: null, waiting: false }
)
check(
  "states for one item",
  clientFieldStatesForItem(clientFieldStates(suggestions, fileWithSex, {}), "s3_financial").map((s) => s.fieldKey),
  ["occupation.financialConcerns"]
)
check(
  "section 10 (living situation) waiting: housing type empty",
  waitingClientFieldsForSection(clientFieldStates(suggestions, emptyDemo, {}), 10).map((s) => s.fieldKey),
  ["living.housingType"]
)
check(
  "section 5 waiting stops once every field is decided",
  waitingClientFieldsForSection(
    clientFieldStates(suggestions, differentPronouns, {
      "identity.sex": { choice: "used", at: "x" },
      "identity.pronouns": { choice: "kept", at: "x" },
      "occupation.financialConcerns": { choice: "kept", at: "x" },
    }),
    5
  ),
  []
)

// whoLivesWithLabel is display-only — not a Use client's / Keep field.
check(
  "who lives with is not a client field key",
  (CLIENT_FIELD_KEYS as readonly string[]).includes("living.livesWith"),
  false
)

// Stale AZ.0 keys are ignored safely.
check("stale necessities key is not a client field", isClientFieldKey("occupation.necessities"), false)
check("stale employer key is not a client field", isClientFieldKey("occupation.employer"), false)
const staleDecisions = clientFieldStates(suggestions, fileWithSex, {
  "occupation.necessities": { choice: "kept", at: "x" },
  "occupation.employer": { choice: "used", at: "x" },
})
check(
  "stale necessities/employer decisions produce no stray waiting lines",
  waitingClientFields(staleDecisions)
    .map((s) => s.fieldKey as string)
    .filter((key) => key === "occupation.necessities" || key === "occupation.employer"),
  []
)

// Client Yes / No → purple line with Use client's / Keep.
check(
  "client Yes with empty file → empty (Use client's / Keep)",
  compareClientField("occupation.financialConcerns", suggestions, emptyDemo),
  { label: "Yes", kind: "empty" }
)
check(
  "client Yes with file No → different",
  compareClientField("occupation.financialConcerns", suggestions, {
    ...emptyDemo,
    occupation: { ...emptyDemo.occupation, financialConcerns: false },
  }),
  { label: "Yes", kind: "different" }
)
check(
  "client Yes with file Yes → same",
  compareClientField("occupation.financialConcerns", suggestions, {
    ...emptyDemo,
    occupation: { ...emptyDemo.occupation, financialConcerns: true },
  }),
  { label: "Yes", kind: "same" }
)
const noSuggestions: ClientBackgroundSuggestions = {
  ...suggestions,
  occupation: { financialConcerns: { label: "No", apply: false } },
}
check(
  "client No with empty file → empty",
  compareClientField("occupation.financialConcerns", noSuggestions, emptyDemo),
  { label: "No", kind: "empty" }
)
check(
  "prompt-only in_person is not a Use client's field",
  compareClientField(
    "occupation.financialConcerns",
    {
      ...suggestions,
      occupation: { financialConcerns: { label: "I'd rather talk about it in person" } },
    },
    emptyDemo
  ),
  null
)

// --- applyClientField: values come from the self-report; result matches the client ---

const full: ClientBackgroundSuggestions = {
  identity: {
    sex: { label: "Female", apply: "Female" },
    genderIdentity: { label: "Non-binary", apply: "Non-binary" },
    pronouns: { label: "they/them", apply: "they/them" },
    sexualOrientation: { label: "Bisexual", apply: { sexualOrientation: "bisexual", sexualOrientationOther: "" } },
    bornInAustralia: { label: "No", apply: false },
    countryOfBirth: { label: "Greece", apply: "Greece" },
    ageOnArrival: { label: "10", apply: 10 },
    aboriginalTorresStrait: { label: "No", apply: "no" },
    raceEthnicity: { label: "Yes — Greek Australian", apply: { value: true, detail: "Greek Australian" } },
    religion: { label: "Yes — Orthodox", apply: { value: true, detail: "Orthodox" } },
    primaryLanguage: { label: "Yes — Greek", apply: { value: true, detail: "Greek" } },
    disability: { label: "Yes — ADHD", apply: { value: true, detail: "ADHD" } },
    accessibilityNeeds: { label: "Ramp", apply: "Ramp" },
  },
  education: {
    level: { label: "Bachelor degree", apply: "Bachelor degree" },
    fieldOfStudy: { label: "Nursing", apply: "Nursing" },
    currentlyStudying: { label: "No", apply: { value: false, detail: "" } },
    disruption: { label: "Yes — illness", apply: { value: true, detail: "illness" } },
  },
  occupation: {
    workStatus: { label: "Full-time", apply: { workStatus: "full_time", workStatusOther: "" } },
    role: { label: "Nurse", apply: "Nurse" },
    previousJob: { label: "Barista", apply: { role: "Barista" } },
    financialConcerns: { label: "Yes", apply: true },
  },
  living: {
    housingType: { label: "Private rental", apply: "Private rental" },
    housingStability: { label: "Stable", apply: "Stable" },
    whoLivesWithLabel: "a partner",
  },
}

let applied: Demographics = emptyDemographics()
for (const fieldKey of [
  "identity.sex",
  "identity.genderIdentity",
  "identity.pronouns",
  "identity.sexualOrientation",
  "identity.bornInAustralia",
  "identity.countryOfBirth",
  "identity.ageOnArrival",
  "identity.aboriginalTorresStrait",
  "identity.raceEthnicity",
  "identity.religion",
  "identity.primaryLanguage",
  "identity.disability",
  "identity.accessibilityNeeds",
  "education.level",
  "education.fieldOfStudy",
  "education.currentlyStudying",
  "education.disruption",
  "occupation.workStatus",
  "occupation.role",
  "occupation.previousJob",
  "occupation.financialConcerns",
  "living.housingType",
  "living.housingStability",
] as const) {
  const result = applyClientField(fieldKey, full, applied)
  assert.ok(result.ok, `apply ${fieldKey}: ${result.ok ? "" : result.error}`)
  applied = result.demographics
  assert.equal(compareClientField(fieldKey, full, applied)?.kind, "same", `${fieldKey} same after Use`)
}
console.log("ok — every client field applies and then matches")
check("apply writes the self-report value", applied.identity.pronouns, "they/them")
check("apply gender keeps genderDiffersFromSex in step", applied.identity.genderDiffersFromSex, true)
check("apply yes/no detail", [applied.identity.disability, applied.identity.disabilityDetail], [true, "ADHD"])
check("apply access needs", applied.identity.accessibilityNeeds, "Ramp")
check("apply financialConcerns", applied.occupation.financialConcerns, true)
check("apply previous job appends role only", applied.occupation.previousJobs.map((job) => [job.role, job.employer]), [
  ["Barista", ""],
])
applyClientField("identity.sex", full, emptyDemo)
check("apply doesn't change the record it was given", emptyDemo.identity.sex, "")

const unemployedFile = {
  ...emptyDemo,
  occupation: { ...emptyDemo.occupation, workStatus: "unemployed" as const },
}
const roleBlocked = applyClientField("occupation.role", full, unemployedFile)
assert.equal(roleBlocked.ok, false, "role needs an employed work status")
assert.match(roleBlocked.ok ? "" : roleBlocked.error, /work status/)
console.log("ok — role refuses without an employed work status")
check(
  "apply without a client answer refuses",
  applyClientField("identity.religion", suggestions, emptyDemo),
  { ok: false, error: "The client didn't answer this in the self-report." }
)
check("apply with no self-report refuses", applyClientField("identity.sex", null, emptyDemo).ok, false)

console.log("interview-client-fields.selftest.ts: ok")
