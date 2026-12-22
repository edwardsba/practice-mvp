/**
 * FM-9 Yes / No line states (Round AZ.2 / AZ.3).
 */

import assert from "node:assert/strict"

import {
  CLIENT_IN_PERSON,
  CLIENT_SKIPPED,
  DIFFERENT_FROM_CLIENT,
  ynLineFromRowClient,
  ynLineModel,
  ynRecordedFromStored,
} from "@/lib/client-background/interview-yn-line"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
}

check("stored not_applicable → unanswered", ynRecordedFromStored("not_applicable"), null)
check("stored yes → yes", ynRecordedFromStored("yes"), "yes")
check("stored no → no", ynRecordedFromStored("no"), "no")
check("stored empty → null", ynRecordedFromStored(undefined), null)

check(
  "purple: client Yes, nothing recorded",
  ynLineModel({ source: { kind: "yes" }, recorded: null, confirmed: false }),
  {
    leftText: "Client: Yes",
    clientKind: "yes",
    clientYesNo: "yes",
    recorded: null,
    tone: "client",
    note: null,
    needsAnswer: false,
    isClientChange: true,
    noDisabled: false,
  }
)

check(
  "green: recorded equals client",
  ynLineModel({ source: { kind: "no" }, recorded: "no", confirmed: false }),
  {
    leftText: "Client: No",
    clientKind: "no",
    clientYesNo: "no",
    recorded: "no",
    tone: "done",
    note: null,
    needsAnswer: false,
    isClientChange: false,
    noDisabled: false,
  }
)

check(
  "green: practitioner confirmed (differs from client)",
  ynLineModel({ source: { kind: "yes" }, recorded: "no", confirmed: true }),
  {
    leftText: "Client: Yes",
    clientKind: "yes",
    clientYesNo: "yes",
    recorded: "no",
    tone: "done",
    note: null,
    needsAnswer: false,
    isClientChange: false,
    noDisabled: false,
  }
)

check(
  "yellow: carried-over mismatch",
  ynLineModel({ source: { kind: "yes" }, recorded: "no", confirmed: false }),
  {
    leftText: "Client: Yes",
    clientKind: "yes",
    clientYesNo: "yes",
    recorded: "no",
    tone: "attention",
    note: DIFFERENT_FROM_CLIENT,
    needsAnswer: true,
    isClientChange: false,
    noDisabled: false,
  }
)

check(
  "yellow: blank / not answered (no note)",
  ynLineModel({ source: { kind: "blank" }, recorded: null, confirmed: false }),
  {
    leftText: CLIENT_SKIPPED,
    clientKind: "blank",
    clientYesNo: null,
    recorded: null,
    tone: "attention",
    note: null,
    needsAnswer: true,
    isClientChange: false,
    noDisabled: false,
  }
)

check(
  "yellow: not sure (never a client change, no note)",
  ynLineModel({ source: { kind: "not_sure" }, recorded: null, confirmed: false }),
  {
    leftText: "Client: Not sure",
    clientKind: "not_sure",
    clientYesNo: null,
    recorded: null,
    tone: "attention",
    note: null,
    needsAnswer: true,
    isClientChange: false,
    noDisabled: false,
  }
)

check(
  "yellow: not sure with carried file answer",
  ynLineModel({ source: { kind: "not_sure" }, recorded: "yes", confirmed: false }),
  {
    leftText: "Client: Not sure",
    clientKind: "not_sure",
    clientYesNo: null,
    recorded: "yes",
    tone: "attention",
    note: null,
    needsAnswer: true,
    isClientChange: false,
    noDisabled: false,
  }
)

check(
  "yellow: in person (no note)",
  ynLineModel({ source: { kind: "in_person" }, recorded: null, confirmed: false }),
  {
    leftText: CLIENT_IN_PERSON,
    clientKind: "in_person",
    clientYesNo: null,
    recorded: null,
    tone: "attention",
    note: null,
    needsAnswer: true,
    isClientChange: false,
    noDisabled: false,
  }
)

check(
  "yellow: not in the self-report (no note)",
  ynLineModel({ source: { kind: "not_in_self_report" }, recorded: null, confirmed: false }),
  {
    leftText: "Not in the self-report",
    clientKind: "not_in_self_report",
    clientYesNo: null,
    recorded: null,
    tone: "attention",
    note: null,
    needsAnswer: true,
    isClientChange: false,
    noDisabled: false,
  }
)

check(
  "yellow: no self-report (no note)",
  ynLineModel({ source: { kind: "no_self_report" }, recorded: null, confirmed: false }),
  {
    leftText: "No self-report",
    clientKind: "no_self_report",
    clientYesNo: null,
    recorded: null,
    tone: "attention",
    note: null,
    needsAnswer: true,
    isClientChange: false,
    noDisabled: false,
  }
)

check(
  "yellow: blank with carried file answer (unconfirmed, no note)",
  ynLineModel({ source: { kind: "blank" }, recorded: "yes", confirmed: false }),
  {
    leftText: CLIENT_SKIPPED,
    clientKind: "blank",
    clientYesNo: null,
    recorded: "yes",
    tone: "attention",
    note: null,
    needsAnswer: true,
    isClientChange: false,
    noDisabled: false,
  }
)

check(
  "green: blank after practitioner confirms the file answer",
  ynLineModel({ source: { kind: "blank" }, recorded: "yes", confirmed: true }),
  {
    leftText: CLIENT_SKIPPED,
    clientKind: "blank",
    clientYesNo: null,
    recorded: "yes",
    tone: "done",
    note: null,
    needsAnswer: false,
    isClientChange: false,
    noDisabled: false,
  }
)

check(
  "entries + client Yes → green, No disabled",
  ynLineModel({
    source: { kind: "yes" },
    recorded: null,
    confirmed: false,
    hasEntries: true,
  }),
  {
    leftText: "Client: Yes",
    clientKind: "yes",
    clientYesNo: "yes",
    recorded: "yes",
    tone: "done",
    note: null,
    needsAnswer: false,
    isClientChange: false,
    noDisabled: true,
  }
)

check(
  "entries + no client answer → green, No disabled",
  ynLineModel({
    source: { kind: "blank" },
    recorded: null,
    confirmed: false,
    hasEntries: true,
  }),
  {
    leftText: CLIENT_SKIPPED,
    clientKind: "blank",
    clientYesNo: null,
    recorded: "yes",
    tone: "done",
    note: null,
    needsAnswer: false,
    isClientChange: false,
    noDisabled: true,
  }
)

check(
  "entries + client No → yellow different note, No disabled",
  ynLineModel({
    source: { kind: "no" },
    recorded: null,
    confirmed: false,
    hasEntries: true,
  }),
  {
    leftText: "Client: No",
    clientKind: "no",
    clientYesNo: "no",
    recorded: "yes",
    tone: "attention",
    note: DIFFERENT_FROM_CLIENT,
    needsAnswer: true,
    isClientChange: false,
    noDisabled: true,
  }
)

check(
  "entries + client No, Yes confirmed → green",
  ynLineModel({
    source: { kind: "no" },
    recorded: "yes",
    confirmed: true,
    hasEntries: true,
  }),
  {
    leftText: "Client: No",
    clientKind: "no",
    clientYesNo: "no",
    recorded: "yes",
    tone: "done",
    note: null,
    needsAnswer: false,
    isClientChange: false,
    noDisabled: true,
  }
)

const answers = ["yes", "no", "in_person", "skipped", "none"] as const
const recordedValues = [null, true, false] as const

function rowClient(answer: (typeof answers)[number], recorded: boolean | null) {
  if (answer === "yes" || answer === "no") {
    const clientYesNo = answer === "yes"
    if (recorded === null) return { kind: "empty" as const, label: clientYesNo ? "Yes" : "No", clientYesNo }
    if (recorded === clientYesNo) return { kind: "same" as const, label: clientYesNo ? "Yes" : "No", clientYesNo }
    return {
      kind: "different" as const,
      label: clientYesNo ? "Yes" : "No",
      fileLabel: recorded ? "Yes" : "No",
      clientYesNo,
    }
  }
  return { kind: answer }
}

function historySource(answer: (typeof answers)[number]) {
  if (answer === "yes" || answer === "no" || answer === "in_person") return { kind: answer }
  if (answer === "skipped") return { kind: "blank" as const }
  return { kind: "not_in_self_report" as const }
}

for (const answer of answers) {
  for (const recorded of recordedValues) {
    const row = ynLineFromRowClient(rowClient(answer, recorded), recorded)
    assert.equal(row.note, null, `${answer} / ${recorded}: row note`)
    if (answer === "in_person" || answer === "skipped") {
      assert.equal(row.leftText, answer === "in_person" ? CLIENT_IN_PERSON : CLIENT_SKIPPED)
      assert.equal(row.tone, recorded === null ? "attention" : "done")
      const history = ynLineModel({
        source: historySource(answer),
        recorded: recorded === true ? "yes" : recorded === false ? "no" : null,
        confirmed: false,
      })
      assert.equal(history.leftText, row.leftText, `${answer}: same words`)
      assert.equal(history.note, null, `${answer}: history note`)
      assert.equal(history.clientYesNo, row.clientYesNo, `${answer}: same outline`)
      if (recorded === null) assert.equal(history.tone, row.tone, `${answer}: same yellow`)
    }
    if (answer === "yes" || answer === "no") {
      const history = ynLineModel({
        source: { kind: answer },
        recorded: recorded === true ? "yes" : recorded === false ? "no" : null,
        confirmed: false,
      })
      assert.equal(row.clientYesNo, history.clientYesNo, `${answer}: same outline`)
      if (recorded === null) {
        assert.equal(row.leftText, history.leftText)
        assert.equal(row.tone, history.tone)
      }
    }
  }
}

console.log("interview-yn-line selftest passed")
