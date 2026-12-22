/**
 * MD.1.2: every Yes / No, relationship and history line keeps the colour it had
 * before the models stopped returning a colour.
 */

import assert from "node:assert/strict"

import { clientAnswerColour } from "@/lib/client-background/client-answer-colour"
import { emptyInterviewAnswers } from "@/lib/client-background/interview-answers"
import { historyEntryModel } from "@/lib/client-background/interview-history-entries"
import {
  childrenLineModel,
  marriedBeforeLineModel,
  otherPastRelationshipsLineModel,
  relationshipStatusLineModel,
} from "@/lib/client-background/interview-section-5"
import {
  ynLineFromRowClient,
  ynLineModel,
  type YnClientSource,
  type YnRecorded,
} from "@/lib/client-background/interview-yn-line"
import type { HistoryIssue } from "@/lib/client-background/types"

const ynBefore: Record<string, string | null> = {
  "yn yes rec=null conf=false entries=false": "client",
  "yn yes rec=null conf=false entries=true": "done",
  "yn yes rec=null conf=true entries=false": "client",
  "yn yes rec=null conf=true entries=true": "done",
  "yn yes rec=yes conf=false entries=false": "done",
  "yn yes rec=yes conf=false entries=true": "done",
  "yn yes rec=yes conf=true entries=false": "done",
  "yn yes rec=yes conf=true entries=true": "done",
  "yn yes rec=no conf=false entries=false": "attention",
  "yn yes rec=no conf=false entries=true": "done",
  "yn yes rec=no conf=true entries=false": "done",
  "yn yes rec=no conf=true entries=true": "done",
  "yn no rec=null conf=false entries=false": "client",
  "yn no rec=null conf=false entries=true": "attention",
  "yn no rec=null conf=true entries=false": "client",
  "yn no rec=null conf=true entries=true": "attention",
  "yn no rec=yes conf=false entries=false": "attention",
  "yn no rec=yes conf=false entries=true": "attention",
  "yn no rec=yes conf=true entries=false": "done",
  "yn no rec=yes conf=true entries=true": "done",
  "yn no rec=no conf=false entries=false": "done",
  "yn no rec=no conf=false entries=true": "attention",
  "yn no rec=no conf=true entries=false": "done",
  "yn no rec=no conf=true entries=true": "attention",
  "yn blank rec=null conf=false entries=false": "attention",
  "yn blank rec=null conf=false entries=true": "done",
  "yn blank rec=null conf=true entries=false": "attention",
  "yn blank rec=null conf=true entries=true": "done",
  "yn blank rec=yes conf=false entries=false": "attention",
  "yn blank rec=yes conf=false entries=true": "done",
  "yn blank rec=yes conf=true entries=false": "done",
  "yn blank rec=yes conf=true entries=true": "done",
  "yn blank rec=no conf=false entries=false": "attention",
  "yn blank rec=no conf=false entries=true": "done",
  "yn blank rec=no conf=true entries=false": "done",
  "yn blank rec=no conf=true entries=true": "done",
  "yn not_sure rec=null conf=false entries=false": "attention",
  "yn not_sure rec=null conf=false entries=true": "done",
  "yn not_sure rec=null conf=true entries=false": "attention",
  "yn not_sure rec=null conf=true entries=true": "done",
  "yn not_sure rec=yes conf=false entries=false": "attention",
  "yn not_sure rec=yes conf=false entries=true": "done",
  "yn not_sure rec=yes conf=true entries=false": "done",
  "yn not_sure rec=yes conf=true entries=true": "done",
  "yn not_sure rec=no conf=false entries=false": "attention",
  "yn not_sure rec=no conf=false entries=true": "done",
  "yn not_sure rec=no conf=true entries=false": "done",
  "yn not_sure rec=no conf=true entries=true": "done",
  "yn in_person rec=null conf=false entries=false": "attention",
  "yn in_person rec=null conf=false entries=true": "done",
  "yn in_person rec=null conf=true entries=false": "attention",
  "yn in_person rec=null conf=true entries=true": "done",
  "yn in_person rec=yes conf=false entries=false": "attention",
  "yn in_person rec=yes conf=false entries=true": "done",
  "yn in_person rec=yes conf=true entries=false": "done",
  "yn in_person rec=yes conf=true entries=true": "done",
  "yn in_person rec=no conf=false entries=false": "attention",
  "yn in_person rec=no conf=false entries=true": "done",
  "yn in_person rec=no conf=true entries=false": "done",
  "yn in_person rec=no conf=true entries=true": "done",
  "yn not_in_self_report rec=null conf=false entries=false": "attention",
  "yn not_in_self_report rec=null conf=false entries=true": "done",
  "yn not_in_self_report rec=null conf=true entries=false": "attention",
  "yn not_in_self_report rec=null conf=true entries=true": "done",
  "yn not_in_self_report rec=yes conf=false entries=false": "attention",
  "yn not_in_self_report rec=yes conf=false entries=true": "done",
  "yn not_in_self_report rec=yes conf=true entries=false": "done",
  "yn not_in_self_report rec=yes conf=true entries=true": "done",
  "yn not_in_self_report rec=no conf=false entries=false": "attention",
  "yn not_in_self_report rec=no conf=false entries=true": "done",
  "yn not_in_self_report rec=no conf=true entries=false": "done",
  "yn not_in_self_report rec=no conf=true entries=true": "done",
  "yn no_self_report rec=null conf=false entries=false": "attention",
  "yn no_self_report rec=null conf=false entries=true": "done",
  "yn no_self_report rec=null conf=true entries=false": "attention",
  "yn no_self_report rec=null conf=true entries=true": "done",
  "yn no_self_report rec=yes conf=false entries=false": "attention",
  "yn no_self_report rec=yes conf=false entries=true": "done",
  "yn no_self_report rec=yes conf=true entries=false": "done",
  "yn no_self_report rec=yes conf=true entries=true": "done",
  "yn no_self_report rec=no conf=false entries=false": "attention",
  "yn no_self_report rec=no conf=false entries=true": "done",
  "yn no_self_report rec=no conf=true entries=false": "done",
  "yn no_self_report rec=no conf=true entries=true": "done",
  "row yes rec=null": "client",
  "row yes rec=true": "done",
  "row yes rec=false": "attention",
  "row no rec=null": "client",
  "row no rec=true": "attention",
  "row no rec=false": "done",
  "row in_person rec=null": "attention",
  "row in_person rec=true": "done",
  "row in_person rec=false": "done",
  "row skipped rec=null": "attention",
  "row skipped rec=true": "done",
  "row skipped rec=false": "done",
  "row none rec=null": null,
  "row none rec=true": null,
  "row none rec=false": null,
}

const historyBefore: Record<string, string> = {
  waiting: "client",
  ticked: "done",
  crossed: "done",
  already: "done",
}

const section5Before: Record<string, string> = {
  "status no-sr single": "done",
  "status no-sr married": "attention",
  "status no-sr defacto": "attention",
  "status no-sr separated": "attention",
  "status no-sr divorced": "attention",
  "status no-sr widowed": "attention",
  "status no-sr other": "attention",
  "status purple": "client",
  "status match": "done",
  "status differ": "attention",
  "status blank": "attention",
  "status in person": "attention",
  "married yes 0": "attention",
  "other yes 0": "attention",
  "children yes 0": "attention",
  "married yes 1": "done",
  "other yes 1": "attention",
  "children yes 1": "done",
  "married no 0": "done",
  "other no 0": "done",
  "children no 0": "done",
  "married no 1": "attention",
  "other no 1": "done",
  "children no 1": "attention",
  "married blank 0": "attention",
  "other blank 0": "attention",
  "children blank 0": "attention",
  "married blank 1": "attention",
  "other blank 1": "attention",
  "children blank 1": "attention",
  "married in_person 0": "attention",
  "other in_person 0": "attention",
  "children in_person 0": "attention",
  "married in_person 1": "attention",
  "other in_person 1": "attention",
  "children in_person 1": "attention",
  "married no sr": "done",
  "children no sr": "done",
}

function colourOf(state: string | null): string | null {
  if (state == null) return null
  return clientAnswerColour(state as Parameters<typeof clientAnswerColour>[0])
}

const sources: YnClientSource["kind"][] = [
  "yes",
  "no",
  "blank",
  "not_sure",
  "in_person",
  "not_in_self_report",
  "no_self_report",
]
const recorded: YnRecorded[] = [null, "yes", "no"]
for (const kind of sources) {
  for (const rec of recorded) {
    for (const confirmed of [false, true]) {
      for (const hasEntries of [false, true]) {
        const id = `yn ${kind} rec=${rec} conf=${confirmed} entries=${hasEntries}`
        const model = ynLineModel({
          source: { kind } as YnClientSource,
          recorded: rec,
          confirmed,
          hasEntries,
        })
        assert.equal(colourOf(model.state), ynBefore[id], id)
      }
    }
  }
}

const answers = ["yes", "no", "in_person", "skipped", "none"] as const
const recs = [null, true, false] as const
function rowClient(answer: (typeof answers)[number], rec: boolean | null) {
  if (answer === "yes" || answer === "no") {
    const clientYesNo = answer === "yes"
    if (rec === null) return { kind: "empty" as const, label: clientYesNo ? "Yes" : "No", clientYesNo }
    if (rec === clientYesNo) return { kind: "same" as const, label: clientYesNo ? "Yes" : "No", clientYesNo }
    return {
      kind: "different" as const,
      label: clientYesNo ? "Yes" : "No",
      fileLabel: rec ? "Yes" : "No",
      clientYesNo,
    }
  }
  return { kind: answer }
}
for (const answer of answers) {
  for (const rec of recs) {
    const id = `row ${answer} rec=${rec}`
    const model = ynLineFromRowClient(rowClient(answer, rec), rec)
    assert.equal(colourOf(model.state), ynBefore[id], id)
  }
}

const issue: HistoryIssue = {
  issueId: "issue-1",
  category: "illness_injury",
  about: "self",
  relationshipRecordId: null,
  aboutOther: "",
  title: "Asthma",
  treatmentAnswer: "",
  displayOrder: 0,
}
const historyCases = [
  ["waiting", historyEntryModel({
    screeningKey: "illness_injury",
    index: 0,
    entry: { what: "Asthma", when: "2019" },
    decision: null,
    issues: [],
    category: "illness_injury",
  })],
  ["ticked", historyEntryModel({
    screeningKey: "illness_injury",
    index: 0,
    entry: { what: "Asthma", when: "2019" },
    decision: { choice: "used", at: "2026-12-01T00:00:00.000Z", recordId: "issue-1" },
    issues: [issue],
    category: "illness_injury",
  })],
  ["crossed", historyEntryModel({
    screeningKey: "illness_injury",
    index: 0,
    entry: { what: "Asthma", when: "2019" },
    decision: { choice: "kept", at: "2026-12-01T00:00:00.000Z" },
    issues: [],
    category: "illness_injury",
  })],
  ["already", historyEntryModel({
    screeningKey: "illness_injury",
    index: 0,
    entry: { what: "asthma", when: "2019" },
    decision: null,
    issues: [issue],
    category: "illness_injury",
  })],
] as const
for (const [id, model] of historyCases) {
  assert.equal(colourOf(model.state), historyBefore[id], id)
}

const statuses = ["single", "married", "defacto", "separated", "divorced", "widowed", "other"] as const
for (const status of statuses) {
  const line = relationshipStatusLineModel({
    recorded: {
      relationshipStatus: status,
      relationshipStatusOther: status === "other" ? "Complicated" : "",
    },
    suggestions: null,
    answers: emptyInterviewAnswers(),
    blocks: [],
    people: [],
  })
  assert.equal(colourOf(line.state), section5Before[`status no-sr ${status}`], `status no-sr ${status}`)
}
const tom = {
  identity: {},
  education: {},
  occupation: {},
  living: {},
  relationshipStatus: {
    label: "De facto",
    apply: { relationshipStatus: "defacto", relationshipStatusOther: "" },
  },
}
assert.equal(
  colourOf(
    relationshipStatusLineModel({
      recorded: { relationshipStatus: "", relationshipStatusOther: "" },
      suggestions: tom as never,
      answers: emptyInterviewAnswers(),
    }).state
  ),
  section5Before["status purple"]
)
assert.equal(
  colourOf(
    relationshipStatusLineModel({
      recorded: { relationshipStatus: "defacto", relationshipStatusOther: "" },
      suggestions: tom as never,
      answers: emptyInterviewAnswers(),
    }).state
  ),
  section5Before["status match"]
)
assert.equal(
  colourOf(
    relationshipStatusLineModel({
      recorded: { relationshipStatus: "married", relationshipStatusOther: "" },
      suggestions: tom as never,
      answers: emptyInterviewAnswers(),
    }).state
  ),
  section5Before["status differ"]
)
assert.equal(
  colourOf(
    relationshipStatusLineModel({
      recorded: { relationshipStatus: "", relationshipStatusOther: "" },
      suggestions: { identity: {}, education: {}, occupation: {}, living: {} } as never,
      answers: emptyInterviewAnswers(),
    }).state
  ),
  section5Before["status blank"]
)
assert.equal(
  colourOf(
    relationshipStatusLineModel({
      recorded: { relationshipStatus: "", relationshipStatusOther: "" },
      suggestions: {
        identity: {},
        education: {},
        occupation: {},
        living: {},
        relationshipStatusInPerson: true,
      } as never,
      answers: emptyInterviewAnswers(),
    }).state
  ),
  section5Before["status in person"]
)

for (const kind of ["yes", "no", "blank", "in_person"] as const) {
  for (const count of [0, 1]) {
    const suggestions = {
      identity: {},
      education: {},
      occupation: {},
      living: {},
      marriedBefore: { source: { kind } },
      otherPastRelationships: { source: { kind } },
      hasChildren: { source: { kind } },
    }
    const blocks = count
      ? [{ relationshipBlockId: "b", kind: "client_previous", status: "divorced", displayOrder: 0 }]
      : []
    const people = count
      ? [{ relationshipRecordId: "c", blockRole: "child", relationshipBlockId: "b", displayOrder: 0 }]
      : []
    const married = marriedBeforeLineModel({ suggestions: suggestions as never, blocks: blocks as never })
    const other = otherPastRelationshipsLineModel({
      suggestions: suggestions as never,
      blocks: [],
    })
    const children = childrenLineModel({
      suggestions: suggestions as never,
      blocks: blocks as never,
      people: people as never,
    })
    if (married) {
      assert.equal(colourOf(married.state), section5Before[`married ${kind} ${count}`], `married ${kind} ${count}`)
    }
    if (other) {
      assert.equal(colourOf(other.state), section5Before[`other ${kind} ${count}`], `other ${kind} ${count}`)
    }
    assert.equal(colourOf(children.state), section5Before[`children ${kind} ${count}`], `children ${kind} ${count}`)
  }
}
const marriedNoSr = marriedBeforeLineModel({ suggestions: null, blocks: [] })
assert.equal(colourOf(marriedNoSr!.state), section5Before["married no sr"])
assert.equal(
  colourOf(childrenLineModel({ suggestions: null, blocks: [], people: [] }).state),
  section5Before["children no sr"]
)

console.log("client-answer-colour-keep.selftest.ts: ok")
