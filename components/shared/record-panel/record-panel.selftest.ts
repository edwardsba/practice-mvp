/**
 * Shared record panel steps (PN-2). Drives the pure reducer. No browser, no database.
 */

import assert from "node:assert/strict"

import {
  applyRecordDeleted,
  initialRecordPanelState,
  reduceRecordPanel,
  shouldLoadForm,
  stepBehind,
  type RecordPanelEvent,
  type RecordPanelProcessState,
} from "@/components/shared/record-panel/record-panel-state"
import { recordTypeIds, recordTypeName, recordTypeTitle } from "@/components/shared/record-panel/record-type-meta"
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
  const form = run(initialRecordPanelState("choose"), { type: "add-new" })
  check("the form takes the list's place", [form.step, shouldLoadForm(form)], ["form", true])
  const saved = run(form, { type: "save", id: "new" })
  check("saved is chosen", [saved.step, saved.pendingChosenId], ["choose", "new"])
  const back = run(form, { type: "leave" })
  check("Back returns to the list", [back.open, back.step], [true, "choose"])
  check("Back from the list closes", run(back, { type: "leave" }).open, false)
}

// A new record shows its saved details. An edit closes on the page underneath, unless something is asked next.
{
  const added = run(initialRecordPanelState("add"), {
    type: "save",
    id: "r1",
    details: { offerWelcome: true },
  })
  check("add shows details", [added.step, added.recordId, added.detailsFlags?.offerWelcome], ["details", "r1", true])
  check("closing details closes", run(added, { type: "leave" }).open, false)
  check("leaving a new form closes", run(initialRecordPanelState("add"), { type: "leave" }).open, false)

  const view = initialRecordPanelState("view", "r2")
  check("view opens on details", [view.step, view.recordId], ["details", "r2"])
  const edit = run(view, { type: "edit" })
  check("Edit opens the form", [edit.step, edit.recordId], ["form", "r2"])
  const left = run(edit, { type: "leave" })
  check("leaving an edit goes back to the details", [left.open, left.step, left.recordId], [true, "details", "r2"])
  check("and then closes", run(left, { type: "leave" }).open, false)
  check("an edit a page opened closes on that page", run(initialRecordPanelState("edit", "r3"), { type: "leave" }).open, false)
  const addedThenEdited = run(added, { type: "edit" }, { type: "leave" })
  check("the same after adding", [addedThenEdited.open, addedThenEdited.step], [true, "details"])
  check(
    "Back is shown only when there is a step behind",
    [view, edit, added, run(added, { type: "edit" }), initialRecordPanelState("edit", "r3"), initialRecordPanelState("add")].map(stepBehind),
    [null, "details", null, "details", null, null]
  )
  check("edit mode opens the form", initialRecordPanelState("edit", "r3").step, "form")
  const fromPage = initialRecordPanelState("edit", "r3")
  check("a saved edit closes", run(fromPage, { type: "save", id: "r3" }).open, false)
  const asks = run(fromPage, { type: "save", id: "r3", details: { promptPreSession: true } })
  check("a saved edit that asks something stays", [asks.open, asks.step], [true, "details"])
  const fromDetails = run(edit, { type: "save", id: "r2" })
  check("an edit opened from the details goes back to them", [fromDetails.open, fromDetails.step], [true, "details"])
  check("close closes at once", run(edit, { type: "close" }).open, false)
}

// After a delete the opener decides, or the panel closes.
{
  const told: string[] = []
  applyRecordDeleted("r1", (id) => told.push(id), () => told.push("closed"))
  applyRecordDeleted("r1", undefined, () => told.push("closed"))
  check("delete", told, ["r1", "closed"])
}

// Every record type is named once, and its titles are made from that.
{
  assert.equal(recordTypeIds().length, 14)
  for (const id of recordTypeIds()) {
    check(`${id} title`, recordTypeTitle(id, "Add"), `Add ${recordTypeName(id)}`)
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
