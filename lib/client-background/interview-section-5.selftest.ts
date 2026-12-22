import assert from "node:assert/strict"

import {
  CLIENT_IN_PERSON,
  CLIENT_SKIPPED,
  clientAnswerColour,
  clientAnswerText,
} from "@/lib/client-background/client-answer-colour"

import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import {
  confirmSectionAnswers,
  emptyInterviewAnswers,
  INTERVIEW_SECTIONS,
  interviewSectionStatus,
  sanitizeInterviewAnswers,
  setClientDecision,
} from "@/lib/client-background/interview-answers"
import {
  blockHeadingNeedsStatusAttention,
  childPlacementOptions,
  childrenLineModel,
  isOtherPreviousRelationshipBlock,
  isPreviousMarriageBlock,
  marriedBeforeLineModel,
  otherPastRelationshipsLineModel,
  prepareAcceptSection5,
  relationshipStatusLineModel,
  section5ConfirmCounts,
  section5YellowPrompts,
  statusAgreesWithTree,
  RELATIONSHIP_STATUS_FIELD_KEY,
} from "@/lib/client-background/interview-section-5"
import {
  statusExpectsCurrentPartner,
  statusExpectsPreviousPartner,
} from "@/lib/client-background/relationship-blocks"
import { sectionProgressClass, statusPillLabel } from "@/lib/section-status"
import { doneChipClass } from "@/lib/ui/status-colours"
import type {
  ClientRelationshipStatus,
  ClientRelationshipStatusValue,
  RelationshipBlock,
  RelationshipRecord,
} from "@/lib/client-background/types"

function check(name: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, name)
  console.log(`ok — ${name}`)
}

const emptyStatus: ClientRelationshipStatusValue = {
  relationshipStatus: "",
  relationshipStatusOther: "",
}

const blankBlock: RelationshipBlock = {
  relationshipBlockId: "b-0",
  kind: "client_current",
  parentRecordId: null,
  parentSide: "",
  status: "",
  statusDetail: "",
  arrangementType: "",
  arrangementDetail: "",
  raisedClient: false,
  startedOn: "",
  endedOn: "",
  childrenAnswer: "",
  siblingsAnswer: "",
  displayOrder: 0,
}

const blankPerson: RelationshipRecord = {
  relationshipRecordId: "p-0",
  relationshipBlockId: null,
  relationshipToClient: "current_partner",
  givenName: "Phil",
  sex: "",
  dateOfBirth: "",
  dateOfDeath: "",
  deceased: false,
  ageAtDeath: null,
  healthOrCauseOfDeath: "",
  childTypeDetail: "",
  notKnown: false,
  healthStatus: "",
  supportive: "",
  conflict: "",
  qualityOfRelationship: "",
  dependency: "",
  livingSituation: "",
  blockRole: "partner",
  blockRoleType: "",
  caregiverRelationship: "",
  caregiverRelationshipDetail: "",
  displayOrder: 0,
  placementReview: "",
}

const tomSuggestions: ClientBackgroundSuggestions = {
  identity: {},
  education: {},
  occupation: {},
  living: {},
  relationshipStatus: {
    label: "De facto",
    apply: { relationshipStatus: "defacto", relationshipStatusOther: "" },
  },
  marriedBefore: { source: { kind: "yes" }, answer: { label: "Yes", apply: "yes" } },
  otherPastRelationships: { source: { kind: "yes" }, answer: { label: "Yes", apply: "yes" } },
  hasChildren: { source: { kind: "yes" }, answer: { label: "Yes", apply: "yes" } },
}

// —— Section 5 has no Yes/No questions (s5_previous removed; stored data preserved) ——
const section5 = INTERVIEW_SECTIONS.find((section) => section.id === "intimate")!
check("intimate section (11) has no question items", section5.items.length, 0)
const legacyS5 = sanitizeInterviewAnswers({
  version: 1,
  items: { s5_previous: { value: "yes", confirmed: true } },
  sections: {},
  clientDecisions: {},
})
check("legacy stored s5_previous preserved untouched", legacyS5.items.s5_previous, {
  value: "yes",
  confirmed: true,
})

// —— Status expects table (including Separated) ——
check("Single expects nothing", statusExpectsCurrentPartner("single"), false)
check("Dating expects partner", statusExpectsCurrentPartner("dating"), true)
check("Separated expects partner", statusExpectsCurrentPartner("separated"), true)
check("Married expects partner", statusExpectsCurrentPartner("married"), true)
check("Other expects no partner", statusExpectsCurrentPartner("other"), false)
check("Divorced expects previous", statusExpectsPreviousPartner("divorced"), true)
check("Widowed expects previous", statusExpectsPreviousPartner("widowed"), true)
check("Separated does not expect previous", statusExpectsPreviousPartner("separated"), false)

// —— Agreement table (Step 1): every row, with and without self-report ——
const partneredStatuses: readonly ClientRelationshipStatus[] = [
  "dating",
  "in_relationship_not_living_together",
  "engaged",
  "defacto",
  "married",
  "separated",
]
for (const status of partneredStatuses) {
  const cur: RelationshipBlock = {
    ...blankBlock,
    relationshipBlockId: `cur-${status}`,
    kind: "client_current",
    status,
  }
  const partner: RelationshipRecord = {
    ...blankPerson,
    relationshipRecordId: `partner-${status}`,
    relationshipBlockId: cur.relationshipBlockId,
    blockRole: "partner",
  }
  check(`agrees: ${status} with current block + partner`, statusAgreesWithTree(status, [cur], [partner]), true)
  check(`disagrees: ${status} without partner`, statusAgreesWithTree(status, [cur], []), false)
  check(
    `disagrees: ${status} when block status differs`,
    statusAgreesWithTree(status, [{ ...cur, status: "other" }], [partner]),
    false
  )
  check(`disagrees: ${status} with no current block`, statusAgreesWithTree(status, [], []), false)

  // No self-report: green when agrees, yellow when not.
  const noSrGreen = relationshipStatusLineModel({
    recorded: { relationshipStatus: status, relationshipStatusOther: "" },
    suggestions: null,
    answers: emptyInterviewAnswers(),
    blocks: [cur],
    people: [partner],
  })
  check(`no self-report + ${status} agrees → green`, clientAnswerColour(noSrGreen.state), "done")
  check(`no self-report + ${status} agrees → second line`, noSrGreen.clientLine, "No self-report")

  const noSrYellow = relationshipStatusLineModel({
    recorded: { relationshipStatus: status, relationshipStatusOther: "" },
    suggestions: null,
    answers: emptyInterviewAnswers(),
    blocks: [cur],
    people: [],
  })
  check(`no self-report + ${status} missing partner → yellow`, clientAnswerColour(noSrYellow.state), "attention")
  check(
    `no self-report + ${status} missing partner → second line`,
    noSrYellow.clientLine,
    "No self-report · tap to confirm or change"
  )
}

// Single: agrees when no current block
const curDefacto: RelationshipBlock = {
  ...blankBlock,
  relationshipBlockId: "cur-1",
  kind: "client_current",
  status: "defacto",
}
const philPartner: RelationshipRecord = {
  ...blankPerson,
  relationshipRecordId: "p-1",
  relationshipBlockId: "cur-1",
  blockRole: "partner",
}
check("agrees: Single with no current block", statusAgreesWithTree("single", [], []), true)
check("disagrees: Single with a current block", statusAgreesWithTree("single", [curDefacto], []), false)

// Divorced & Widowed: agrees when no current block + >= 1 previous block
const prevBlock: RelationshipBlock = {
  ...blankBlock,
  relationshipBlockId: "prev-1",
  kind: "client_previous",
  status: "divorced",
}
for (const status of ["divorced", "widowed"] as const) {
  check(`agrees: ${status} with previous block and no current`, statusAgreesWithTree(status, [prevBlock], []), true)
  check(`disagrees: ${status} with no previous block`, statusAgreesWithTree(status, [], []), false)
  check(`disagrees: ${status} when current block exists`, statusAgreesWithTree(status, [curDefacto, prevBlock], []), false)
}

// Other: never auto-agrees (stays yellow until tapped)
check("Other never auto-agrees", statusAgreesWithTree("other", [], []), false)
check(
  "Other stays yellow without tap even with current block",
  relationshipStatusLineModel({
    recorded: { relationshipStatus: "other", relationshipStatusOther: "Complicated" },
    suggestions: null,
    answers: emptyInterviewAnswers(),
    blocks: [{ ...curDefacto, status: "other" }],
    people: [philPartner],
  }).state,
  "different"
)

// Client answered overrides tree agreement (when client differs, stays yellow even if tree agrees)
const clientDiffersEvenIfTreeAgrees = relationshipStatusLineModel({
  recorded: { relationshipStatus: "defacto", relationshipStatusOther: "" },
  suggestions: {
    ...tomSuggestions,
    relationshipStatus: {
      label: "Married",
      apply: { relationshipStatus: "married", relationshipStatusOther: "" },
    },
  },
  answers: emptyInterviewAnswers(),
  blocks: [curDefacto],
  people: [philPartner],
})
check("client answered differs → yellow even when tree agrees", clientAnswerColour(clientDiffersEvenIfTreeAgrees.state), "attention")
check(
  "yellow differs second line",
  clientDiffersEvenIfTreeAgrees.clientLine,
  `${clientAnswerText("Married")} · tap to confirm or change`
)

// Client left status blank / in_person + tree agrees → green with no extra second line
const blankClientAgrees = relationshipStatusLineModel({
  recorded: { relationshipStatus: "defacto", relationshipStatusOther: "" },
  suggestions: { identity: {}, education: {}, occupation: {}, living: {} },
  answers: emptyInterviewAnswers(),
  blocks: [curDefacto],
  people: [philPartner],
})
check("blank client + agrees → green", clientAnswerColour(blankClientAgrees.state), "done")
check("blank client + agrees → no second line", blankClientAgrees.clientLine, null)

const inPersonClientAgrees = relationshipStatusLineModel({
  recorded: { relationshipStatus: "defacto", relationshipStatusOther: "" },
  suggestions: {
    identity: {},
    education: {},
    occupation: {},
    living: {},
    relationshipStatusInPerson: true,
  },
  answers: emptyInterviewAnswers(),
  blocks: [curDefacto],
  people: [philPartner],
})
check("in_person client + agrees → green", clientAnswerColour(inPersonClientAgrees.state), "done")
check("in_person client + agrees → no second line", inPersonClientAgrees.clientLine, null)

// —— Second-line text for every state (Step 2) ——
const purple = relationshipStatusLineModel({
  recorded: emptyStatus,
  suggestions: tomSuggestions,
  answers: emptyInterviewAnswers(),
})
check("purple tone", clientAnswerColour(purple.state), "client")
check("purple second line", purple.clientLine, `${clientAnswerText("De facto")} · tap to confirm or change`)

const greenMatch = relationshipStatusLineModel({
  recorded: { relationshipStatus: "defacto", relationshipStatusOther: "" },
  suggestions: tomSuggestions,
  answers: emptyInterviewAnswers(),
})
check("green matches client tone", clientAnswerColour(greenMatch.state), "done")
check("green matches client second line", greenMatch.clientLine, clientAnswerText("De facto"))

const yellowNoSr = relationshipStatusLineModel({
  recorded: emptyStatus,
  suggestions: null,
  answers: emptyInterviewAnswers(),
})
check("yellow no self-report tone", clientAnswerColour(yellowNoSr.state), "attention")
check("yellow no self-report second line", yellowNoSr.clientLine, "No self-report · tap to confirm or change")

const yellowBlank = relationshipStatusLineModel({
  recorded: emptyStatus,
  suggestions: { identity: {}, education: {}, occupation: {}, living: {} },
  answers: emptyInterviewAnswers(),
})
check("yellow client blank tone", clientAnswerColour(yellowBlank.state), "attention")
check("yellow client blank second line", yellowBlank.clientLine, `${CLIENT_SKIPPED} · tap to confirm or change`)

const yellowInPerson = relationshipStatusLineModel({
  recorded: emptyStatus,
  suggestions: {
    identity: {},
    education: {},
    occupation: {},
    living: {},
    relationshipStatusInPerson: true,
  },
  answers: emptyInterviewAnswers(),
})
check("yellow client in person tone", clientAnswerColour(yellowInPerson.state), "attention")
check(
  "yellow client in person second line",
  yellowInPerson.clientLine,
  `${CLIENT_IN_PERSON} · tap to confirm or change`
)

// —— Tapping the already-selected status confirms it; counts follow ——
const tappedSelected = setClientDecision(
  emptyInterviewAnswers(),
  RELATIONSHIP_STATUS_FIELD_KEY,
  "used",
  "2026-12-02T00:00:00.000Z"
)
const greenAfterTap = relationshipStatusLineModel({
  recorded: { relationshipStatus: "other", relationshipStatusOther: "Complicated" },
  suggestions: null,
  answers: tappedSelected,
  blocks: [],
  people: [],
})
check("tapping selected Other confirms it → green", clientAnswerColour(greenAfterTap.state), "done")
check("tapping selected Other → second line No self-report", greenAfterTap.clientLine, "No self-report")
const countsAfterTap = section5ConfirmCounts({
  answers: tappedSelected,
  suggestions: null,
  recordedStatus: { relationshipStatus: "other", relationshipStatusOther: "Complicated" },
  blocks: [],
  people: [],
})
check("counts after tapping selected status → 0 warnings", countsAfterTap.warnings, [])

// —— Married before & Other past relationships comparison lines (BR.6) ——
const emptySr: ClientBackgroundSuggestions = {
  identity: {},
  education: {},
  occupation: {},
  living: {},
}
const marriedSepBlock: RelationshipBlock = {
  ...prevBlock,
  relationshipBlockId: "prev-msep",
  status: "married_separated",
}
const otherPrevBlock: RelationshipBlock = {
  ...prevBlock,
  relationshipBlockId: "prev-defacto",
  status: "defacto_separated",
}
const endedPrevBlock: RelationshipBlock = {
  ...prevBlock,
  relationshipBlockId: "prev-ended",
  status: "relationship_ended",
}

check("divorced counts as previous marriage", isPreviousMarriageBlock(prevBlock), true)
check("married_separated counts as previous marriage", isPreviousMarriageBlock(marriedSepBlock), true)
check("defacto_separated is not previous marriage", isPreviousMarriageBlock(otherPrevBlock), false)
check("defacto_separated counts as other previous", isOtherPreviousRelationshipBlock(otherPrevBlock), true)
check("divorced is not other previous", isOtherPreviousRelationshipBlock(prevBlock), false)

check("married before: Yes + divorced recorded → green", marriedBeforeLineModel({
  suggestions: { ...emptySr, marriedBefore: { source: { kind: "yes" } } },
  blocks: [prevBlock],
}), {
  state: "settled",
  text: `${clientAnswerText("Yes")} · 1 recorded`,
  isWarning: false,
  warningLabel: null,
  showAddAction: false,
})
check("married before: Yes + only non-marriage previous recorded → yellow", marriedBeforeLineModel({
  suggestions: { ...emptySr, marriedBefore: { source: { kind: "yes" } } },
  blocks: [otherPrevBlock],
}), {
  state: "different",
  text: `${clientAnswerText("Yes")} · none recorded`,
  isWarning: true,
  warningLabel: "Married before: none recorded",
  showAddAction: false,
})
check("married before: No + none → green", marriedBeforeLineModel({
  suggestions: { ...emptySr, marriedBefore: { source: { kind: "no" } } },
  blocks: [otherPrevBlock],
}), {
  state: "settled",
  text: clientAnswerText("No"),
  isWarning: false,
  warningLabel: null,
  showAddAction: false,
})
check("married before: No + divorced recorded → yellow", marriedBeforeLineModel({
  suggestions: { ...emptySr, marriedBefore: { source: { kind: "no" } } },
  blocks: [prevBlock],
}), {
  state: "different",
  text: `${clientAnswerText("No")} · 1 recorded`,
  isWarning: true,
  warningLabel: "Married before: different from the client",
  showAddAction: false,
})
check("married before: in person → yellow", marriedBeforeLineModel({
  suggestions: { ...emptySr, marriedBefore: { source: { kind: "in_person" } } },
  blocks: [],
}), {
  state: "in_person_yes_no",
  text: CLIENT_IN_PERSON,
  isWarning: true,
  warningLabel: "Married before: client wants to talk in person",
  showAddAction: false,
})
check("married before: blank → yellow", marriedBeforeLineModel({
  suggestions: { ...emptySr, marriedBefore: { source: { kind: "blank" } } },
  blocks: [],
}), {
  state: "skipped_yes_no",
  text: CLIENT_SKIPPED,
  isWarning: true,
  warningLabel: "Married before: not answered",
  showAddAction: false,
})
check("married before: legacy v4 (omitted) → null", marriedBeforeLineModel({
  suggestions: emptySr,
  blocks: [],
}), null)
check("married before: no self-report → green", marriedBeforeLineModel({
  suggestions: null,
  blocks: [],
}), {
  state: "settled",
  text: "No self-report",
  isWarning: false,
  warningLabel: null,
  showAddAction: false,
})

check("other past: Yes + defacto_separated recorded → green", otherPastRelationshipsLineModel({
  suggestions: { ...emptySr, otherPastRelationships: { source: { kind: "yes" } } },
  blocks: [otherPrevBlock],
}), {
  state: "settled",
  text: `${clientAnswerText("Yes")} · 1 recorded`,
  isWarning: false,
  warningLabel: null,
  showAddAction: false,
})
check("other past: Yes + only divorced recorded → yellow", otherPastRelationshipsLineModel({
  suggestions: { ...emptySr, otherPastRelationships: { source: { kind: "yes" } } },
  blocks: [prevBlock],
}), {
  state: "different",
  text: `${clientAnswerText("Yes")} · none recorded`,
  isWarning: true,
  warningLabel: "Other past relationships: none recorded",
  showAddAction: false,
})
check("other past: No + none (divorced doesn't count) → green", otherPastRelationshipsLineModel({
  suggestions: { ...emptySr, otherPastRelationships: { source: { kind: "no" } } },
  blocks: [prevBlock],
}), {
  state: "settled",
  text: clientAnswerText("No"),
  isWarning: false,
  warningLabel: null,
  showAddAction: false,
})
check("other past: No + 2 other previous recorded → yellow", otherPastRelationshipsLineModel({
  suggestions: { ...emptySr, otherPastRelationships: { source: { kind: "no" } } },
  blocks: [otherPrevBlock, endedPrevBlock],
}), {
  state: "different",
  text: `${clientAnswerText("No")} · 2 recorded`,
  isWarning: true,
  warningLabel: "Other past relationships: different from the client",
  showAddAction: false,
})
check("other past: legacy v4 (omitted) → null", otherPastRelationshipsLineModel({
  suggestions: emptySr,
  blocks: [],
}), null)

// —— Children line: every row ——
const henryChild: RelationshipRecord = {
  ...blankPerson,
  relationshipRecordId: "c-1",
  relationshipBlockId: "cur-1",
  givenName: "Henry",
  blockRole: "child",
}
check("children: Yes + 1 recorded → green", childrenLineModel({
  suggestions: { ...emptySr, hasChildren: { source: { kind: "yes" } } },
  blocks: [curDefacto],
  people: [henryChild],
}), {
  state: "settled",
  text: `${clientAnswerText("Yes")} · 1 recorded`,
  isWarning: false,
  warningLabel: null,
  showAddAction: false,
})
check("children: Yes + none recorded → yellow with Add child", childrenLineModel({
  suggestions: { ...emptySr, hasChildren: { source: { kind: "yes" } } },
  blocks: [curDefacto],
  people: [philPartner],
}), {
  state: "different",
  text: `${clientAnswerText("Yes")} · none recorded`,
  isWarning: true,
  warningLabel: "Children: none recorded",
  showAddAction: true,
})
check("children: No + none → green", childrenLineModel({
  suggestions: { ...emptySr, hasChildren: { source: { kind: "no" } } },
  blocks: [],
  people: [],
}), {
  state: "settled",
  text: clientAnswerText("No"),
  isWarning: false,
  warningLabel: null,
  showAddAction: false,
})
check("children: No + 1 recorded → yellow (no Add button)", childrenLineModel({
  suggestions: { ...emptySr, hasChildren: { source: { kind: "no" } } },
  blocks: [curDefacto],
  people: [henryChild],
}), {
  state: "different",
  text: `${clientAnswerText("No")} · 1 recorded`,
  isWarning: true,
  warningLabel: "Children: different from the client",
  showAddAction: false,
})
check("children: in person → yellow", childrenLineModel({
  suggestions: { ...emptySr, hasChildren: { source: { kind: "in_person" } } },
  blocks: [],
  people: [],
}), {
  state: "in_person_yes_no",
  text: CLIENT_IN_PERSON,
  isWarning: true,
  warningLabel: "Children: client wants to talk in person",
  showAddAction: false,
})
check("children: blank → yellow", childrenLineModel({
  suggestions: { ...emptySr, hasChildren: { source: { kind: "blank" } } },
  blocks: [],
  people: [],
}), {
  state: "skipped_yes_no",
  text: CLIENT_SKIPPED,
  isWarning: true,
  warningLabel: "Children: not answered",
  showAddAction: false,
})
check("children: no self-report → green", childrenLineModel({
  suggestions: null,
  blocks: [],
  people: [],
}), {
  state: "settled",
  text: "No self-report",
  isWarning: false,
  warningLabel: null,
  showAddAction: false,
})

// —— Previous block missing status is yellow warning ——
const previousNoStatus: RelationshipBlock = {
  ...blankBlock,
  relationshipBlockId: "prev-empty",
  kind: "client_previous",
  status: "",
}
check("previous block with no status is attention", blockHeadingNeedsStatusAttention(previousNoStatus), true)
check(
  "Separated with no partner → partner details needed",
  section5YellowPrompts({
    recordedStatus: { relationshipStatus: "separated", relationshipStatusOther: "" },
    blocks: [],
    people: [],
    suggestions: null,
    answers: emptyInterviewAnswers(),
  }).map((p) => p.id),
  ["partner_needed"]
)
check(
  "Divorced with no previous → former partner details needed",
  section5YellowPrompts({
    recordedStatus: { relationshipStatus: "divorced", relationshipStatusOther: "" },
    blocks: [],
    people: [],
    suggestions: null,
    answers: emptyInterviewAnswers(),
  }).map((p) => p.id),
  ["former_partner_needed"]
)

// —— Warnings & Confirm (FM-11: nothing blocks Confirm; confirming leaves yellow items yellow) ——
const openTom = section5ConfirmCounts({
  answers: emptyInterviewAnswers(),
  suggestions: tomSuggestions,
  recordedStatus: emptyStatus,
  blocks: [],
  people: [],
})
check("open Tom clientChanges = 1 (purple status only)", openTom.clientChanges, 1)
check("open Tom warnings list", openTom.warnings, [
  "Partner details needed",
  "Married before: none recorded",
  "Other past relationships: none recorded",
  "Children: none recorded",
])

// Accept purple status + confirm SUCCEEDS even with warnings (FM-11)
const acceptWithWarnings = prepareAcceptSection5({
  answers: emptyInterviewAnswers(),
  suggestions: tomSuggestions,
  recordedStatus: emptyStatus,
  blocks: [],
  people: [],
  expectedFieldKeys: [RELATIONSHIP_STATUS_FIELD_KEY],
  at: "2026-12-02T00:00:00.000Z",
})
check("accept section 5 succeeds with warnings", acceptWithWarnings.ok, true)
if (acceptWithWarnings.ok) {
  check("accept sets client status", acceptWithWarnings.applyStatus?.relationshipStatus, "defacto")
  check("accept confirms section 11", acceptWithWarnings.answers.sections["11"]?.confirmed, true)
  // After confirming with warnings, yellow items stay yellow and pill shows "Confirmed · 4 warnings"
  const afterConfirm = section5ConfirmCounts({
    answers: acceptWithWarnings.answers,
    suggestions: tomSuggestions,
    recordedStatus: { relationshipStatus: "defacto", relationshipStatusOther: "" },
    blocks: [],
    people: [],
  })
  check("status line turned green after accept", clientAnswerColour(afterConfirm.statusLine.state), "done")
  check("warnings remain yellow after confirm", afterConfirm.warnings.length, 4)
  const pillStatus = interviewSectionStatus(section5, acceptWithWarnings.answers, [], {
    waitingClientChanges: afterConfirm.clientChanges,
    unansweredCount: afterConfirm.warnings.length,
    warningCount: afterConfirm.warnings.length,
  })
  check("confirmed with warnings → done status (green chip)", pillStatus.status, "done")
  check("confirmed with warnings → green chip class", sectionProgressClass(pillStatus), doneChipClass)
  check("confirmed with warnings → pill text", statusPillLabel(pillStatus), "Confirmed · 4 warnings")
}

// Plain confirmSectionAnswers on section 5 also succeeds with yellow warnings untouched
const plainConfirm = confirmSectionAnswers(emptyInterviewAnswers(), 5, {}, [], "2026-12-02T00:00:00.000Z")
check("plain confirm section 5 succeeds", plainConfirm.ok, true)

// Child placement options
check(
  "child placement includes no partner recorded",
  childPlacementOptions({
    blocks: [curDefacto, prevBlock],
    people: [philPartner],
    recordedStatus: { relationshipStatus: "defacto", relationshipStatusOther: "" },
  }).map((o) => o.label),
  ["With Phil (de facto)", "Previous (divorced)", "No partner recorded"]
)

console.log("ok — interview-section-5.selftest")
