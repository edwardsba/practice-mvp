/**
 * Section 8 Confirm counts, Accept, and sections 5/6/9 still yna (Round AZ.2).
 */

import assert from "node:assert/strict"

import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import {
  emptyInterviewAnswers,
  INTERVIEW_SECTIONS,
  optionsForKind,
  setItemAnswer,
} from "@/lib/client-background/interview-answers"
import {
  finishAcceptSection8,
  prepareAcceptSection8,
  section8ConfirmCounts,
  section8WaitingFieldKeys,
} from "@/lib/client-background/interview-section-8"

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

// Yellow blocks Accept.
check(
  "accept refused while yellow",
  prepareAcceptSection8({
    answers: empty,
    suggestions,
    issues: [],
    expectedFieldKeys: section8WaitingFieldKeys(empty, suggestions, []),
    at: "2026-12-01T00:00:00.000Z",
  }).ok,
  false
)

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
  answers: prepared.answers,
  created: [{ fieldKey: "history.entry.illness_injury.0", recordId: "issue-new" }],
  at: "2026-12-01T00:00:00.000Z",
})
assert.equal(finished.ok, true)
if (!finished.ok) throw new Error("expected finish ok")
assert.equal(finished.answers.sections["8"]?.confirmed, true)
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

// Sections 5, 6 and 9 still offer Yes / No / Not applicable.
for (const number of [5, 6, 9]) {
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

const section8 = INTERVIEW_SECTIONS.find((item) => item.number === 8)!
assert.equal(section8.nothingToRecord, false, "section 8 has no Nothing to record")
for (const item of section8.items) {
  assert.equal(item.kind, "yn", `${item.key} is yn`)
  check(
    `${item.key} yn options`,
    optionsForKind(item.kind).map((option) => option.value),
    ["yes", "no"]
  )
}

console.log("interview-section-8 selftest passed")
