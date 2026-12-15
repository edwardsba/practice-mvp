/**
 * DB-free: intake link lines leave out details already held.
 */

import assert from "node:assert/strict"

import {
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
  unchangedGp.some((item) => item.item === "gp"),
  false,
  "held GP typed without the title is not shown"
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
  heldFund.some((item) => item.item === "health_fund"),
  false,
  "a health fund matching a claim organisation is not shown"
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
  splitGp.some((item) => item.item === "gp"),
  false,
  "held GP with separate first/last is not shown"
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

console.log("intake-link-items.selftest.ts: ok")
