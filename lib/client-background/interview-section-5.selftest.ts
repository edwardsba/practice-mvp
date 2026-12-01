import assert from "node:assert/strict"

import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import { emptyInterviewAnswers, setItemAnswer } from "@/lib/client-background/interview-answers"
import {
  blockHeadingNeedsStatusAttention,
  placementOptionsForUnplaced,
  prepareAcceptSection5,
  recordUnplacedPersonDecision,
  relationshipStatusLineModel,
  section5ConfirmCounts,
  section5ConfirmHelperLabel,
  section5UnplacedChildren,
  section5UnplacedPeople,
  section5YellowPrompts,
  RELATIONSHIP_STATUS_FIELD_KEY,
  S5_PREVIOUS_FIELD_KEY,
} from "@/lib/client-background/interview-section-5"
import {
  statusExpectsCurrentPartner,
  statusExpectsPreviousPartner,
} from "@/lib/client-background/relationship-blocks"
import type {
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

const tomSuggestions: ClientBackgroundSuggestions = {
  identity: {},
  education: {},
  occupation: {},
  living: {},
  relationshipStatus: {
    label: "De facto",
    apply: { relationshipStatus: "defacto", relationshipStatusOther: "" },
  },
  hasPastRelationships: { source: { kind: "yes" }, answer: { label: "Yes", apply: "yes" } },
  hasChildren: { source: { kind: "yes" }, answer: { label: "Yes", apply: "yes" } },
  partnerPeople: [{ firstName: "Phil" }],
  pastPartnerPeople: [{ firstName: "Pam" }],
  childPeople: [{ firstName: "Henry" }],
}

// —— Status expects table (including Separated) ——
check("Single expects nothing", statusExpectsCurrentPartner("single"), false)
check("Dating expects partner", statusExpectsCurrentPartner("dating"), true)
check("Separated expects partner", statusExpectsCurrentPartner("separated"), true)
check("Married expects partner", statusExpectsCurrentPartner("married"), true)
check("Other expects no partner", statusExpectsCurrentPartner("other"), false)
check("Divorced expects previous", statusExpectsPreviousPartner("divorced"), true)
check("Widowed expects previous", statusExpectsPreviousPartner("widowed"), true)
check("Separated does not expect previous", statusExpectsPreviousPartner("separated"), false)

// —— Status line states ——
const purple = relationshipStatusLineModel({
  recorded: emptyStatus,
  suggestions: tomSuggestions,
  answers: emptyInterviewAnswers(),
})
check("status purple when client answered, nothing recorded", purple.tone, "client")
check("status purple is client change", purple.isClientChange, true)
check("status purple needsAnswer false", purple.needsAnswer, false)
check("status purple shows client status as recordedLabel", purple.recordedLabel, "De facto")

const greenMatch = relationshipStatusLineModel({
  recorded: { relationshipStatus: "defacto", relationshipStatusOther: "" },
  suggestions: tomSuggestions,
  answers: emptyInterviewAnswers(),
})
check("status green when matches client", greenMatch.tone, "done")
check("status green not a client change", greenMatch.isClientChange, false)

let confirmedAnswers = emptyInterviewAnswers()
confirmedAnswers = recordUnplacedPersonDecision(
  confirmedAnswers,
  RELATIONSHIP_STATUS_FIELD_KEY,
  "used",
  "2026-12-02T00:00:00.000Z"
)
const greenChosen = relationshipStatusLineModel({
  recorded: { relationshipStatus: "married", relationshipStatusOther: "" },
  suggestions: tomSuggestions,
  answers: confirmedAnswers,
})
check("status green when practitioner chose in interview", greenChosen.tone, "done")

const yellowDiff = relationshipStatusLineModel({
  recorded: { relationshipStatus: "single", relationshipStatusOther: "" },
  suggestions: tomSuggestions,
  answers: emptyInterviewAnswers(),
})
check("status yellow when differs and unconfirmed", yellowDiff.tone, "attention")
check("status yellow needsAnswer", yellowDiff.needsAnswer, true)

const yellowBlank = relationshipStatusLineModel({
  recorded: emptyStatus,
  suggestions: { identity: {}, education: {}, occupation: {}, living: {} },
  answers: emptyInterviewAnswers(),
})
check("status yellow when client did not answer", yellowBlank.tone, "attention")
check("status yellow blank needsAnswer", yellowBlank.needsAnswer, true)

// —— Unplaced names ——
const unplaced = section5UnplacedPeople({
  suggestions: tomSuggestions,
  answers: emptyInterviewAnswers(),
})
check(
  "unplaced lists partner, past, child",
  unplaced.map((row) => row.rowLabel),
  ["Partner: Phil", "Past partner: Pam", "Child: Henry"]
)

const withFormer: ClientBackgroundSuggestions = {
  ...tomSuggestions,
  pastPartnerPeople: [{ seedTitle: "Your former partner" }],
  partnerPeople: [],
  childPeople: [],
}
check(
  "unplaced includes CP-11 former partner seed title",
  section5UnplacedPeople({ suggestions: withFormer, answers: emptyInterviewAnswers() }).map(
    (row) => row.rowLabel
  ),
  ["Past partner: Your former partner"]
)

let deleted = recordUnplacedPersonDecision(
  emptyInterviewAnswers(),
  "relationships.person.partner.0",
  "kept",
  "2026-12-02T00:00:00.000Z"
)
check(
  "Delete settles partner name off the list",
  section5UnplacedPeople({ suggestions: tomSuggestions, answers: deleted }).map((row) => row.kind),
  ["past", "child"]
)

let placed = recordUnplacedPersonDecision(
  emptyInterviewAnswers(),
  "relationships.person.child.0",
  "used",
  "2026-12-02T00:00:00.000Z",
  "person-henry"
)
check(
  "placing a child removes them from unplaced",
  section5UnplacedPeople({ suggestions: tomSuggestions, answers: placed }).map((row) => row.kind),
  ["partner", "past"]
)

// Same name already in the tree still stays unplaced until a decision is recorded.
const peopleWithPhil: RelationshipRecord[] = [
  {
    relationshipRecordId: "r1",
    relationshipBlockId: "b1",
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
  },
]
check(
  "same name in tree still listed until placed or deleted",
  section5UnplacedPeople({ suggestions: tomSuggestions, answers: emptyInterviewAnswers() }).some(
    (row) => row.name === "Phil"
  ),
  true
)
void peopleWithPhil

// Stale decision for an index that no longer exists is ignored for listing.
let stale = recordUnplacedPersonDecision(
  emptyInterviewAnswers(),
  "relationships.person.partner.9",
  "kept",
  "2026-12-02T00:00:00.000Z"
)
check(
  "stale decision does not hide other names",
  section5UnplacedPeople({ suggestions: tomSuggestions, answers: stale }).length,
  3
)

// —— ⊕ Child lists only unplaced children ——
check(
  "unplaced children only",
  section5UnplacedChildren({ suggestions: tomSuggestions, answers: emptyInterviewAnswers() }).map(
    (row) => row.name
  ),
  ["Henry"]
)
check(
  "unplaced children empty after place",
  section5UnplacedChildren({ suggestions: tomSuggestions, answers: placed }).length,
  0
)

// —— Children warning ——
const noBlocks: RelationshipBlock[] = []
const noPeople: RelationshipRecord[] = []
check(
  "children warning when yes + none recorded + no unplaced",
  section5YellowPrompts({
    recordedStatus: emptyStatus,
    blocks: noBlocks,
    people: noPeople,
    suggestions: {
      ...tomSuggestions,
      childPeople: [],
      partnerPeople: [],
      pastPartnerPeople: [],
    },
    answers: emptyInterviewAnswers(),
  })
    .filter((p) => p.id === "children_warning")
    .map((p) => p.label),
  ["The client said they have children. None recorded."]
)

check(
  "children warning suppressed when unplaced children waiting",
  section5YellowPrompts({
    recordedStatus: emptyStatus,
    blocks: noBlocks,
    people: noPeople,
    suggestions: tomSuggestions,
    answers: emptyInterviewAnswers(),
  }).some((p) => p.id === "children_warning"),
  false
)

check(
  "children warning for in person",
  section5YellowPrompts({
    recordedStatus: emptyStatus,
    blocks: noBlocks,
    people: noPeople,
    suggestions: {
      identity: {},
      education: {},
      occupation: {},
      living: {},
      hasChildren: { source: { kind: "in_person" } },
    },
    answers: emptyInterviewAnswers(),
  })
    .filter((p) => p.id === "children_warning")
    .map((p) => p.label),
  ["The client wants to talk about children in person."]
)

check(
  "no children warning when client said no",
  section5YellowPrompts({
    recordedStatus: emptyStatus,
    blocks: noBlocks,
    people: noPeople,
    suggestions: {
      identity: {},
      education: {},
      occupation: {},
      living: {},
      hasChildren: { source: { kind: "no" }, answer: { label: "No", apply: "no" } },
    },
    answers: emptyInterviewAnswers(),
  }).some((p) => p.id === "children_warning"),
  false
)

// —— Previous block with no status ——
const previousNoStatus: RelationshipBlock = {
  relationshipBlockId: "prev-1",
  kind: "client_previous",
  parentRecordId: null,
  parentSide: "",
  status: "",
  statusDetail: "",
  arrangementType: "",
  arrangementDetail: "",
  startedOn: "",
  endedOn: "",
  childrenAnswer: "",
  siblingsAnswer: "",
  displayOrder: 0,
}
check("previous block with no status is attention", blockHeadingNeedsStatusAttention(previousNoStatus), true)
check(
  "previous missing status blocks Confirm via prompt",
  section5YellowPrompts({
    recordedStatus: { relationshipStatus: "single", relationshipStatusOther: "" },
    blocks: [previousNoStatus],
    people: noPeople,
    suggestions: { identity: {}, education: {}, occupation: {}, living: {} },
    answers: setItemAnswer(emptyInterviewAnswers(), "s5_previous", "yes"),
  }).some((p) => p.id === "previous_status_missing"),
  true
)

// Partner details needed for Separated
check(
  "Separated with no partner → partner details needed",
  section5YellowPrompts({
    recordedStatus: { relationshipStatus: "separated", relationshipStatusOther: "" },
    blocks: noBlocks,
    people: noPeople,
    suggestions: { identity: {}, education: {}, occupation: {}, living: {} },
    answers: emptyInterviewAnswers(),
  })
    .filter((p) => p.id === "partner_needed")
    .map((p) => p.label),
  ["Partner details needed"]
)

check(
  "Divorced with no previous → former partner details needed",
  section5YellowPrompts({
    recordedStatus: { relationshipStatus: "divorced", relationshipStatusOther: "" },
    blocks: noBlocks,
    people: noPeople,
    suggestions: { identity: {}, education: {}, occupation: {}, living: {} },
    answers: emptyInterviewAnswers(),
  })
    .filter((p) => p.id === "former_partner_needed")
    .map((p) => p.label),
  ["Former partner details needed"]
)

// —— Counts and Confirm label ——
const screen1 = section5ConfirmCounts({
  answers: emptyInterviewAnswers(),
  suggestions: tomSuggestions,
  recordedStatus: emptyStatus,
  blocks: noBlocks,
  people: noPeople,
})
check("screen 1 unanswered = 3 unplaced + 1 partner prompt", screen1.unanswered, 4)
check("screen 1 client changes = status + previous", screen1.clientChanges, 2)
check(
  "screen 1 helper",
  screen1.helperLabel,
  "Place 3 people and answer 1 question first"
)
check(
  "helper label builder",
  section5ConfirmHelperLabel(3, 1),
  "Place 3 people and answer 1 question first"
)

const acceptBlocked = prepareAcceptSection5({
  answers: emptyInterviewAnswers(),
  suggestions: tomSuggestions,
  recordedStatus: emptyStatus,
  blocks: noBlocks,
  people: noPeople,
  expectedFieldKeys: [RELATIONSHIP_STATUS_FIELD_KEY, S5_PREVIOUS_FIELD_KEY],
  at: "2026-12-02T00:00:00.000Z",
})
check("accept refused while unanswered", acceptBlocked.ok, false)

// Placement options
check(
  "partner placement option",
  placementOptionsForUnplaced({
    kind: "partner",
    blocks: noBlocks,
    people: noPeople,
    recordedStatus: { relationshipStatus: "defacto", relationshipStatusOther: "" },
  }).map((o) => o.label),
  ["Current relationship"]
)
check(
  "past partner placement",
  placementOptionsForUnplaced({
    kind: "past",
    blocks: noBlocks,
    people: noPeople,
    recordedStatus: emptyStatus,
  }).map((o) => o.label),
  ["New past relationship"]
)
check(
  "child placement includes no partner recorded",
  placementOptionsForUnplaced({
    kind: "child",
    blocks: noBlocks,
    people: noPeople,
    recordedStatus: emptyStatus,
  }).some((o) => o.id === "other_children"),
  true
)

console.log("ok — interview-section-5.selftest")
