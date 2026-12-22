/**
 * Round BR.3 selftests for Section 12 ("Primary caregivers and siblings"):
 * 1. Who raised you: choices to arrangements, more than one allowed, kinship shown as Other relatives.
 * 2. The parents' status list includes Unknown.
 * 3. The "Status to check" rule for a current relationship with an ended status.
 * 4. Not-placed detection (and exclusion of section 11 intimate partner/child).
 * 5. Section 12 warnings and the pill text (no Yes/No/N/A, no Nothing to record).
 */

import assert from "node:assert/strict"

import { emptyInterviewAnswers, INTERVIEW_SECTIONS } from "@/lib/client-background/interview-answers"
import {
  BIOLOGICAL_PARENTS_STATUS_OPTIONS,
  WHO_RAISED_YOU_OPTIONS,
  caregiverPlacementOptions,
  caregiverUnplacedPeople,
  formatBiologicalParentsStatusLine,
  formatWhoRaisedYouSummary,
  normalizeArrangementType,
  parentOtherStatusNeedsCheck,
  planWhoRaisedYouSave,
  section12InterviewStatus,
  section12Warnings,
  whoRaisedYouFromBlocks,
} from "@/lib/client-background/interview-section-12"
import { toRelationshipBlock } from "@/lib/client-background/map"
import { buildRelationshipTree } from "@/lib/client-background/relationship-tree"
import { normalizeCaregiverRelationship } from "@/lib/client-background/sanitize"
import {
  ARRANGEMENT_TYPES,
  arrangementTypeLabel,
  CAREGIVER_RELATIONSHIPS,
  emptyBlockAnswers,
  type RelationshipBlock,
  type RelationshipRecord,
} from "@/lib/client-background/types"
import { sectionProgressClass, statusPillLabel } from "@/lib/section-status"
import { doneChipClass, statusColours } from "@/lib/ui/status-colours"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

function makeBlock(partial: Partial<RelationshipBlock> & { relationshipBlockId: string; kind: RelationshipBlock["kind"] }): RelationshipBlock {
  return {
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
    ...partial,
  }
}

function makePerson(partial: Partial<RelationshipRecord> & { relationshipRecordId: string }): RelationshipRecord {
  return {
    relationshipToClient: "other_caregiver",
    sex: "",
    givenName: "",
    displayOrder: 0,
    dateOfBirth: "",
    healthStatus: "",
    deceased: false,
    ageAtDeath: null,
    dateOfDeath: "",
    healthOrCauseOfDeath: "",
    childTypeDetail: "",
    supportive: "",
    conflict: "",
    qualityOfRelationship: "",
    dependency: "",
    livingSituation: "",
    caregiverRelationship: "",
    caregiverRelationshipDetail: "",
    notKnown: false,
    relationshipBlockId: null,
    blockRole: "",
    blockRoleType: "",
    placementReview: "",
    ...partial,
  }
}

// --- 1. Who raised you: choices, multi-select, legacy kinship → Other relatives ---
check(
  "Who raised you has all 7 options",
  WHO_RAISED_YOU_OPTIONS.map((o) => o.id),
  [
    "biological_parents",
    "adoption",
    "grandparent_care",
    "other_relatives",
    "foster_care",
    "residential",
    "other",
  ]
)
check("kinship_care removed from ARRANGEMENT_TYPES", (ARRANGEMENT_TYPES as readonly string[]).includes("kinship_care"), false)
check("other_relatives in ARRANGEMENT_TYPES", (ARRANGEMENT_TYPES as readonly string[]).includes("other_relatives"), true)
check("kinship_carer removed from CAREGIVER_RELATIONSHIPS", (CAREGIVER_RELATIONSHIPS as readonly string[]).includes("kinship_carer"), false)
check("Grandparent care renamed to Grandparents", arrangementTypeLabel("grandparent_care"), "Grandparents")
check("legacy kinship_care displays as Other relatives", arrangementTypeLabel("kinship_care"), "Other relatives")
check("normalizeArrangementType maps kinship_care → other_relatives", normalizeArrangementType("kinship_care"), "other_relatives")
check("legacy kinship_carer normalises to other_relative", normalizeCaregiverRelationship("kinship_carer", ""), {
  kind: "other_relative",
  detail: "",
})

const mappedKinship = toRelationshipBlock({
  relationshipBlockId: "b-kin",
  kind: "caregiver_arrangement",
  parentRecordId: null,
  parentSide: null,
  status: null,
  statusDetail: null,
  arrangementType: "kinship_care",
  arrangementDetail: null,
  startedOn: "1985",
  endedOn: "1990",
  displayOrder: 1,
})
check("toRelationshipBlock maps stored kinship_care → other_relatives", mappedKinship.arrangementType, "other_relatives")

const multiBlocks: RelationshipBlock[] = [
  makeBlock({
    relationshipBlockId: "bio",
    kind: "biological_parents",
    raisedClient: true,
    status: "divorced",
    startedOn: "1972",
    endedOn: "2020",
  }),
  makeBlock({
    relationshipBlockId: "gp",
    kind: "caregiver_arrangement",
    arrangementType: "grandparent_care",
    startedOn: "1985",
    endedOn: "1990",
    displayOrder: 1,
  }),
  mappedKinship,
]
const whoState = whoRaisedYouFromBlocks(multiBlocks)
check("multi-choice reads biological + multiple arrangements", {
  bio: whoState.biologicalParents,
  types: whoState.arrangements.map((a) => a.arrangementType),
}, {
  bio: true,
  types: ["grandparent_care", "other_relatives"],
})
check(
  "formatWhoRaisedYouSummary formats biological + arrangements with years",
  formatWhoRaisedYouSummary(multiBlocks),
  "Biological parents · Grandparents (about 1985–1990) · Other relatives (about 1985–1990)"
)
check("empty blocks → Who raised you is null", formatWhoRaisedYouSummary([]), null)

// --- 2. Parents' status list includes Unknown ---
check(
  "Biological parents status list includes Unknown",
  BIOLOGICAL_PARENTS_STATUS_OPTIONS.some((opt) => opt.value === "unknown" && opt.label === "Unknown"),
  true
)
check(
  "formatBiologicalParentsStatusLine for Unknown",
  formatBiologicalParentsStatusLine(makeBlock({ relationshipBlockId: "bio", kind: "biological_parents", status: "unknown" })),
  "Unknown"
)
check(
  "formatBiologicalParentsStatusLine for Divorced · 1972–2020",
  formatBiologicalParentsStatusLine(multiBlocks[0]),
  "Divorced · 1972–2020"
)

// Unnamed parent renders "Mother · name not recorded" (not "Mother · mother")
const unnamedParentTree = buildRelationshipTree({
  blocks: [multiBlocks[0]!],
  relationships: [
    makePerson({
      relationshipRecordId: "m1",
      relationshipToClient: "mother",
      relationshipBlockId: "bio",
      blockRole: "parent",
      blockRoleType: "mother",
      givenName: "",
    }),
  ],
  blockAnswers: emptyBlockAnswers(),
  dateOfBirth: null,
  asOf: "2026-12-04",
  caregiversV2: true,
})
const bioSection = unnamedParentTree.parents.children[0]
assert.equal(bioSection?.kind, "section")
const bioBlockNode = bioSection.children[0]
assert.equal(bioBlockNode?.kind, "block")
const motherNode = bioBlockNode.children[0]
assert.equal(motherNode?.kind, "person")
check("unnamed parent shows Mother · name not recorded", motherNode.line, "Mother · name not recorded")

// --- 3. "Status to check" rule for current relationship with ended status ---
const brokenCurrent = makeBlock({
  relationshipBlockId: "mo1",
  kind: "parent_other",
  parentSide: "mother",
  status: "divorced",
  endedOn: "",
})
const validEnded = makeBlock({
  relationshipBlockId: "mo2",
  kind: "parent_other",
  parentSide: "mother",
  status: "divorced",
  endedOn: "2010",
})
const validCurrent = makeBlock({
  relationshipBlockId: "mo3",
  kind: "parent_other",
  parentSide: "mother",
  status: "married",
  endedOn: "",
})
check("current parent_other with divorced status needs check", parentOtherStatusNeedsCheck(brokenCurrent), true)
check("ended parent_other with divorced status is ok", parentOtherStatusNeedsCheck(validEnded), false)
check("current parent_other with married status is ok", parentOtherStatusNeedsCheck(validCurrent), false)

const brokenTree = buildRelationshipTree({
  blocks: [multiBlocks[0]!, brokenCurrent],
  relationships: [],
  blockAnswers: emptyBlockAnswers(),
  dateOfBirth: null,
  asOf: "2026-12-04",
  caregiversV2: true,
})
const motherOtherSection = brokenTree.parents.children[1]
assert.equal(motherOtherSection?.kind, "section")
const brokenNode = motherOtherSection.children[0]
assert.equal(brokenNode?.kind, "block")
check("broken current parent_other heading reads Status to check (never Divorced · current)", brokenNode.heading, "Status to check")

// --- 4. Not-placed detection ---
const unplacedSibling = makePerson({
  relationshipRecordId: "u-sib",
  relationshipToClient: "sibling_full",
  blockRole: "sibling",
  givenName: "Sam",
  relationshipBlockId: null,
})
const unplacedPartner = makePerson({
  relationshipRecordId: "u-part",
  relationshipToClient: "prior_partner",
  blockRole: "partner",
  givenName: "Alex",
  relationshipBlockId: null,
})
const placedParent = makePerson({
  relationshipRecordId: "p-mom",
  relationshipToClient: "mother",
  blockRole: "parent",
  blockRoleType: "mother",
  givenName: "Pat",
  relationshipBlockId: "bio",
})
check(
  "caregiverUnplacedPeople finds section 12 unplaced people and ignores intimate partners",
  caregiverUnplacedPeople(multiBlocks, [unplacedSibling, unplacedPartner, placedParent]).map(
    (p) => p.relationshipRecordId
  ),
  ["u-sib"]
)
assert.ok(
  caregiverPlacementOptions(multiBlocks, [placedParent]).length >= 3,
  "placement options list biological parents + caregiver arrangements"
)
console.log("ok — placement options built")

// --- 5. Section 12 warnings and pill text ---
const section12 = INTERVIEW_SECTIONS.find((s) => s.number === 12)!
check("section 12 has nothingToRecord false", section12.nothingToRecord, false)
check("section 12 has no Yes/No/N/A item questions", section12.items.length, 0)

const allFourWarnings = section12Warnings({
  blocks: [
    makeBlock({ relationshipBlockId: "bio", kind: "biological_parents" }),
    brokenCurrent,
  ],
  people: [unplacedSibling],
})
check("section 12 lists all 4 warning types", allFourWarnings, [
  "Who raised you: not recorded",
  "Biological parents' relationship: not recorded",
  "Sam: not placed",
  "Mother's other relationship: status to check",
])

const openStatus = section12InterviewStatus({
  answers: emptyInterviewAnswers(),
  blocks: [
    makeBlock({ relationshipBlockId: "bio", kind: "biological_parents" }),
    brokenCurrent,
  ],
  people: [unplacedSibling],
})
check("pill shows 4 to answer", statusPillLabel(openStatus), "4 to answer")
check("chip is amber while warnings exist", sectionProgressClass(openStatus), statusColours.attention.chip)

const readyStatus = section12InterviewStatus({
  answers: emptyInterviewAnswers(),
  blocks: [multiBlocks[0]!],
  people: [placedParent],
})
check("pill reads Ready to confirm when 0 warnings", statusPillLabel(readyStatus), "Ready to confirm")

const confirmedWithWarnings = section12InterviewStatus({
  answers: {
    version: 1,
    items: {},
    sections: { "12": { confirmed: true, confirmedAt: "2026-12-04T00:00:00.000Z" } },
    clientDecisions: {},
  },
  blocks: [makeBlock({ relationshipBlockId: "bio", kind: "biological_parents" })],
  people: [],
})
check("confirmed with warnings reads Confirmed · 2 warnings", statusPillLabel(confirmedWithWarnings), "Confirmed · 2 warnings")
check("confirmed chip is green", sectionProgressClass(confirmedWithWarnings), doneChipClass)

// --- 6. Round CL.1 (B): Biological parents stored via raisedClient, Other keeps arrangementDetail ---
const savePlan = planWhoRaisedYouSave({
  existingBlocks: [
    { relationshipBlockId: "bio", kind: "biological_parents", arrangementType: null, displayOrder: 0 },
    { relationshipBlockId: "other-1", kind: "caregiver_arrangement", arrangementType: "other", displayOrder: 1 },
  ],
  blockIdsWithPeople: new Set(),
  value: {
    biologicalParents: true,
    arrangements: [
      {
        arrangementType: "other",
        blockId: "other-1",
        arrangementDetail: "  Family friend  ",
        startedOn: "1992",
        endedOn: "1996",
      },
      {
        arrangementType: "foster_care",
        arrangementDetail: "should be cleared",
        startedOn: "1996",
        endedOn: "",
      },
    ],
  },
})
check("planWhoRaisedYouSave writes raisedClient on biological_parents", savePlan.bioUpdate, {
  relationshipBlockId: "bio",
  raisedClient: true,
})
check("planWhoRaisedYouSave keeps trimmed arrangementDetail for Other", savePlan.arrangementUpdates, [
  {
    relationshipBlockId: "other-1",
    arrangementType: "other",
    arrangementDetail: "Family friend",
    startedOn: "1992",
    endedOn: "1996",
  },
])
check("planWhoRaisedYouSave clears arrangementDetail for non-Other arrangements", savePlan.arrangementInserts, [
  {
    arrangementType: "foster_care",
    arrangementDetail: null,
    startedOn: "1996",
    endedOn: null,
    displayOrder: 2,
  },
])

const clearBioPlan = planWhoRaisedYouSave({
  existingBlocks: [
    { relationshipBlockId: "bio", kind: "biological_parents", arrangementType: null, displayOrder: 0 },
  ],
  blockIdsWithPeople: new Set(),
  value: { biologicalParents: false, arrangements: [] },
})
check("planWhoRaisedYouSave clears raisedClient when unchecked", clearBioPlan.bioUpdate, {
  relationshipBlockId: "bio",
  raisedClient: false,
})

const roundTripBlocks = [
  toRelationshipBlock({
    relationshipBlockId: "bio",
    kind: "biological_parents",
    parentRecordId: null,
    parentSide: null,
    status: "married",
    statusDetail: null,
    arrangementType: null,
    arrangementDetail: null,
    raisedClient: savePlan.bioUpdate!.raisedClient,
    startedOn: null,
    endedOn: null,
    displayOrder: 0,
  }),
  toRelationshipBlock({
    relationshipBlockId: "other-1",
    kind: "caregiver_arrangement",
    parentRecordId: null,
    parentSide: null,
    status: null,
    statusDetail: null,
    arrangementType: savePlan.arrangementUpdates[0]!.arrangementType,
    arrangementDetail: savePlan.arrangementUpdates[0]!.arrangementDetail,
    raisedClient: false,
    startedOn: savePlan.arrangementUpdates[0]!.startedOn,
    endedOn: savePlan.arrangementUpdates[0]!.endedOn,
    displayOrder: 1,
  }),
]
check("round-trip reads biologicalParents from raisedClient and Other detail from arrangementDetail", whoRaisedYouFromBlocks(roundTripBlocks), {
  biologicalParents: true,
  arrangements: [
    {
      arrangementType: "other",
      blockId: "other-1",
      startedOn: "1992",
      endedOn: "1996",
      arrangementDetail: "Family friend",
    },
  ],
})
check(
  "round-trip summary formats Biological parents + Other arrangement detail",
  formatWhoRaisedYouSummary(roundTripBlocks),
  "Biological parents · Family friend (about 1992–1996)"
)
check(
  "biological_parents ignores arrangementDetail when raisedClient is false",
  whoRaisedYouFromBlocks([
    makeBlock({
      relationshipBlockId: "bio",
      kind: "biological_parents",
      raisedClient: false,
      arrangementDetail: "anything",
    }),
  ]).biologicalParents,
  false
)

console.log("interview-section-12.selftest.ts: ok")
