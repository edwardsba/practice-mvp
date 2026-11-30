/**
 * FM-9 Yes / No line states (Round AZ.2).
 */

import assert from "node:assert/strict"

import {
  ASK_IN_SESSION,
  DIFFERENT_FROM_CLIENT,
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
    clientYesNo: "yes",
    recorded: null,
    tone: "client",
    note: null,
    needsAnswer: false,
    isClientChange: true,
  }
)

check(
  "green: recorded equals client",
  ynLineModel({ source: { kind: "no" }, recorded: "no", confirmed: false }),
  {
    leftText: "Client: No",
    clientYesNo: "no",
    recorded: "no",
    tone: "done",
    note: null,
    needsAnswer: false,
    isClientChange: false,
  }
)

check(
  "green: practitioner confirmed (differs from client)",
  ynLineModel({ source: { kind: "yes" }, recorded: "no", confirmed: true }),
  {
    leftText: "Client: Yes",
    clientYesNo: "yes",
    recorded: "no",
    tone: "done",
    note: null,
    needsAnswer: false,
    isClientChange: false,
  }
)

check(
  "yellow: carried-over mismatch",
  ynLineModel({ source: { kind: "yes" }, recorded: "no", confirmed: false }),
  {
    leftText: "Client: Yes",
    clientYesNo: "yes",
    recorded: "no",
    tone: "attention",
    note: DIFFERENT_FROM_CLIENT,
    needsAnswer: true,
    isClientChange: false,
  }
)

check(
  "yellow: blank / not answered",
  ynLineModel({ source: { kind: "blank" }, recorded: null, confirmed: false }),
  {
    leftText: "Client: not answered",
    clientYesNo: null,
    recorded: null,
    tone: "attention",
    note: ASK_IN_SESSION,
    needsAnswer: true,
    isClientChange: false,
  }
)

check(
  "yellow: not sure (never a client change)",
  ynLineModel({ source: { kind: "not_sure" }, recorded: null, confirmed: false }),
  {
    leftText: "Client: Not sure",
    clientYesNo: null,
    recorded: null,
    tone: "attention",
    note: ASK_IN_SESSION,
    needsAnswer: true,
    isClientChange: false,
  }
)

check(
  "yellow: not sure with carried file answer",
  ynLineModel({ source: { kind: "not_sure" }, recorded: "yes", confirmed: false }),
  {
    leftText: "Client: Not sure",
    clientYesNo: null,
    recorded: "yes",
    tone: "attention",
    note: ASK_IN_SESSION,
    needsAnswer: true,
    isClientChange: false,
  }
)

check(
  "yellow: in person",
  ynLineModel({ source: { kind: "in_person" }, recorded: null, confirmed: false }),
  {
    leftText: "Client: I'd rather talk about it in person",
    clientYesNo: null,
    recorded: null,
    tone: "attention",
    note: ASK_IN_SESSION,
    needsAnswer: true,
    isClientChange: false,
  }
)

check(
  "yellow: not in self-report",
  ynLineModel({ source: { kind: "not_in_self_report" }, recorded: null, confirmed: false }),
  {
    leftText: "Not in the self-report",
    clientYesNo: null,
    recorded: null,
    tone: "attention",
    note: ASK_IN_SESSION,
    needsAnswer: true,
    isClientChange: false,
  }
)

check(
  "yellow: no self-report",
  ynLineModel({ source: { kind: "no_self_report" }, recorded: null, confirmed: false }),
  {
    leftText: "No self-report",
    clientYesNo: null,
    recorded: null,
    tone: "attention",
    note: ASK_IN_SESSION,
    needsAnswer: true,
    isClientChange: false,
  }
)

check(
  "yellow: blank with carried file answer (unconfirmed)",
  ynLineModel({ source: { kind: "blank" }, recorded: "yes", confirmed: false }),
  {
    leftText: "Client: not answered",
    clientYesNo: null,
    recorded: "yes",
    tone: "attention",
    note: ASK_IN_SESSION,
    needsAnswer: true,
    isClientChange: false,
  }
)

check(
  "green: blank after practitioner confirms the file answer",
  ynLineModel({ source: { kind: "blank" }, recorded: "yes", confirmed: true }),
  {
    leftText: "Client: not answered",
    clientYesNo: null,
    recorded: "yes",
    tone: "done",
    note: null,
    needsAnswer: false,
    isClientChange: false,
  }
)

console.log("interview-yn-line selftest passed")
