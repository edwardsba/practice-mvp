import assert from "node:assert/strict"

import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import {
  emptyInterviewAnswers,
  prefillAnswersForReview,
  type InterviewAnswersJson,
} from "@/lib/client-background/interview-answers"
import {
  acceptClientChangesAndConfirm,
  CLIENT_CHANGES_CHANGED_ERROR,
  decideClientField,
} from "@/lib/client-background/interview-client-decisions"
import {
  clientFieldStates,
  waitingClientFieldsForSection,
} from "@/lib/client-background/interview-client-fields"
import type { InterviewConfirmFile } from "@/lib/client-background/interview-confirm-presence"
import { emptyDemographics, type Demographics, type RelationshipRecord } from "@/lib/client-background/types"

const emptyComms = {
  commsOptOut: false,
  reminderOptOut: false,
  preSessionOptOut: false,
  postSessionOptOut: false,
  adminCommsOptOut: false,
  onlineBookingPermitted: false,
}

/** Confirm file without demographics/relationships (those come from the accept path). */
const emptyConfirmFile: Omit<InterviewConfirmFile, "demographics" | "relationships"> = {
  clientDisplayName: "Test",
  preferredName: null,
  dateOfBirth: null,
  ageLabel: "",
  phone: null,
  email: null,
  address: null,
  comms: emptyComms,
  blocks: [],
  emergencyContacts: [],
  medicalContacts: [],
  claimTypeCodes: [],
}

function check(name: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, name)
  console.log(`ok — ${name}`)
}

const AT = "2026-11-28T00:00:00.000Z"
const suggestions: ClientBackgroundSuggestions = {
  identity: {
    sex: { label: "Male", apply: "Male" },
    pronouns: { label: "he/him", apply: "he/him" },
  },
  education: {},
  occupation: {
    financialConcerns: { label: "Yes", apply: true },
  },
  living: {
    housingType: { label: "Private rental", apply: "Private rental" },
    whoLivesWithLabel: "a partner",
  },
}

const empty = emptyDemographics()
const file: Demographics = { ...empty, identity: { ...empty.identity, pronouns: "she/her" } }
const answers = emptyInterviewAnswers()

function waitingKeys(state: { answers: InterviewAnswersJson; demographics: Demographics }, section: number) {
  return waitingClientFieldsForSection(
    clientFieldStates(suggestions, state.demographics, state.answers.clientDecisions),
    section
  ).map((s) => s.fieldKey)
}

check("before deciding, section 5 waits on sex and pronouns", waitingKeys({ answers, demographics: file }, 5), [
  "identity.sex",
  "identity.pronouns",
])
check("before deciding, section 9 waits on financialConcerns", waitingKeys({ answers, demographics: file }, 9), [
  "occupation.financialConcerns",
])

// --- Use client's / Keep ---

const used = decideClientField({ answers, demographics: file, suggestions, fieldKey: "identity.pronouns", choice: "used", at: AT })
assert.ok(used.ok)
check("Use writes the self-report value", used.demographics.identity.pronouns, "he/him")
check("Use records the decision", used.answers.clientDecisions["identity.pronouns"], { choice: "used", at: AT })
check("Use saves the identity section", used.changedSections, ["identity"])
check("Use stops that field waiting", waitingKeys(used, 5), ["identity.sex"])

const kept = decideClientField({ answers, demographics: file, suggestions, fieldKey: "identity.pronouns", choice: "kept", at: AT })
assert.ok(kept.ok)
check("Keep leaves the file as it is", kept.demographics, file)
check("Keep saves nothing", kept.changedSections, [])
check("Keep records the decision", kept.answers.clientDecisions["identity.pronouns"], { choice: "kept", at: AT })
check("Keep stops that field waiting", waitingKeys(kept, 5), ["identity.sex"])

const keptEmpty = decideClientField({ answers, demographics: file, suggestions, fieldKey: "identity.sex", choice: "kept", at: AT })
assert.ok(keptEmpty.ok)
check("Keep on an empty field leaves it empty", keptEmpty.demographics.identity.sex, "")

const onFile: Demographics = { ...file, identity: { ...file.identity, pronouns: "he/him" } }
const usedAgain = decideClientField({ answers, demographics: onFile, suggestions, fieldKey: "identity.pronouns", choice: "used", at: AT })
assert.ok(usedAgain.ok)
check("Use on an answer already on file writes nothing", usedAgain.changedSections, [])

check(
  "unknown field refused",
  decideClientField({ answers, demographics: file, suggestions, fieldKey: "identity.secret", choice: "used", at: AT }),
  { ok: false, error: "Unknown client answer." }
)
check(
  "unknown choice refused",
  decideClientField({ answers, demographics: file, suggestions, fieldKey: "identity.sex", choice: "maybe", at: AT }),
  { ok: false, error: "Choose Use client's or Keep." }
)
check(
  "field the client didn't answer refused",
  decideClientField({ answers, demographics: file, suggestions, fieldKey: "identity.religion", choice: "kept", at: AT }),
  { ok: false, error: "The client didn't answer this in the self-report." }
)
check(
  "a browser value is never used: only the field name is read",
  decideClientField({
    answers,
    demographics: file,
    suggestions,
    fieldKey: { fieldKey: "identity.pronouns", value: "xe/xem" },
    choice: "used",
    at: AT,
  }),
  { ok: false, error: "Unknown client answer." }
)

// --- Accept N client changes and confirm ---
// Section 5 (Gender and sexuality) and Section 9 (Occupation and finance).

check(
  "section 5 accept refuses mismatched waiting fields",
  acceptClientChangesAndConfirm({
    answers,
    demographics: file,
    suggestions,
    relationships: [],
    sectionNumber: 5,
    confirmFile: emptyConfirmFile,
    expectedFieldKeys: ["identity.sex"],
    at: AT,
  }),
  { ok: false, error: CLIENT_CHANGES_CHANGED_ERROR }
)

const keptPronouns = decideClientField({
  answers,
  demographics: file,
  suggestions,
  fieldKey: "identity.pronouns",
  choice: "kept",
  at: AT,
})
assert.ok(keptPronouns.ok)
const accepted = acceptClientChangesAndConfirm({
  answers: keptPronouns.answers,
  demographics: file,
  suggestions,
  relationships: [],
  sectionNumber: 5,
  confirmFile: emptyConfirmFile,
  expectedFieldKeys: ["identity.sex"],
  at: AT,
})
assert.ok(accepted.ok, accepted.ok ? "" : accepted.error)
check("accept applies only the waiting fields", accepted.appliedFieldKeys, ["identity.sex"])
check("accept writes the self-report value", accepted.demographics.identity.sex, "Male")
check("accept leaves a kept field as it is", accepted.demographics.identity.pronouns, "she/her")
check("kept decision survives accept", accepted.answers.clientDecisions["identity.pronouns"]?.choice, "kept")
check("accepted field recorded as used", accepted.answers.clientDecisions["identity.sex"]?.choice, "used")
check("accept saves identity", accepted.changedSections, ["identity"])
check("accept confirms section 5", accepted.answers.sections["5"], { confirmed: true, confirmedAt: AT })
check(
  "details re-checked against the record, not the browser",
  accepted.answers.items.s3_identity,
  { value: "confirmed", confirmed: true }
)
check("nothing waits after accept", waitingKeys(accepted, 5), [])

const acceptedFinance = acceptClientChangesAndConfirm({
  answers,
  demographics: file,
  suggestions,
  relationships: [],
  sectionNumber: 9,
  confirmFile: emptyConfirmFile,
  expectedFieldKeys: ["occupation.financialConcerns"],
  at: AT,
})
assert.ok(acceptedFinance.ok, acceptedFinance.ok ? "" : acceptedFinance.error)
check("presence financial → yes when Use client's sets financial hardship", acceptedFinance.answers.items.s3_financial, {
  value: "yes",
  confirmed: true,
})
check("accept financialConcerns sets hardship flag", acceptedFinance.demographics.occupation.financialConcerns, true)

check(
  "accept refuses when the browser saw different waiting fields",
  acceptClientChangesAndConfirm({
    answers,
    demographics: file,
    suggestions,
    relationships: [],
    sectionNumber: 5,
    confirmFile: emptyConfirmFile,
    expectedFieldKeys: ["identity.sex"],
    at: AT,
  }),
  { ok: false, error: CLIENT_CHANGES_CHANGED_ERROR }
)
check(
  "accept refuses an extra field that isn't waiting",
  acceptClientChangesAndConfirm({
    answers,
    demographics: file,
    suggestions,
    relationships: [],
    sectionNumber: 5,
    confirmFile: emptyConfirmFile,
    expectedFieldKeys: ["identity.sex", "identity.pronouns", "identity.religion"],
    at: AT,
  }),
  { ok: false, error: CLIENT_CHANGES_CHANGED_ERROR }
)
check(
  "accept refuses values from the browser",
  acceptClientChangesAndConfirm({
    answers,
    demographics: file,
    suggestions,
    relationships: [],
    sectionNumber: 5,
    confirmFile: emptyConfirmFile,
    expectedFieldKeys: [
      { fieldKey: "identity.sex", value: "Female" },
      "identity.pronouns",
    ],
    at: AT,
  }),
  { ok: false, error: CLIENT_CHANGES_CHANGED_ERROR }
)
check(
  "accept only for sections with client answers",
  acceptClientChangesAndConfirm({
    answers,
    demographics: file,
    suggestions,
    relationships: [],
    sectionNumber: 1,
    confirmFile: emptyConfirmFile,
    expectedFieldKeys: [],
    at: AT,
  }),
  { ok: false, error: "Unknown interview section." }
)

// Section 10 (Living situation): no questions; housing type applied, details confirmed from the record.
const section10 = acceptClientChangesAndConfirm({
  answers,
  demographics: empty,
  suggestions,
  relationships: [] as RelationshipRecord[],
  sectionNumber: 10,
  confirmFile: emptyConfirmFile,
  expectedFieldKeys: ["living.housingType"],
  at: AT,
})
assert.ok(section10.ok, section10.ok ? "" : section10.error)
check("section 10 accept writes housing type", [
  section10.demographics.livingSituation.housingType,
], ["Private rental"])
check("section 10 details follow the record", [
  section10.answers.items.s7_who,
  section10.answers.items.s7_housing_type,
  section10.answers.items.s7_housing_security,
], [
  // who-lives-with is display-only from the self-report; household stays empty → n/a
  { value: "not_applicable", confirmed: true },
  { value: "confirmed", confirmed: true },
  { value: "not_applicable", confirmed: true },
])

// Review prefill (next interview) starts with no decisions.
check("review prefill omits client decisions", prefillAnswersForReview(accepted.answers).clientDecisions, {})

// In-person money answer is a warning (FM-11), not a blocker on Accept / Confirm.
const inPersonSuggestions: ClientBackgroundSuggestions = {
  identity: {},
  education: {},
  occupation: { financialConcerns: { label: "I'd rather talk about it in person" } },
  living: {},
}
const inPersonAccepted = acceptClientChangesAndConfirm({
  answers: emptyInterviewAnswers(),
  demographics: empty,
  suggestions: inPersonSuggestions,
  relationships: [],
  sectionNumber: 9,
  confirmFile: emptyConfirmFile,
  expectedFieldKeys: [],
  at: AT,
})
assert.ok(inPersonAccepted.ok, inPersonAccepted.ok ? "" : inPersonAccepted.error)
check("in-person money stays null when confirmed with warning", inPersonAccepted.demographics.occupation.financialConcerns, null)
const inPersonResolved = acceptClientChangesAndConfirm({
  answers: emptyInterviewAnswers(),
  demographics: { ...empty, occupation: { ...empty.occupation, financialConcerns: false } },
  suggestions: inPersonSuggestions,
  relationships: [],
  sectionNumber: 9,
  confirmFile: emptyConfirmFile,
  expectedFieldKeys: [],
  at: AT,
})
assert.ok(inPersonResolved.ok, inPersonResolved.ok ? "" : inPersonResolved.error)
check("in-person cleared by file value allows confirm", inPersonResolved.answers.sections["9"]?.confirmed, true)
check(
  "in-person does not count as a waiting client change",
  waitingClientFieldsForSection(
    clientFieldStates(inPersonSuggestions, empty, {}),
    9
  ).map((s) => s.fieldKey),
  []
)

console.log("interview-client-decisions.selftest.ts: ok")
