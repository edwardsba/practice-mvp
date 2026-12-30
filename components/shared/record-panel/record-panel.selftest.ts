/**
 * Shared record panel steps (PN-2). Drives the pure reducer. No browser, no database.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  applyRecordDeleted,
  initialRecordPanelState,
  reduceRecordPanel,
  shouldLoadForm,
  type RecordPanelEvent,
  type RecordPanelProcessState,
} from "@/components/shared/record-panel/record-panel-state"
import { RECORD_TYPE_META, recordTypeIds } from "@/components/shared/record-panel/record-type-meta"
import { matchesSearch, prefillFromSearch } from "@/lib/pickers/search"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
}

function run(state: RecordPanelProcessState, ...events: RecordPanelEvent[]) {
  return events.reduce(reduceRecordPanel, state)
}

// Choosing someone on the list: accepted closes, refused stays, a second tap waits.
{
  const picked = run(initialRecordPanelState("choose"), { type: "pick-candidate", id: "a" })
  check("pick waits to be accepted", [picked.open, picked.pendingChosenId], [true, "a"])
  check("a second tap is ignored", run(picked, { type: "pick-candidate", id: "b" }).pendingChosenId, "a")
  check("leaving waits for the choice", run(picked, { type: "leave" }), picked)
  check("add waits too", run(picked, { type: "add-new" }).step, "choose")
  check("accepted closes", run(picked, { type: "chosen-result", accepted: true }).open, false)
  const refused = run(picked, { type: "chosen-result", accepted: false })
  check("refused stays on the list", [refused.open, refused.step, refused.pendingChosenId], [true, "choose", null])
}

// Adding someone while choosing chooses them. There are no details in between.
{
  const form = run(initialRecordPanelState("choose"), { type: "add-new" }, { type: "set-dirty", dirty: true })
  check("the form takes the list's place", [form.step, form.dirty, shouldLoadForm(form)], ["form", true, true])
  const saved = run(form, { type: "save", id: "new", title: "Dr New" })
  check("saved is chosen", [saved.step, saved.pendingChosenId, saved.dirty], ["choose", "new", false])
  const back = run(form, { type: "leave" })
  check("Back returns to the list", [back.open, back.step, back.dirty], [true, "choose", false])
  check("Back from the list closes", run(back, { type: "leave" }).open, false)
}

// Add, view and edit still show the saved details.
{
  const added = run(initialRecordPanelState("add"), {
    type: "save",
    id: "r1",
    title: "New",
    details: { offerWelcome: true },
  })
  check("add shows details", [added.step, added.recordId, added.detailsFlags?.offerWelcome], ["details", "r1", true])
  check("closing details closes", run(added, { type: "leave" }).open, false)
  check("leaving a new form closes", run(initialRecordPanelState("add"), { type: "leave" }).open, false)

  const view = initialRecordPanelState("view", "r2")
  check("view opens on details", [view.step, view.recordId], ["details", "r2"])
  const edit = run(view, { type: "edit" })
  check("Edit opens the form", [edit.step, edit.recordId], ["form", "r2"])
  check("leaving an edit closes", run(edit, { type: "leave" }).open, false)
  check("edit mode opens the form", initialRecordPanelState("edit", "r3").step, "form")
  check("close closes at once", run(edit, { type: "close" }).open, false)
}

// After a delete the opener decides, or the panel closes.
{
  const told: string[] = []
  applyRecordDeleted("r1", (id) => told.push(id), () => told.push("closed"))
  applyRecordDeleted("r1", undefined, () => told.push("closed"))
  check("delete", told, ["r1", "closed"])
}

// Every record type has its form, details and loader.
{
  const source = readFileSync(join(import.meta.dirname, "record-types.tsx"), "utf8")
  for (const id of recordTypeIds()) {
    check(`${id} title`, RECORD_TYPE_META[id].addTitle.startsWith("Add "), true)
    check(`${id} add label`, RECORD_TYPE_META[id].addNewLabel, `+ ${RECORD_TYPE_META[id].addTitle}`)
  }
  for (const part of [
    "ProfessionalForm", "ProfessionalDetails", "getProfessionalById",
    "OrganisationForm", "OrganisationDetails", "getProfessionalOrganisationById",
    "AppointmentForm", "AppointmentDetails", "getAppointmentDetails",
    "ClientRecordForm", "ClientRecordDetails", "getClientRecordDetails",
  ]) {
    check(`${part} wired`, source.includes(part), true)
  }
}

// Search: any word, any order, the line underneath too, accents and capitals ignored.
{
  const row = { label: "Dr Zoë O'Brien", detail: "General practitioner, Harbour Clinic" }
  for (const typed of ["", "zoe", "harbour zoë", "O'BRIEN general", "o\u2019brien", " clinic "]) {
    check(`finds "${typed}"`, matchesSearch(row, typed), true)
  }
  check("every word must match", matchesSearch(row, "zoe hospital"), false)
  check("no line underneath", matchesSearch({ label: "Kim Lee", detail: null }, "null"), false)
}

// A new record starts with what was searched for.
{
  check("nothing typed", prefillFromSearch("client", "  "), null)
  check("client", prefillFromSearch("client", "Kim Lee"), { firstName: "Kim", lastName: "Lee" })
  check("client, one word", prefillFromSearch("client", "Kim"), { firstName: "Kim", lastName: "" })
  check("professional", prefillFromSearch("professional", "Dr Kim Lee"), { title: "Dr", firstName: "Kim", lastName: "Lee" })
  check("organisation", prefillFromSearch("organisation", "Harbour Clinic"), { organisationName: "Harbour Clinic" })
}

console.log("record-panel.selftest.ts: ok")
