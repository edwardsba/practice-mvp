import assert from "node:assert/strict"

import {
  EMPTY_PERSON_DRAFT_ERROR,
  ONE_CURRENT_RELATIONSHIP_ERROR,
  personDraftHasRequiredContent,
  refuseEmptyPersonDraft,
  refuseSecondCurrentFromBlocks,
} from "@/lib/client-background/person-draft"
import {
  addToRelationshipMenuOptions,
  addToRelationshipMenuHeading,
  addingToContextLine,
  childTypeOptionLabel,
} from "@/lib/client-background/add-to-relationship"

// —— Empty person draft refused (Save validation) ——
assert.equal(personDraftHasRequiredContent({ givenName: "", blockRoleType: "" }), false)
assert.equal(refuseEmptyPersonDraft({ givenName: "", blockRoleType: "" }), EMPTY_PERSON_DRAFT_ERROR)
assert.equal(personDraftHasRequiredContent({ givenName: "Jordan", blockRoleType: "" }), true)
assert.equal(refuseEmptyPersonDraft({ givenName: "Jordan", blockRoleType: "" }), null)
assert.equal(personDraftHasRequiredContent({ givenName: "", blockRoleType: "biological" }), true)
assert.equal(refuseEmptyPersonDraft({ givenName: "", blockRoleType: "step_child" }), null)

// —— Second client_current refused ——
assert.equal(
  refuseSecondCurrentFromBlocks([{ kind: "client_current" }], "client_current"),
  ONE_CURRENT_RELATIONSHIP_ERROR
)
assert.equal(refuseSecondCurrentFromBlocks([], "client_current"), null)
assert.equal(refuseSecondCurrentFromBlocks([{ kind: "client_previous" }], "client_current"), null)
assert.equal(refuseSecondCurrentFromBlocks([{ kind: "client_current" }], "client_previous"), null)

// —— Partner/Child menu for intimate relationship line ——
assert.deepEqual(addToRelationshipMenuOptions("client_current"), [
  { role: "partner", label: "Partner" },
  { role: "child", label: "Child" },
])
assert.deepEqual(addToRelationshipMenuOptions("client_previous"), [
  { role: "partner", label: "Partner" },
  { role: "child", label: "Child" },
])
assert.deepEqual(addToRelationshipMenuOptions("parent_other"), [
  { role: "partner", label: "Partner" },
  { role: "sibling", label: "Sibling" },
])
assert.deepEqual(addToRelationshipMenuOptions("caregiver_arrangement"), [
  { role: "caregiver", label: "Caregiver" },
  { role: "sibling", label: "Sibling" },
])
assert.deepEqual(addToRelationshipMenuOptions("biological_parents"), [
  { role: "sibling", label: "Sibling" },
])
assert.deepEqual(addToRelationshipMenuOptions("client_other_children"), [
  { role: "child", label: "Child" },
])

assert.equal(
  addToRelationshipMenuHeading({
    status: "married",
    startedOn: "2014",
    endedOn: "",
    kind: "client_current",
  }),
  "Add to Married (since 2014)"
)

assert.equal(
  addingToContextLine(
    {
      relationshipBlockId: "b1",
      status: "married",
      startedOn: "2014",
      endedOn: "",
      kind: "client_current",
    },
    [
      {
        relationshipRecordId: "p1",
        relationshipBlockId: "b1",
        blockRole: "partner",
        givenName: "Jordan",
        displayOrder: 0,
      } as never,
    ]
  ),
  "Adding to: Married (since 2014) · Jordan"
)

assert.equal(childTypeOptionLabel("step_child", "Jordan"), "Step-child (Jordan's)")
assert.equal(childTypeOptionLabel("biological", "Jordan"), "Biological")

console.log("person-draft.selftest.ts: ok")
