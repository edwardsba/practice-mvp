import assert from "node:assert/strict"

import {
  backgroundInterviewStatusLabel,
  buildStartAssessmentList,
  chooseTodaysSessionNote,
  startAttachmentLine,
} from "@/lib/assessments/start-list"

function check(name: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, name)
  console.log(`ok — ${name}`)
}

const defs = [
  {
    assessmentCode: "PHQ9",
    assessmentName: "PHQ-9",
    clientCompletable: true,
    practitionerCompletable: true,
    elementCount: 9,
    isActive: true,
  },
  {
    assessmentCode: "LRAMP",
    assessmentName: "Linehan Risk Assessment and Management Protocol (LRAMP)",
    clientCompletable: false,
    practitionerCompletable: true,
    elementCount: 98,
    isActive: true,
  },
  {
    assessmentCode: "mse",
    assessmentName: "Mental Status Examination",
    clientCompletable: false,
    practitionerCompletable: true,
    elementCount: 20,
    isActive: true,
  },
  {
    assessmentCode: "ASQ",
    assessmentName: "ASQ",
    clientCompletable: false,
    practitionerCompletable: true,
    elementCount: 5,
    isActive: true,
  },
  {
    assessmentCode: "BTP",
    assessmentName: "Behavioural Target Progress",
    clientCompletable: true,
    practitionerCompletable: true,
    elementCount: 0,
    isActive: true,
  },
  {
    assessmentCode: "EMPTY",
    assessmentName: "Empty",
    clientCompletable: false,
    practitionerCompletable: true,
    elementCount: 0,
    isActive: true,
  },
]

{
  const { practitioner, client } = buildStartAssessmentList(defs)
  check(
    "practitioner codes A–Z: ASQ, LRAMP, mse",
    practitioner.map((r) => r.assessmentCode),
    ["ASQ", "LRAMP", "mse"]
  )
  check(
    "practitioner all enabled",
    practitioner.every((r) => r.enabled),
    true
  )
  check(
    "client section includes PHQ9 enabled",
    client.find((r) => r.assessmentCode === "PHQ9"),
    {
      assessmentCode: "PHQ9",
      assessmentName: "PHQ-9",
      enabled: true,
      section: "client",
      cannotNote: undefined,
    }
  )
  check(
    "BTP with no goals says what it needs",
    client.find((r) => r.assessmentCode === "BTP"),
    {
      assessmentCode: "BTP",
      assessmentName: "Behavioural Target Progress",
      enabled: false,
      section: "client",
      cannotNote: "Needs a SMART goal in the treatment plan",
    }
  )
  const goals = defs.map((d) => (d.assessmentCode === "BTP" ? { ...d, elementCount: 2 } : d))
  check(
    "BTP with goals can be started",
    buildStartAssessmentList(goals).client.find((r) => r.assessmentCode === "BTP")?.enabled,
    true
  )
  check(
    "empty definitions excluded",
    [...practitioner, ...client].some((r) => r.assessmentCode === "EMPTY"),
    false
  )
}

{
  const today = "2026-11-25"
  check(
    "zero notes → null",
    chooseTodaysSessionNote([], today),
    null
  )
  check(
    "one today note → that note",
    chooseTodaysSessionNote(
      [
        { sessionNoteId: "a", sessionDate: "2026-11-24" },
        { sessionNoteId: "b", sessionDate: today },
      ],
      today
    ),
    { sessionNoteId: "b", sessionDate: today }
  )
  check(
    "two today notes → null",
    chooseTodaysSessionNote(
      [
        { sessionNoteId: "a", sessionDate: today },
        { sessionNoteId: "b", sessionDate: today },
      ],
      today
    ),
    null
  )
  check(
    "attachment line with note",
    startAttachmentLine("today"),
    "One you start now goes with today's session note."
  )
  check(
    "attachment line without note",
    startAttachmentLine(null),
    "One you start now won't be attached to a session note."
  )
}

// --- Round BR.5: Background interview status ---
{
  check("background interview status: none → null", backgroundInterviewStatusLabel(null), null)
  check(
    "background interview status: neither in progress nor completed → null",
    backgroundInterviewStatusLabel({ inProgress: false, lastCompletedAt: null }),
    null
  )
  check(
    "background interview status: in progress wins over prior completed date",
    backgroundInterviewStatusLabel({ inProgress: true, lastCompletedAt: "1 Dec 2026" }),
    "In progress"
  )
  check(
    "background interview status: completed date",
    backgroundInterviewStatusLabel({ inProgress: false, lastCompletedAt: "1 Dec 2026" }),
    "Completed 1 Dec 2026"
  )
}

console.log("start-list.selftest.ts: ok")
