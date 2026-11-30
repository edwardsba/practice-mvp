/**
 * FM-9 Yes / No line states (Round AZ.2 / AZ.3).
 */

import assert from "node:assert/strict"

import {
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
    noDisabled: false,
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
    noDisabled: false,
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
    noDisabled: false,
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
    noDisabled: false,
  }
)

check(
  "yellow: blank / not answered (no note)",
  ynLineModel({ source: { kind: "blank" }, recorded: null, confirmed: false }),
  {
    leftText: "Client: not answered",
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
    leftText: "Client: I'd rather talk about it in person",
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
    leftText: "Client: not answered",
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
    leftText: "Client: not answered",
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
    leftText: "Client: not answered",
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
    clientYesNo: "no",
    recorded: "yes",
    tone: "done",
    note: null,
    needsAnswer: false,
    isClientChange: false,
    noDisabled: true,
  }
)

console.log("interview-yn-line selftest passed")
