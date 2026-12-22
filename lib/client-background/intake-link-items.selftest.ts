/**
 * DB-free: intake link lines leave out details already held.
 */

import assert from "node:assert/strict"

import {
  intakeLinkFieldKey,
  intakeLinkItems,
  type IntakeHeldDetails,
} from "@/lib/client-background/intake-link-items"

const held: IntakeHeldDetails = {
  mainContact: {
    name: "Dr Michelle Lee",
    organisation: "Junction Medical",
  },
  supervisingNames: [],
  medicalContactNames: ["Dr Michelle Lee"],
  insurerOrganisationNames: ["HCF"],
  planManagerOrganisationName: null,
}

const unchangedGp = intakeLinkItems(
  "instance-1",
  {
    in_has_gp: ["yes"],
    in_gp_name: ["michelle lee"],
    in_gp_clinic: ["Junction Medical"],
  },
  {},
  held
)
assert.equal(
  unchangedGp.find((item) => item.item === "gp")?.alreadyRecorded,
  true,
  "held GP typed without the title is shown as already recorded"
)

const differentGp = intakeLinkItems(
  "instance-1",
  {
    in_has_gp: ["yes"],
    in_gp_name: ["Dr Alex Chen"],
    in_gp_clinic: ["Junction Medical"],
  },
  {},
  held
)
assert.equal(
  differentGp.some((item) => item.item === "gp"),
  true,
  "a different GP name still shows a line"
)

const heldFund = intakeLinkItems(
  "instance-1",
  { in_health_fund: ["HCF"] },
  {},
  held
)
assert.equal(
  heldFund.find((item) => item.item === "health_fund")?.alreadyRecorded,
  true,
  "a health fund matching a claim organisation is shown as already recorded"
)


const splitGp = intakeLinkItems(
  "instance-1",
  {
    in_has_gp: ["yes"],
    in_gp_first_name: ["Michelle"],
    in_gp_last_name: ["Lee"],
    in_gp_clinic: ["Junction Medical"],
  },
  {},
  held
)
assert.equal(
  splitGp.find((item) => item.item === "gp")?.alreadyRecorded,
  true,
  "held GP with separate first/last is shown as already recorded"
)

const splitDifferent = intakeLinkItems(
  "instance-1",
  {
    in_has_gp: ["yes"],
    in_gp_first_name: [""],
    in_gp_last_name: ["Chen"],
    in_gp_clinic: ["Junction Medical"],
  },
  {},
  held
)
assert.equal(
  splitDifferent.some((item) => item.item === "gp"),
  true,
  "a different last name still shows a GP line"
)
const gpLine = splitDifferent.find((item) => item.item === "gp")
assert.equal(gpLine?.firstName, "")
assert.equal(gpLine?.lastName, "Chen")
assert.equal(gpLine?.name, "Chen")

const athertonHeld: IntakeHeldDetails = {
  mainContact: {
    name: "Michael Atherton",
    organisation: "Junction Medical",
  },
  supervisingNames: [],
  medicalContactNames: ["Michael Atherton"],
  insurerOrganisationNames: [],
  planManagerOrganisationName: null,
}
const athertonAnswers = {
  in_has_gp: ["yes"],
  in_gp_first_name: ["Michael"],
  in_gp_last_name: ["Atherton"],
  in_gp_clinic: ["Junction Medical"],
}
const athertonFieldKey = intakeLinkFieldKey("instance-1", "gp")

const linkedMatchingGp = intakeLinkItems(
  "instance-1",
  athertonAnswers,
  {
    [athertonFieldKey]: {
      choice: "used",
      at: "2026-12-16T00:00:00.000Z",
    },
  },
  athertonHeld
)
const linkedGp = linkedMatchingGp.find((item) => item.item === "gp")
assert.ok(linkedGp, "linked GP that matches held name is still shown for Undo")
assert.equal(linkedGp.decided, true)
assert.equal(linkedGp.decision, "used")

const undecidedMatchingGp = intakeLinkItems(
  "instance-1",
  athertonAnswers,
  {},
  athertonHeld
)
assert.equal(
  undecidedMatchingGp.find((item) => item.item === "gp")?.alreadyRecorded,
  true,
  "undecided GP that matches held name is shown as already recorded"
)

console.log("intake-link-items.selftest.ts: ok")
