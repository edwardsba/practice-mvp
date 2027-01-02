/** The addresses that open the side panel (PN-2), and the old pages' addresses (PN-1). */

import assert from "node:assert/strict"

import { MOVED_FORMS } from "@/lib/navigation/moved-forms"
import nextConfig from "../../next.config"
import {
  addAssessmentHref,
  backgroundPanelHref,
  opensOverThisPage,
  panelHref,
  readAddAssessment,
  readBackground,
  readPanel,
  readStart,
  withoutPanel,
} from "@/lib/navigation/panel-url"

const query = (href: string) => new URLSearchParams(href.split("?")[1])
const id = "00000000-0000-4000-8000-000000000001"

// --- written and read back ---
assert.equal(panelHref("/funding/claims", "new-claim"), "/funding/claims?panel=new-claim")
assert.deepEqual(readPanel(query(panelHref("/funding/claims", "new-claim"))), { mode: "add", record: "claim" })
assert.deepEqual(readPanel(query(panelHref("/x", "edit-funding-approval", { id }))), {
  mode: "edit",
  record: "funding-approval",
  id,
})
assert.deepEqual(readPanel(query(panelHref("/calendar", "appointment", { id }))), { mode: "view", record: "appointment", id })
assert.equal(readPanel(query("/practice?panel=edit-practice"))?.mode, "edit", "there is one practice, so no id")

// --- nothing opens on an address that asks for nothing real ---
for (const odd of ["", "panel=", "panel=edit-claim", "panel=edit-", "panel=new-constructor", `panel=edit-nothing&id=${id}`, "panel=NEW-CLAIM"]) {
  assert.equal(readPanel(new URLSearchParams(odd)), null, `"${odd}" opens nothing`)
}

// --- the page underneath keeps its own address ---
const calendar = "view=week&date=2026-12-30&clientId=abc"
const slot = panelHref("/calendar", "new-appointment", {
  current: calendar,
  start: { date: "2026-12-31", time: "09:00", client_id: "abc" },
})
assert.equal(query(slot).get("time"), "09:00")
assert.equal(withoutPanel("/calendar", query(slot)), "/calendar?view=week&date=2026-12-31&clientId=abc")
assert.equal(withoutPanel("/funding/claims", query(`/x?panel=edit-claim&id=${id}`)), "/funding/claims")
const next = query(panelHref("/calendar", "appointment", { id, current: query(slot) }))
assert.deepEqual([next.get("time"), next.get("client_id")], [null, null], "one panel's start is never left for the next")

// --- Add assessment (AS-7) ---
const adding = addAssessmentHref("/clients/x", id, { preselect: "LRAMP", current: `tab=2&panel=edit-claim&id=${id}` })
assert.deepEqual(readAddAssessment(query(adding)), { clientId: id, preselect: "LRAMP", note: null })
assert.equal(readPanel(query(adding)), null, "it isn't a record")
assert.equal(withoutPanel("/clients/x", query(adding)), "/clients/x?tab=2")
assert.equal(readAddAssessment(query("/x?panel=add-assessment")), null, "nobody to add it for")
const several = addAssessmentHref("/x", id, { preselect: ["BTP", "ASSIST"] })
assert.equal(readAddAssessment(query(several))?.preselect, "BTP,ASSIST")
assert.equal(readAddAssessment(query(addAssessmentHref("/x", id, { preselect: [] })))?.preselect, null)
const forNote = addAssessmentHref("/x", id, { note: { id, newNote: { appointmentId: null } }, current: "note_id=n" })
assert.deepEqual(readAddAssessment(query(forNote))?.note, { id, newNote: { appointmentId: null } })
assert.deepEqual(readAddAssessment(query(addAssessmentHref("/x", id, { note: { id } })))?.note, { id, newNote: undefined })
assert.equal(withoutPanel("/x", query(forNote)), "/x?note_id=n", "a new note keeps its own id under the panel")
const oldStart = MOVED_FORMS.find(([from]) => from.endsWith("/assessments/start"))![1]
assert.ok(readAddAssessment(query(oldStart)), "the old Start assessment page opens it")

// --- old addresses ---
assert.equal(MOVED_FORMS.length, 23)
assert.equal(new Set(MOVED_FORMS.map(([from]) => from)).size, 23)
for (const [from, to] of MOVED_FORMS) {
  // Client details holds its own forms (PG-14).
  if (to === "/clients/:id" || from.endsWith("/assessments/start")) continue
  const opened = readPanel(query(to))
  assert.ok(opened, `${from} opens a panel`)
  assert.equal(opened.mode, from.endsWith("/new") ? "add" : "edit", from)
}

void (async () => {
  const redirects = await nextConfig.redirects!()
  assert.deepEqual(
    (Array.isArray(redirects) ? redirects : []).map((row) => [row.source, row.destination]),
    MOVED_FORMS.map((row) => [...row]),
    "the app sends every old address on"
  )
})()

// --- what an older link said a new record is for still counts ---
assert.equal(readStart(new URLSearchParams("clientId=a&date=2026-12-31")).client_id, "a")
assert.equal(readStart(new URLSearchParams("claimId=b")).claim_id, "b")
assert.equal(readStart(new URLSearchParams("client_id=new&clientId=old")).client_id, "new")

// --- a panel over this page leaves it where it is ---
assert.equal(opensOverThisPage("/session-notes/n1?panel=appointment&id=a1", "/session-notes/n1"), true)
assert.equal(opensOverThisPage("?panel=appointment&id=a1", "/session-notes/n1"), true)
assert.equal(opensOverThisPage("/calendar?panel=appointment&id=a1", "/session-notes/n1"), false, "another page opens at its top")
assert.equal(opensOverThisPage("/session-notes/n1?edit=1", "/session-notes/n1"), false)
assert.equal(opensOverThisPage("/session-notes/n1", "/session-notes/n1"), false)

// --- the client's Background ---
const background = backgroundPanelHref("/session-notes/n1", "c1", "panel=appointment&id=a1")
assert.equal(background, "/session-notes/n1?panel=background&client_id=c1")
assert.deepEqual(readBackground(query(background)), { clientId: "c1" })
assert.equal(readBackground(query("/calendar?panel=background")), null)
assert.equal(readPanel(query(background)), null)
assert.equal(withoutPanel("/session-notes/n1", query(background)), "/session-notes/n1")

console.log("panel-url.selftest.ts: ok")
