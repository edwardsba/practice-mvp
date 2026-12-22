/**
 * Sections 8–9 FM-9 Confirm counts / Accept (AZ.2 / AZ.3). Sections 5–6 stay yna.
 */

import assert from "node:assert/strict"

import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import { clientAnswerText } from "@/lib/client-background/client-answer-colour"
import {
  emptyInterviewAnswers,
  INTERVIEW_SECTIONS,
  optionsForKind,
  sanitizeInterviewAnswers,
  setItemAnswer,
} from "@/lib/client-background/interview-answers"
import {
  finishAcceptSection8,
  finishAcceptSection9,
  historyYnEntriesFromFile,
  prepareAcceptSection8,
  prepareAcceptSection9,
  section8ConfirmCounts,
  section8WaitingFieldKeys,
  section9ConfirmCounts,
  section9WaitingFieldKeys,
  settleHistoryYnEntriesAsYes,
} from "@/lib/client-background/interview-section-8"
import { DIFFERENT_FROM_CLIENT } from "@/lib/client-background/interview-yn-line"
import type { HistoryIssue } from "@/lib/client-background/types"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
}

const suggestions: ClientBackgroundSuggestions = {
  identity: {},
  education: {},
  occupation: {},
  living: {},
  history: {
    illness_injury: {
      source: { kind: "yes" },
      answer: { label: "Yes", apply: "yes" },
      entries: [{ what: "Asthma", when: "2019" }],
    },
    substance_use: { source: { kind: "no" }, answer: { label: "No", apply: "no" } },
    emotional_problems: { source: { kind: "blank" } },
    self_harm: { source: { kind: "in_person" } },
    traumatic_events: { source: { kind: "yes" }, answer: { label: "Yes", apply: "yes" } },
  },
}

const empty = emptyInterviewAnswers()
const open = section8ConfirmCounts(empty, suggestions, [])
assert.equal(open.unanswered, 3, "blank + in_person + other_significant_events are yellow")
assert.equal(open.clientChanges, 4, "three purple Yes/No + one waiting entry")
check("waiting keys", section8WaitingFieldKeys(empty, suggestions, []), [
  "history.illness_injury",
  "history.substance_use",
  "history.traumatic_events",
  "history.entry.illness_injury.0",
])

// FM-11: yellow lines are warnings and do not block Accept + Confirm.
const acceptWithYellow = prepareAcceptSection8({
  answers: empty,
  suggestions,
  issues: [],
  expectedFieldKeys: section8WaitingFieldKeys(empty, suggestions, []),
  at: "2026-12-01T00:00:00.000Z",
})
check("accept succeeds while yellow warnings remain", acceptWithYellow.ok, true)
if (acceptWithYellow.ok) {
  assert.equal(acceptWithYellow.answers.items.s8_emotional_problems, undefined, "yellow blank untouched")
  assert.equal(acceptWithYellow.answers.items.s8_self_harm, undefined, "yellow in_person untouched")
}

// Settle yellow lines, then Accept purple + entry.
let settled = empty
settled = setItemAnswer(settled, "s8_emotional_problems", "no")
settled = setItemAnswer(settled, "s8_self_harm", "no")
settled = setItemAnswer(settled, "s8_other_significant_events", "no")
const ready = section8ConfirmCounts(settled, suggestions, [])
assert.equal(ready.unanswered, 0, "no yellow left")
assert.equal(ready.clientChanges, 4, "purple + waiting entry remain")

const waiting = section8WaitingFieldKeys(settled, suggestions, [])
const prepared = prepareAcceptSection8({
  answers: settled,
  suggestions,
  issues: [],
  expectedFieldKeys: waiting,
  at: "2026-12-01T00:00:00.000Z",
})
assert.equal(prepared.ok, true, "accept prepares")
if (!prepared.ok) throw new Error("expected prepare ok")
assert.equal(prepared.answers.items.s8_illness_injury?.value, "yes")
assert.equal(prepared.answers.items.s8_illness_injury?.confirmed, true)
assert.equal(prepared.answers.items.s8_traumatic_events?.value, "yes")
assert.equal(prepared.issuesToCreate.length, 1)
assert.equal(prepared.issuesToCreate[0]?.title, "Asthma")
assert.equal(prepared.issuesToCreate[0]?.firstEpisode?.startValue, "2019")

const finished = finishAcceptSection8({
  answers: {
    ...prepared.answers,
    clientDecisions: {
      ...prepared.answers.clientDecisions,
      "history.entry.illness_injury.0": {
        choice: "used",
        at: "2026-12-01T00:00:00.000Z",
        recordId: "issue-new",
        restore: { kind: "history_entry", createdIssueId: "issue-new" },
      },
    },
  },
  created: [{ fieldKey: "history.entry.illness_injury.0", recordId: "issue-new" }],
  at: "2026-12-01T00:00:00.000Z",
})
assert.equal(finished.ok, true)
if (!finished.ok) throw new Error("expected finish ok")
assert.equal(finished.answers.sections["13"]?.confirmed, true)
assert.equal(finished.answers.clientDecisions["history.entry.illness_injury.0"]?.recordId, "issue-new")

const after = section8ConfirmCounts(finished.answers, suggestions, [
  {
    issueId: "issue-new",
    category: "illness_injury",
    about: "self",
    relationshipRecordId: null,
    aboutOther: "",
    title: "Asthma",
    treatmentAnswer: "",
    displayOrder: 0,
  },
])
assert.equal(after.unanswered, 0)
assert.equal(after.clientChanges, 0)

// Section 12 (Caregivers) still offers Yes / No / Not applicable until BR.3.
for (const number of [11, 12]) {
  const section = INTERVIEW_SECTIONS.find((item) => item.number === number)!
  for (const item of section.items) {
    if (item.kind !== "yna") continue
    check(
      `section ${number} ${item.key} still yna options`,
      optionsForKind(item.kind).map((option) => option.value),
      ["yes", "no", "not_applicable"]
    )
  }
}

const section8 = INTERVIEW_SECTIONS.find((item) => item.number === 13)!
assert.equal(section8.nothingToRecord, false, "section 13 has no Nothing to record")
for (const item of section8.items) {
  assert.equal(item.kind, "yn", `${item.key} is yn`)
  check(
    `${item.key} yn options`,
    optionsForKind(item.kind).map((option) => option.value),
    ["yes", "no"]
  )
}

const section9 = INTERVIEW_SECTIONS.find((item) => item.number === 14)!
assert.equal(section9.nothingToRecord, false, "section 14 has no Nothing to record")
for (const item of section9.items) {
  assert.equal(item.kind, "yn", `${item.key} is yn`)
}

const familySuggestions: ClientBackgroundSuggestions = {
  identity: {},
  education: {},
  occupation: {},
  living: {},
  history: {
    family_illness: { source: { kind: "yes" }, answer: { label: "Yes", apply: "yes" } },
    family_substance_use: { source: { kind: "not_sure" } },
    family_emotional_problems: { source: { kind: "no" }, answer: { label: "No", apply: "no" } },
    family_significant_events: { source: { kind: "in_person" } },
  },
}

const s9Empty = emptyInterviewAnswers()
const s9Open = section9ConfirmCounts(s9Empty, familySuggestions)
assert.equal(s9Open.unanswered, 3, "not_sure + in_person + family_self_harm are yellow")
assert.equal(s9Open.clientChanges, 2, "two purple Yes/No; not_sure is never a client change")
check("section 9 waiting keys", section9WaitingFieldKeys(s9Empty, familySuggestions), [
  "history.family_illness",
  "history.family_emotional_problems",
])

const notSureRow = s9Open.ynRows.find((row) => row.screeningKey === "family_substance_use")
assert.equal(notSureRow?.model.isClientChange, false)
assert.equal(notSureRow?.model.needsAnswer, true)
assert.equal(notSureRow?.model.leftText, clientAnswerText("Not sure"))

const selfHarmRow = s9Open.ynRows.find((row) => row.screeningKey === "family_self_harm")
assert.equal(selfHarmRow?.model.leftText, "Not in the self-report")
assert.equal(selfHarmRow?.model.needsAnswer, true)

// FM-11: section 9 yellow lines are warnings and do not block Accept + Confirm.
check(
  "accept section 9 succeeds while yellow warnings remain",
  prepareAcceptSection9({
    answers: s9Empty,
    suggestions: familySuggestions,
    expectedFieldKeys: section9WaitingFieldKeys(s9Empty, familySuggestions),
    at: "2026-12-01T00:00:00.000Z",
  }).ok,
  true
)

let s9Settled = s9Empty
s9Settled = setItemAnswer(s9Settled, "s9_family_substance_use", "no")
s9Settled = setItemAnswer(s9Settled, "s9_family_self_harm", "no")
s9Settled = setItemAnswer(s9Settled, "s9_family_significant_events", "no")
const s9Ready = section9ConfirmCounts(s9Settled, familySuggestions)
assert.equal(s9Ready.unanswered, 0)
assert.equal(s9Ready.clientChanges, 2)

const s9Prepared = prepareAcceptSection9({
  answers: s9Settled,
  suggestions: familySuggestions,
  expectedFieldKeys: section9WaitingFieldKeys(s9Settled, familySuggestions),
  at: "2026-12-01T00:00:00.000Z",
})
assert.equal(s9Prepared.ok, true)
if (!s9Prepared.ok) throw new Error("expected section 9 prepare ok")
assert.equal(s9Prepared.issuesToCreate.length, 0)
assert.equal(s9Prepared.answers.items.s9_family_illness?.value, "yes")
assert.equal(s9Prepared.answers.items.s9_family_emotional_problems?.value, "no")

const s9Finished = finishAcceptSection9({
  answers: s9Prepared.answers,
  at: "2026-12-01T00:00:00.000Z",
})
assert.equal(s9Finished.ok, true)
if (!s9Finished.ok) throw new Error("expected section 14 finish ok")
assert.equal(s9Finished.answers.sections["14"]?.confirmed, true)

const s9Na = sanitizeInterviewAnswers({
  version: 1,
  items: { s9_family_illness: { value: "not_applicable", confirmed: true } },
})
check("section 14 stored not_applicable reads unanswered", s9Na.items.s9_family_illness, undefined)

// Headings with entries read Yes (No disabled); colour + counts follow.
const substanceIssue: HistoryIssue = {
  issueId: "issue-alcohol",
  category: "substance_use",
  about: "self",
  relationshipRecordId: null,
  aboutOther: "",
  title: "Alcohol use",
  treatmentAnswer: "",
  displayOrder: 0,
}
const entriesFromFile = historyYnEntriesFromFile(13, [substanceIssue], [])
assert.equal(entriesFromFile.substance_use, true)
assert.equal(entriesFromFile.s8_substance_use, true)

const withEntries = section8ConfirmCounts(empty, suggestions, [], {
  substance_use: true,
  s8_substance_use: true,
})
const substanceRow = withEntries.ynRows.find((row) => row.screeningKey === "substance_use")
assert.equal(substanceRow?.model.recorded, "yes")
assert.equal(substanceRow?.model.state, "different")
assert.equal(substanceRow?.model.note, DIFFERENT_FROM_CLIENT)
assert.equal(substanceRow?.model.needsAnswer, true)
assert.equal(substanceRow?.model.noDisabled, true)
assert.equal(
  withEntries.unanswered,
  4,
  "entries+client No is yellow; blank + in_person + not_in_self_report remain"
)

const entriesClientYes = section8ConfirmCounts(empty, suggestions, [], {
  illness_injury: true,
  s8_illness_injury: true,
})
const illnessRow = entriesClientYes.ynRows.find((row) => row.screeningKey === "illness_injury")
assert.equal(illnessRow?.model.recorded, "yes")
assert.equal(illnessRow?.model.state, "matches")
assert.equal(illnessRow?.model.note, null)
assert.equal(illnessRow?.model.needsAnswer, false)
assert.equal(illnessRow?.model.noDisabled, true)
assert.equal(illnessRow?.model.isClientChange, false)

const entriesBlank = section8ConfirmCounts(empty, suggestions, [], {
  emotional_problems: true,
  s8_emotional_problems: true,
})
const emotionalRow = entriesBlank.ynRows.find((row) => row.screeningKey === "emotional_problems")
assert.equal(emotionalRow?.model.recorded, "yes")
assert.equal(emotionalRow?.model.state, "matches")
assert.equal(emotionalRow?.model.needsAnswer, false)
assert.equal(emotionalRow?.model.noDisabled, true)

const settledEntries = settleHistoryYnEntriesAsYes(13, empty, {
  substance_use: true,
  s8_substance_use: true,
})
assert.equal(settledEntries.items.s8_substance_use?.value, "yes")
assert.equal(settledEntries.items.s8_substance_use?.confirmed, true)

const familyEntries = historyYnEntriesFromFile(
  14,
  [
    {
      issueId: "issue-family-illness",
      category: "illness_injury",
      about: "significant_other",
      relationshipRecordId: null,
      aboutOther: "",
      title: "Dad's heart disease",
      treatmentAnswer: "",
      displayOrder: 0,
    },
  ],
  []
)
assert.equal(familyEntries.family_illness, true)
assert.equal(familyEntries.s9_family_illness, true)
const s9WithEntries = section9ConfirmCounts(s9Empty, familySuggestions, familyEntries)
const familyIllnessRow = s9WithEntries.ynRows.find((row) => row.screeningKey === "family_illness")
assert.equal(familyIllnessRow?.model.state, "matches")
assert.equal(familyIllnessRow?.model.recorded, "yes")
assert.equal(familyIllnessRow?.model.noDisabled, true)
assert.equal(
  s9WithEntries.unanswered,
  3,
  "entries settle family_illness; not_sure + in_person + not_in_self_report still yellow"
)
assert.equal(s9WithEntries.clientChanges, 1, "family_emotional_problems remains purple")

console.log("interview-section-8 selftest passed")
