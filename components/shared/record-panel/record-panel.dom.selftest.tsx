/**
 * New and Edit forms in the side panel (PN-1, PN-2), pressed on a real page in memory:
 * an edit saves and closes, a new record shows its details, a claim is added from
 * inside a funding approval, unsaved words are asked about, and a missing record says so.
 */

import { show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"
import Module from "node:module"

const APPROVAL_TYPE = {
  fundingApprovalTypeId: "t1",
  name: "Ten sessions",
  claimTypeId: "medicare",
  claimTypeName: "Medicare",
  durationMonths: null,
  appointmentsApproved: 10,
  reports: [{ appointmentNumber: 6, reportType: "Progress letter", reportTypeId: "r1" }],
}
const sent: Record<string, unknown>[] = []
let claims: Record<string, unknown>[] = []
let nextClaimType = "Medicare"
let refuse = false
let deleted: unknown[] = []

const loader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown }
const load = loader._load
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  if (request.includes("pickers/actions")) {
    return {
      listPickerRows: async () => ({ practiceId: "practice", rows: [{ id: "c1", label: "Alex Example", detail: null }] }),
      findPickerRow: async (_type: string, id: string) => ({ id, label: "Alex Example", detail: null }),
    }
  }
  if (request.includes("record-panels/load")) {
    return {
      panelPracticeId: async () => "practice",
      loadReportType: async (id: string) =>
        id === "gone" ? null : { reportTypeId: id, name: "Progress letter", templateKey: null },
      loadApprovalTypeForm: async () => ({
        claimTypes: [{ claimTypeId: "medicare", claimTypeName: "Medicare" }],
        reportTypes: [{ reportTypeId: "r1", name: "Progress letter" }],
        approvalType: APPROVAL_TYPE,
      }),
      loadApprovalType: async () => APPROVAL_TYPE,
      loadClaimForm: async (_id: string | null, start: { client_id?: string }) => ({
        clientId: start.client_id ?? null,
        claimTypes: [{ claimTypeId: "medicare", claimTypeName: "Medicare", code: "MEDICARE" }],
        claim: null,
      }),
      loadFundingClient: async () => ({ claims, relationships: [] }),
      loadFundingApprovalForm: async (_id: string | null, start: { client_id?: string }) => ({
        approvalTypes: [APPROVAL_TYPE, { ...APPROVAL_TYPE, fundingApprovalTypeId: "t2", name: "Private (self-funded)", claimTypeId: "private", appointmentsApproved: 3 }],
        privateClaimTypeId: "private",
        approval: null,
        clientId: start.client_id ?? null,
        claimId: null,
        claims,
        relationships: [],
      }),
    }
  }
  if (request.includes("actions/report-types")) {
    return {
      upsertReportType: async (_practice: string, id: string | undefined, _state: unknown, data: FormData) => {
        if (refuse) return { error: "Couldn’t save. Try again." }
        sent.push({ id, name: data.get("name") })
        return { success: true, reportTypeId: id ?? "new-type" }
      },
      deleteReportType: async (...given: unknown[]) => {
        deleted = given.slice(0, 2)
        return { success: true }
      },
    }
  }
  if (request.includes("why-blocked-action")) {
    return { whyBlockedForUi: async () => ({ blockedReason: null, nameOnScreen: "Progress letter" }) }
  }
  if (request.includes("actions/funding")) {
    return {
      upsertClaim: async (_id: string | undefined, _state: unknown, data: FormData) => {
        sent.push({ claimFor: data.get("client_id") })
        const type = nextClaimType
        claims = [{ claimId: "new-claim", claimTypeId: type.toLowerCase(), claimTypeName: type, claimTypeCode: null, startDate: null }]
        return { success: true, claimId: "new-claim" }
      },
      upsertFundingApproval: async (_id: string | undefined, _state: unknown, data: FormData) => {
        sent.push({ claim: data.get("claim_id"), sessions: data.get("appointments_approved") })
        return { success: true, fundingApprovalId: "new-approval" }
      },
      upsertFundingApprovalType: async (...given: unknown[]) => {
        const data = given.at(-1) as FormData
        sent.push({ reports: [...data.entries()].map(([name, value]) => `${name}=${String(value)}`).join("&") })
        return { success: true, fundingApprovalTypeId: "t1" }
      },
    }
  }
  return load.call(this, request, ...rest)
}
globalThis.FormData = window.FormData

const dialogs = () => [...document.querySelectorAll<HTMLElement>('[role="dialog"]')]
const top = () => dialogs().at(-1)!
const says = (words: string) => (document.body.textContent ?? "").includes(words)
const button = (name: string, inside: ParentNode = top()) =>
  [...inside.querySelectorAll<HTMLElement>("button")].find((el) => (el.getAttribute("aria-label") ?? el.textContent?.trim()) === name)!
const box = (id: string) => document.querySelector<HTMLInputElement>(`[id="${id}"]`)!

async function wait(ms = 60) {
  const { act } = await import("react")
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms))
  })
}
async function press(el: HTMLElement | undefined) {
  assert.ok(el, "nothing to press")
  await tap(el)
  await wait()
}
/** A browser lets a required choice without a name through once one is chosen. The page in memory doesn't. */
async function save() {
  for (const form of document.querySelectorAll("form")) form.noValidate = true
  await press(button("Save"))
}
async function type(field: HTMLInputElement | HTMLSelectElement | null, value: string) {
  assert.ok(field, "no box to type in")
  const { act } = await import("react")
  const kind = field instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement
  await act(async () => {
    field.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }))
    Object.getOwnPropertyDescriptor(kind.prototype, "value")!.set!.call(field, value)
    field.dispatchEvent(new Event(kind === HTMLSelectElement ? "change" : "input", { bubbles: true }))
  })
}

async function main() {
  const { RecordPanel } = await import("@/components/shared/record-panel/record-panel")
  let closed = 0
  const onClose = () => void (closed += 1)

  // --- an edit: nothing changed closes at once, a change is asked about ---
  let close = await show(<RecordPanel mode="edit" recordType="report_type" id="r1" onClose={onClose} />)
  await wait()
  assert.ok(says("Edit Report Type"))
  assert.equal(box("name").value, "Progress letter")
  assert.ok(button("Save").closest("[data-panel-footer]"), "Save and Cancel stay in view")
  await type(box("name"), "Progress letters")
  await press(button("Cancel"))
  assert.ok(says("Discard changes?"), "an unsaved change is asked about")
  assert.equal(closed, 0)
  await press(button("Cancel", document.querySelector('[data-slot="dialog-content"]')!) ?? button("Keep editing", document.body))
  assert.equal(box("name").value, "Progress letters", "and kept")

  // --- a refused save keeps the words, and a good one closes the panel ---
  refuse = true
  await save()
  assert.ok(says("Couldn’t save. Try again."))
  assert.equal(box("name").value, "Progress letters")
  assert.equal(closed, 0)
  refuse = false
  await save()
  assert.deepEqual(sent.pop(), { id: "r1", name: "Progress letters" })
  assert.equal(closed, 1, "a saved edit closes, and the page underneath shows it")
  await close()

  closed = 0
  close = await show(<RecordPanel mode="edit" recordType="report_type" id="r1" onClose={onClose} />)
  await wait()
  await press(button("Cancel"))
  assert.equal(closed, 1, "with nothing changed, Cancel closes at once")
  await close()

  // --- Delete is at the end of an edit, and never on a new record ---
  closed = 0
  close = await show(<RecordPanel mode="edit" recordType="report_type" id="r1" onClose={onClose} />)
  await wait()
  await press([...top().querySelectorAll<HTMLElement>("button")].find((el) => el.textContent?.includes("Delete")))
  await press(
    [...document.querySelector('[data-slot="dialog-content"]')!.querySelectorAll<HTMLElement>("button")].find((el) =>
      el.textContent?.includes("Delete")
    )
  )
  assert.deepEqual(deleted, ["r1", "practice"])
  assert.equal(closed, 1, "a delete closes the panel")
  await close()

  // --- a new record: Save shows its details, and Edit goes on from there ---
  closed = 0
  close = await show(<RecordPanel mode="add" recordType="report_type" onClose={onClose} />)
  await wait()
  assert.ok(says("Add Report Type"))
  assert.ok(![...top().querySelectorAll("button")].some((el) => el.textContent?.includes("Delete")))
  await type(box("name"), "Letter to GP")
  await save()
  assert.deepEqual(sent.pop(), { id: undefined, name: "Letter to GP" })
  assert.equal(closed, 0)
  assert.ok(button("Edit"), "the saved details have Edit")
  assert.ok(!box("name"), "the form is gone")
  await press(button("Edit"))
  assert.ok(says("Edit Report Type"))
  await save()
  assert.equal(sent.pop()?.id, "new-type")
  assert.equal(closed, 0, "an edit opened from the details goes back to them")
  assert.ok(button("Edit"))
  await close()

  // --- a record that isn't there ---
  for (const mode of ["edit", "view"] as const) {
    close = await show(<RecordPanel mode={mode} recordType="report_type" id="gone" onClose={onClose} />)
    await wait()
    assert.ok(says("This report type wasn’t found."), mode)
    assert.ok(!says("Loading"), `${mode} says one thing only`)
    await close()
  }

  // --- a claim added while a funding approval is being filled in ---
  closed = 0
  close = await show(
    <RecordPanel
      mode="add"
      recordType="funding_approval"
      prefill={{ client_id: "c1", kind: "approval" }}
      onClose={onClose}
    />
  )
  await wait()
  await type(box("appointments_approved"), "7")
  await press(button("+ Add claim"))
  assert.equal(dialogs().length, 2, "the claim opens on top")
  assert.ok(top().textContent?.includes("Add Claim"))
  assert.equal(top().querySelector<HTMLInputElement>('input[name="client_id"]')?.value, "c1", "for the same client")
  await save()
  assert.deepEqual(sent.pop(), { claimFor: "c1" }, "saving the claim doesn't save the approval")
  assert.equal(dialogs().length, 1)
  assert.equal(box("claim_id").value, "new-claim", "the new claim is chosen")
  assert.equal(box("appointments_approved").value, "7", "what was typed is kept")
  assert.equal(closed, 0)
  await press(button("+ Add claim"))
  await press(button("Cancel"))
  assert.equal(dialogs().length, 1, "leaving the claim comes back to the approval")
  assert.equal(box("appointments_approved").value, "7")
  await close()

  // --- a claim of another kind takes its own approval type with it ---
  nextClaimType = "Private"
  claims = []
  close = await show(
    <RecordPanel mode="add" recordType="funding_approval" prefill={{ client_id: "c1", kind: "approval" }} onClose={onClose} />
  )
  await wait()
  await type(box("funding_approval_type_id"), "t1")
  assert.equal(box("appointments_approved").value, "10")
  await press(button("+ Add claim"))
  await save()
  sent.pop()
  assert.equal(box("claim_id").value, "new-claim")
  assert.equal(box("funding_approval_type_id").value, "t2", "the private one is chosen")
  assert.equal(box("appointments_approved").value, "3", "with its own number of sessions")
  await close()

  // --- a list still loading at the first tap is not a change ---
  {
    const { SaveForm } = await import("@/components/shared/save-form")
    const { RecordFormChangesContext } = await import("@/components/shared/record-panel/record-form-changes")
    const checks: (() => boolean)[] = []
    const tell = (check: () => boolean) => {
      checks.push(check)
      return () => {}
    }
    close = await show(
      <RecordFormChangesContext.Provider value={tell}>
        <SaveForm>
          <input id="slow" name="slow" defaultValue="kept" disabled />
          <input id="quick" name="quick" defaultValue="" />
        </SaveForm>
      </RecordFormChangesContext.Provider>
    )
    const tapOn = (id: string) => box(id).dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }))
    tapOn("quick")
    box("slow").disabled = false
    assert.equal(checks[0]!(), false, "loaded, not changed")
    tapOn("quick")
    assert.equal(checks[0]!(), false)
    box("slow").value = "other"
    assert.equal(checks[0]!(), true, "a change after that counts")
    await close()
  }

  // --- added from inside another form: no details step ---
  let added = ""
  close = await show(<RecordPanel mode="add" recordType="report_type" onAdded={(id) => (added = id)} onClose={onClose} />)
  await wait()
  await type(box("name"), "Another")
  await save()
  assert.equal(added, "new-type")
  await close()

  // --- editing a funding approval type keeps the report each requirement is linked to ---
  close = await show(<RecordPanel mode="edit" recordType="approval_type" id="t1" onClose={onClose} />)
  await wait()
  await save()
  assert.match(String(sent.pop()?.reports), /r1/, "the report type's link is sent back")
  await close()

  console.log("record-panel.dom.selftest.tsx: ok")
}

void main()
