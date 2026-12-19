/**
 * DB-free: shared record panel step logic (PN-2). Test data only.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  applyRecordDeleted,
  initialRecordPanelState,
  reduceRecordPanel,
  shouldLoadRelatedForm,
  type RecordPanelProcessState,
} from "@/components/shared/record-panel/record-panel-state"
import {
  RECORD_TYPE_META,
  discardCopyForRecordType,
  recordTypeIds,
} from "@/components/shared/record-panel/record-type-meta"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

function run(
  state: RecordPanelProcessState,
  ...events: Parameters<typeof reduceRecordPanel>[1][]
): RecordPanelProcessState {
  return events.reduce(reduceRecordPanel, state)
}

// 1. Choose → pick a candidate → onChosen called with its id; true closes.
{
  let state = initialRecordPanelState("professional", "choose")
  state = reduceRecordPanel(state, { type: "pick-candidate", id: "cand-1" })
  check("1 pick sets pending chosen id", state.pendingChosenId, "cand-1")
  check("1 still on choose before onChosen", state.primary.step, "choose")
  state = reduceRecordPanel(state, { type: "chosen-result", accepted: true })
  check("1 true closes", state.open, false)
}

// 2. onChosen returns false → the panel stays on the same step.
{
  let state = initialRecordPanelState("professional", "choose")
  state = reduceRecordPanel(state, { type: "pick-candidate", id: "cand-2" })
  state = reduceRecordPanel(state, { type: "chosen-result", accepted: false })
  check("2 stays open", state.open, true)
  check("2 stays on choose", state.primary.step, "choose")
  check("2 pending cleared", state.pendingChosenId, null)
}

// 3. Choose → "+ Add new" → form → Save → details → close → onChosen with the new id.
{
  let state = initialRecordPanelState("professional", "choose")
  state = run(
    state,
    { type: "add-new" },
    { type: "save", id: "new-pro", title: "Lee, Sam" }
  )
  check("3 save shows details", state.primary.step, "details")
  check("3 details hold the new id", state.primary.recordId, "new-pro")
  state = reduceRecordPanel(state, { type: "close-details" })
  check("3 close details asks onChosen with the new id", state.pendingChosenId, "new-pro")
  state = reduceRecordPanel(state, { type: "chosen-result", accepted: true })
  check("3 then closes", state.open, false)
}

// 4. Form → Cancel → back to choose; with no choose step, Cancel closes.
{
  let state = initialRecordPanelState("professional", "choose")
  state = run(state, { type: "add-new" }, { type: "cancel-form" })
  check("4 cancel returns to choose", state.primary.step, "choose")
  check("4 cancel keeps the panel open", state.open, true)

  let addOnly = initialRecordPanelState("organisation", "add")
  addOnly = reduceRecordPanel(addOnly, { type: "cancel-form" })
  check("4 add-only cancel closes", addOnly.open, false)
}

// 5. Dirty form → close asks to discard; clean form closes at once.
{
  let dirty = initialRecordPanelState("professional", "choose")
  dirty = run(
    dirty,
    { type: "add-new" },
    { type: "set-dirty", dirty: true, level: 1 },
    { type: "request-close" }
  )
  check("5 dirty close asks to discard", dirty.discardOpen, true)
  check("5 dirty close stays open until confirm", dirty.open, true)
  dirty = reduceRecordPanel(dirty, { type: "confirm-discard" })
  check("5 confirm discard closes", dirty.open, false)

  let clean = initialRecordPanelState("professional", "choose")
  clean = run(clean, { type: "add-new" }, { type: "request-close" })
  check("5 clean close leaves at once", clean.open, false)
  check("5 clean close does not ask", clean.discardOpen, false)
}

// 6. Form → related record → second panel; a related request from the second panel is refused.
{
  let state = initialRecordPanelState("professional", "choose")
  state = run(
    state,
    { type: "add-new" },
    { type: "open-related", recordType: "organisation" }
  )
  check("6 second panel opens", state.secondary?.step, "form")
  check("6 second panel is the organisation", state.secondary?.recordType, "organisation")
  state = reduceRecordPanel(state, {
    type: "open-related",
    recordType: "organisation",
  })
  check("6 third panel refused", state.relatedRefused, true)
  check("6 still only one nested panel", state.secondary?.recordType, "organisation")
}

// 7. Second panel: Save → details → close → the first form receives the new record as chosen.
{
  let state = initialRecordPanelState("professional", "choose")
  state = run(
    state,
    { type: "add-new" },
    { type: "open-related", recordType: "organisation" },
    { type: "related-save", id: "org-9", title: "Harbour Clinic" },
    { type: "close-related-details" }
  )
  check("7 second panel closed", state.secondary, null)
  check("7 first form still open", state.primary.step, "form")
  check("7 related record chosen", state.relatedApplied, {
    id: "org-9",
    label: "Harbour Clinic",
  })
}

// 8. Leaving the second panel without saving → the first form is unchanged.
{
  let state = initialRecordPanelState("professional", "choose")
  state = run(
    state,
    { type: "add-new" },
    { type: "set-dirty", dirty: true, level: 1 },
    { type: "open-related", recordType: "organisation" },
    { type: "dismiss-related" }
  )
  check("8 second panel gone", state.secondary, null)
  check("8 first form still on form", state.primary.step, "form")
  check("8 first form still dirty", state.primary.dirty, true)
  check("8 nothing chosen", state.relatedApplied, null)
}

// 9. Every registry entry has a form, details, loader, titles and discard wording.
{
  const source = readFileSync(
    join(import.meta.dirname, "record-types.tsx"),
    "utf8"
  )
  for (const id of recordTypeIds()) {
    const meta = RECORD_TYPE_META[id]
    check(`9 ${id} add title`, meta.addTitle.length > 0, true)
    check(`9 ${id} add-new label`, meta.addNewLabel.startsWith("+ Add new"), true)
    const copy = discardCopyForRecordType(id)
    check(`9 ${id} discard title`, copy.title, "Discard changes?")
    check(
      `9 ${id} discard names the form`,
      copy.description.includes(meta.discardFormTitle),
      true
    )
  }
  check("9 professional form wired", source.includes("ProfessionalForm"), true)
  check("9 professional details wired", source.includes("ProfessionalDetails"), true)
  check("9 professional loader wired", source.includes("getProfessionalById"), true)
  check("9 organisation form wired", source.includes("OrganisationForm"), true)
  check("9 organisation details wired", source.includes("OrganisationDetails"), true)
  check(
    "9 organisation loader wired",
    source.includes("getProfessionalOrganisationById"),
    true
  )
  check("9 appointment form wired", source.includes("AppointmentForm"), true)
  check("9 appointment details wired", source.includes("AppointmentDetails"), true)
  check("9 appointment loader wired", source.includes("getAppointmentDetails"), true)
  check("9 client form wired", source.includes("ClientRecordForm"), true)
  check("9 client details wired", source.includes("ClientRecordDetails"), true)
  check("9 client loader wired", source.includes("getClientRecordDetails"), true)
}

// 10. Second-level save, then a form-load refresh, still ends on details.
{
  let state = initialRecordPanelState("professional", "choose")
  state = run(
    state,
    { type: "add-new" },
    { type: "open-related", recordType: "organisation" },
    { type: "related-save", id: "org-10", title: "Harbour Clinic" }
  )
  check("10 save shows organisation details", state.secondary?.step, "details")
  check("10 form load does not run on details", shouldLoadRelatedForm(state), false)
  state = reduceRecordPanel(state, { type: "refresh-form-load" })
  check("10 refresh keeps details", state.secondary?.step, "details")
  check("10 refresh keeps the saved id", state.secondary?.recordId, "org-10")
  check("10 first form still open", state.primary.step, "form")
}

// 11. View opens on details; Edit moves to the form; Save returns to details.
{
  let state = initialRecordPanelState("appointment", "view", "appt-11")
  check("11 view opens on details", state.primary.step, "details")
  check("11 view holds the id", state.primary.recordId, "appt-11")
  state = reduceRecordPanel(state, { type: "edit" })
  check("11 edit moves to the form", state.primary.step, "form")
  check("11 edit keeps the id", state.primary.recordId, "appt-11")
  state = reduceRecordPanel(state, {
    type: "save",
    id: "appt-11",
    title: "Appointment",
    details: { promptPreSession: true },
  })
  check("11 save returns to details", state.primary.step, "details")
  check("11 save keeps pre-session flag", state.detailsFlags?.promptPreSession, true)
  state = reduceRecordPanel(state, { type: "close-details" })
  check("11 closing view details closes the panel", state.open, false)
}

// 12. Edit mode opens on the form; Save shows details; Cancel returns to details.
{
  let state = initialRecordPanelState("appointment", "edit", "appt-12")
  check("12 edit opens on the form", state.primary.step, "form")
  check("12 edit holds the id", state.primary.recordId, "appt-12")
  state = reduceRecordPanel(state, { type: "cancel-form" })
  check("12 clean cancel returns to details", state.primary.step, "details")
  check("12 cancel keeps the panel open", state.open, true)

  state = initialRecordPanelState("appointment", "edit", "appt-12")
  state = reduceRecordPanel(state, {
    type: "save",
    id: "appt-12",
    title: "Appointment",
  })
  check("12 edit save shows details", state.primary.step, "details")
  check("12 edit save keeps the id", state.primary.recordId, "appt-12")
}

// 13. Dirty edit form asks to discard; confirming returns to details when cancel asked.
{
  let state = initialRecordPanelState("appointment", "edit", "appt-13")
  state = reduceRecordPanel(state, { type: "set-dirty", dirty: true, level: 1 })
  state = reduceRecordPanel(state, { type: "cancel-form" })
  check("13 dirty cancel asks to discard", state.discardOpen, true)
  state = reduceRecordPanel(state, { type: "confirm-discard" })
  check("13 confirm discard returns to details", state.primary.step, "details")
  check("13 confirm discard keeps the panel open", state.open, true)
}

// 14. Appointment form → add client → save → close → client chosen on the appointment.
{
  let state = initialRecordPanelState("appointment", "add")
  state = run(
    state,
    { type: "open-related", recordType: "client" },
    { type: "related-save", id: "client-14", title: "Client 14" },
    { type: "close-related-details" }
  )
  check("14 second panel closed", state.secondary, null)
  check("14 appointment form still open", state.primary.step, "form")
  check("14 client chosen", state.relatedApplied, {
    id: "client-14",
    label: "Client 14",
  })
  state = reduceRecordPanel(state, {
    type: "open-related",
    recordType: "client",
  })
  check("14 can open client again after close", state.secondary?.recordType, "client")
}

// 15. Add appointment save shows details; closing does not require onChosen.
{
  let state = initialRecordPanelState("appointment", "add")
  state = reduceRecordPanel(state, {
    type: "save",
    id: "appt-15",
    title: "Appointment",
    details: { promptPreSession: true },
  })
  check("15 add save shows details", state.primary.step, "details")
  check("15 add save keeps the flag", state.detailsFlags?.promptPreSession, true)
  state = reduceRecordPanel(state, { type: "close-details" })
  check("15 close details closes add panel", state.open, false)
  check("15 close details does not wait for choose", state.pendingChosenId, null)
}

// 16. Delete with onDeleted given passes the record id and does not close itself.
{
  let received: string | null = null
  let closed = false
  applyRecordDeleted(
    "appt-16",
    (id) => {
      received = id
    },
    () => {
      closed = true
    }
  )
  check("16 onDeleted receives the record id", received, "appt-16")
  check("16 onDeleted skips the default close", closed, false)

  received = null
  closed = false
  applyRecordDeleted("appt-16", undefined, () => {
    closed = true
  })
  check("16 without onDeleted the panel closes", closed, true)
  check("16 without onDeleted nothing is notified", received, null)
}
