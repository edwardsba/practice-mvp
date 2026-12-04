import assert from "node:assert/strict"

import {
  BACKGROUND_INTERVIEW_START_CODE,
  BACKGROUND_INTERVIEW_START_NAME,
  backgroundInterviewStatusLabel,
  buildStartAssessmentList,
  chooseTodaysSessionNote,
  parsePreselectCode,
  startActionButtonLabel,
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
    practitionerCompletable: false,
    elementCount: 1,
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
      disabledNote: undefined,
    }
  )
  check(
    "BTP disabled with Sent before sessions",
    client.find((r) => r.assessmentCode === "BTP"),
    {
      assessmentCode: "BTP",
      assessmentName: "Behavioural Target Progress",
      enabled: false,
      section: "client",
      disabledNote: "Sent before sessions",
    }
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
    startAttachmentLine({ sessionNoteId: "b", sessionDate: today }, today),
    `Will attach to today's session note (${today})`
  )
  check(
    "attachment line without note",
    startAttachmentLine(null, today),
    "Not attached to a session note"
  )
}

// --- Round BR.5: Background interview status, preselect parser, button wording ---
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

  const selectable = [
    { assessmentCode: BACKGROUND_INTERVIEW_START_CODE, enabled: true },
    { assessmentCode: "LRAMP", enabled: true },
    { assessmentCode: "mse", enabled: true },
    { assessmentCode: "STRESSORS", enabled: true },
    { assessmentCode: "BTP", enabled: false },
  ]
  check("preselect: none → null", parsePreselectCode(undefined, selectable), null)
  check("preselect: blank → null", parsePreselectCode("   ", selectable), null)
  check(
    "preselect: valid BACKGROUND_INTERVIEW",
    parsePreselectCode("BACKGROUND_INTERVIEW", selectable),
    BACKGROUND_INTERVIEW_START_CODE
  )
  check("preselect: valid assessment code (case-insensitive)", parsePreselectCode("lramp", selectable), "LRAMP")
  check("preselect: valid STRESSORS", parsePreselectCode("STRESSORS", selectable), "STRESSORS")
  check("preselect: canonical lowercase code mse", parsePreselectCode("MSE", selectable), "mse")
  check("preselect: array query param uses first value", parsePreselectCode(["LRAMP", "mse"], selectable), "LRAMP")
  check("preselect: unknown code ignored → null", parsePreselectCode("NO_SUCH_CODE", selectable), null)
  check("preselect: disabled assessment ignored → null", parsePreselectCode("BTP", selectable), null)

  check(
    "button wording: Start background interview",
    startActionButtonLabel({
      assessmentCode: BACKGROUND_INTERVIEW_START_CODE,
      assessmentName: BACKGROUND_INTERVIEW_START_NAME,
      backgroundInterviewInProgress: false,
    }),
    "Start background interview"
  )
  check(
    "button wording: Resume background interview when in progress",
    startActionButtonLabel({
      assessmentCode: BACKGROUND_INTERVIEW_START_CODE,
      assessmentName: BACKGROUND_INTERVIEW_START_NAME,
      backgroundInterviewInProgress: true,
    }),
    "Resume background interview"
  )
  check(
    "button wording: Start {assessment name}",
    startActionButtonLabel({
      assessmentCode: "LRAMP",
      assessmentName: "LRAMP",
    }),
    "Start LRAMP"
  )
}

console.log("start-list.selftest.ts: ok")
