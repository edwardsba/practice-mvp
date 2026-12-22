import assert from "node:assert/strict"

import {
  clientAnswerColour,
  clientAnswerStateFromCompare,
  type ClientAnswerState,
} from "@/lib/client-background/client-answer-colour"
import {
  intakeLinkFieldKey,
  intakeLinkItems,
  intakeLinkLineView,
  intakeLinkWaitingCount,
  type IntakeHeldDetails,
} from "@/lib/client-background/intake-link-items"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

const cases: Array<[ClientAnswerState, string]> = [
  ["waiting", "client"],
  ["matches", "done"],
  ["settled", "done"],
  ["different", "attention"],
  ["skipped", "neutral"],
  ["in_person", "neutral"],
  ["skipped_yes_no", "attention"],
  ["in_person_yes_no", "attention"],
  ["skipped_yes_no_recorded", "done"],
  ["in_person_yes_no_recorded", "done"],
  ["info", "client"],
]

for (const [state, colour] of cases) {
  check(`${state} is ${colour}`, clientAnswerColour(state), colour)
}

check(
  "matching compare is matches",
  clientAnswerStateFromCompare({ matches: true, recordedEmpty: false }),
  "matches"
)
check(
  "empty record is waiting",
  clientAnswerStateFromCompare({ matches: false, recordedEmpty: true }),
  "waiting"
)
check(
  "different record is different",
  clientAnswerStateFromCompare({ matches: false, recordedEmpty: false }),
  "different"
)

const held: IntakeHeldDetails = {
  mainContact: { name: "Dr Michelle Lee", organisation: "Junction Medical" },
  supervisingNames: [],
  medicalContactNames: ["Dr Michelle Lee"],
  insurerOrganisationNames: [],
  planManagerOrganisationName: null,
}
const answers = {
  in_has_gp: ["yes"],
  in_gp_first_name: ["Michelle"],
  in_gp_last_name: ["Lee"],
  in_gp_clinic: ["Junction Medical"],
}
const fieldKey = intakeLinkFieldKey("instance-1", "gp")

const waiting = intakeLinkItems("instance-1", answers, {}, {
  ...held,
  mainContact: { name: "Dr Other", organisation: "Elsewhere" },
  medicalContactNames: [],
})
const waitingGp = waiting.find((item) => item.item === "gp")
check("waiting line words", waitingGp ? intakeLinkLineView(waitingGp).text.endsWith(" · new from the client") : false, true)
check("waiting link is not decided", waitingGp?.decided, false)
check("waiting link is not already recorded", waitingGp?.alreadyRecorded, false)
check("waiting counts", intakeLinkWaitingCount(waiting, 4), 1)

const linked = intakeLinkItems(
  "instance-1",
  answers,
  { [fieldKey]: { choice: "used", at: "2026-12-16T00:00:00.000Z" } },
  held
)
check("linked line words", intakeLinkLineView(linked.find((item) => item.item === "gp")!).text.endsWith(" · Added"), true)
check("linked stays for Undo", linked.find((item) => item.item === "gp")?.decision, "used")
check("linked does not count as waiting", intakeLinkWaitingCount(linked, 4), 0)

const notAdded = intakeLinkItems(
  "instance-1",
  answers,
  { [fieldKey]: { choice: "kept", at: "2026-12-16T00:00:00.000Z" } },
  held
)
check("not added line words", intakeLinkLineView(notAdded.find((item) => item.item === "gp")!).text.endsWith(" · Not added"), true)
check("not added stays for Undo", notAdded.find((item) => item.item === "gp")?.decision, "kept")
check("not added does not count as waiting", intakeLinkWaitingCount(notAdded, 4), 0)

const already = intakeLinkItems("instance-1", answers, {}, held)
const alreadyGp = already.find((item) => item.item === "gp")
check("already recorded is shown", Boolean(alreadyGp), true)
check("already recorded line words", alreadyGp ? intakeLinkLineView(alreadyGp).text.endsWith(" · Already recorded") : false, true)
check("already recorded flag", alreadyGp?.alreadyRecorded, true)
check("already recorded does not count as waiting", intakeLinkWaitingCount(already, 4), 0)

const afterUndo = intakeLinkItems("instance-1", answers, {}, held)
check(
  "after Undo a matching detail is already recorded",
  afterUndo.find((item) => item.item === "gp")?.alreadyRecorded,
  true
)

console.log("client-answer-colour.selftest.ts: ok")
