/**
 * PN.4.2 taps: a button picks its action through `actions`, an action that
 * throws reaches the error boundary, and the report form's Review and
 * finalise and Save draft each run their own action, once.
 */

import { show, tap } from "@/lib/testing/real-dom"

if (typeof globalThis.requestAnimationFrame !== "function") {
  globalThis.requestAnimationFrame = (callback: FrameRequestCallback) =>
    setTimeout(() => callback(Date.now()), 0) as unknown as number
}
if (typeof globalThis.cancelAnimationFrame !== "function") {
  globalThis.cancelAnimationFrame = (id: number) => clearTimeout(id)
}

import assert from "node:assert/strict"
import Module from "node:module"
import { Component, useActionState, type ReactNode } from "react"

import { Button, ButtonRow } from "@/components/shared/buttons"
import { TextField } from "@/components/shared/fields"
import { SAVE_FORM_INTENT, SaveForm } from "@/components/shared/save-form"
import { InternalError } from "@/lib/ui/user-message"

type Mode = "fail" | "ok"
let mode: Mode = "fail"
const calls: { name: string; data: FormData }[] = []

function record(name: string, data: FormData) {
  calls.push({ name, data })
  return mode === "fail" ? { error: "Couldn’t save. Try again." } : {}
}

const emptyPreview = {
  phq9Results: [],
  gad7Results: [],
  asqResults: [],
  mseResults: [],
  assistResults: [],
  btpResults: [],
}

const loader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown }
const load = loader._load
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  if (request.endsWith("/reports/report-form-actions")) {
    return {
      previewReport: async (_c: string, _d: unknown, _p: unknown, _s: unknown, data: FormData) =>
        record("preview", data),
      saveReportDraftAction: async (_c: string, _d: unknown, _p: unknown, _s: unknown, data: FormData) =>
        record("save", data),
      finaliseReportAction: async () => ({}),
      finaliseReportAndDownloadAction: async () => ({}),
      finaliseReportAndSendAction: async () => ({}),
    }
  }
  if (request.endsWith("/reports/actions")) {
    return {
      fetchReportResultsForRange: async () => ({ preview: emptyPreview }),
      fetchReportResultsForAppointments: async () => ({ preview: emptyPreview }),
    }
  }
  if (request.endsWith("/reports/sage-sr-diagnostic-report-actions")) {
    return {
      fetchSageDiagnosticReportPreview: async () => ({ content: null, error: null }),
      saveSageDiagnosticReportDraftAction: async () => ({}),
    }
  }
  return load.call(this, request, ...rest)
}

async function wait(ms = 40) {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

async function typeInto(field: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const { act } = await import("react")
  await act(async () => {
    const proto =
      field instanceof HTMLTextAreaElement
        ? Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")
        : Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")
    proto?.set?.call(field, value)
    field.dispatchEvent(new Event("input", { bubbles: true }))
    field.dispatchEvent(new Event("change", { bubbles: true }))
  })
}

/** A date field's saved value, read from the value it sends with the form. */
function dateOf(id: string) {
  return {
    get value() {
      const box = document.getElementById(id)!
      return box.parentElement!.querySelector<HTMLInputElement>("[data-date-value]")!.value
    },
  }
}

/** Pick a date through the real picker (DT-8): open it, move on `months`, tap the day. */
async function pickDate(id: string, date: string, months = 0) {
  await tap(document.getElementById(id)!)
  await wait(20)
  for (let step = 0; step < months; step += 1) {
    await tap(document.querySelector<HTMLElement>('[data-date-picker] [aria-label="Next month"]')!)
  }
  await tap(document.querySelector<HTMLElement>(`[data-date-picker] [data-date="${date}"]`)!)
  await wait(20)
}

function buttonNamed(words: string): HTMLButtonElement {
  const button = [...document.querySelectorAll("button")].find(
    (item) => item.textContent?.trim() === words,
  )
  assert.ok(button, words)
  return button as HTMLButtonElement
}

class Catch extends Component<{ children: ReactNode }, { message: string | null }> {
  state = { message: null as string | null }
  static getDerivedStateFromError(error: unknown) {
    return { message: error instanceof Error ? error.message : String(error) }
  }
  render() {
    return this.state.message ? <p>Caught: {this.state.message}</p> : this.props.children
  }
}

function TwoActions() {
  const [, save] = useActionState(async (_prev: unknown, data: FormData) => record("save", data), {})
  const [, preview] = useActionState(async (_prev: unknown, data: FormData) => record("preview", data), {})
  return (
    <SaveForm action={save} actions={{ preview }}>
      <TextField id="words" label="Words" name="words" defaultValue="First" />
      <ButtonRow
        main={
          <Button kind="main" type="submit" name={SAVE_FORM_INTENT} value="preview">
            Review
          </Button>
        }
        secondary={
          <Button kind="secondary" type="submit">
            Save draft
          </Button>
        }
      />
    </SaveForm>
  )
}

async function throwsReachBoundary(name: string, form: ReactNode) {
  const quiet = console.error
  console.error = () => {}
  try {
    const close = await show(<Catch>{form}</Catch>)
    await tap(buttonNamed("Save"))
    await wait(60)
    assert.ok(document.body.textContent?.includes("Caught: boom"), `${name}: the error boundary shows the error`)
    await close()
  } finally {
    console.error = quiet
  }
}

async function main() {
  mode = "fail"
  calls.length = 0
  let close = await show(<TwoActions />)
  await typeInto(document.getElementById("words") as HTMLInputElement, "Changed")
  await tap(buttonNamed("Review"))
  await wait(60)
  assert.deepEqual(calls.map((call) => call.name), ["preview"], "Review runs only its own action")
  assert.equal(calls[0]!.data.get(SAVE_FORM_INTENT), "preview")
  assert.equal(calls[0]!.data.get("words"), "Changed")
  assert.equal((document.getElementById("words") as HTMLInputElement).value, "Changed")
  await tap(buttonNamed("Save draft"))
  await wait(60)
  assert.deepEqual(calls.map((call) => call.name), ["preview", "save"], "Save draft runs the form's action")
  assert.equal(calls[1]!.data.get(SAVE_FORM_INTENT), null)
  assert.equal(calls[1]!.data.get("words"), "Changed")
  await close()

  await throwsReachBoundary(
    "async action",
    <SaveForm
      action={async () => {
        await wait(5)
        throw new InternalError("boom")
      }}
    >
      <TextField id="a" label="A" name="a" defaultValue="x" />
      <ButtonRow main={<Button kind="main" type="submit">Save</Button>} />
    </SaveForm>,
  )
  await throwsReachBoundary(
    "action that throws at once",
    <SaveForm
      action={() => {
        throw new InternalError("boom")
      }}
    >
      <TextField id="b" label="B" name="b" defaultValue="x" />
      <ButtonRow main={<Button kind="main" type="submit">Save</Button>} />
    </SaveForm>,
  )
  await throwsReachBoundary(
    "onSubmit that throws",
    <SaveForm
      onSubmit={() => {
        throw new InternalError("boom")
      }}
      action={async () => {}}
    >
      <TextField id="c" label="C" name="c" defaultValue="x" />
      <ButtonRow main={<Button kind="main" type="submit">Save</Button>} />
    </SaveForm>,
  )
  let ranAfterThrow = 0
  close = await show(
    <Catch>
      <SaveForm
        action={async () => {
          ranAfterThrow += 1
          if (ranAfterThrow === 1) return
        }}
      >
        <TextField id="d" label="D" name="d" defaultValue="x" />
        <ButtonRow main={<Button kind="main" type="submit">Save</Button>} />
      </SaveForm>
    </Catch>,
  )
  await tap(buttonNamed("Save"))
  await wait(30)
  await tap(buttonNamed("Save"))
  await wait(30)
  assert.equal(ranAfterThrow, 2, "a finished save lets the next press through")
  await close()

  const { ReportForm } = await import("@/app/clients/[client_id]/reports/new/report-form")
  mode = "fail"
  calls.length = 0
  close = await show(
    <ReportForm
      clientId="c1"
      fundingApprovals={[]}
      reportTypes={[{ reportTypeId: "rt1", name: "Progress Report", templateKey: "progress_report" }]}
      initialReportTypeId="rt1"
      initialReportDate="2026-04-01"
      initialDateRangeStart="2026-01-01"
      initialDateRangeEnd="2026-03-31"
      initialClinicalSummary="Steady"
      initialRecommendations="Continue"
      initialSnapshot={{
        client: { firstName: "Alex", lastName: "Sample", dateOfBirth: null },
        practitioner: { title: null, fullName: "Pat Example", displayName: "Pat Example", signatureDataUrl: null },
        practice: { practiceName: "Harbour", practiceAddress: null },
        recipient: null,
        fundingApproval: null,
        therapeuticTarget: null,
        behaviouralTargets: [],
        assistEnabled: false,
        suicideAttempts: [],
        crisisPlanDate: null,
      }}
      existingDraftReportId="r1"
      previousVersionId={null}
      navPage="/clients/[client_id]/reports/new"
      navData={{ clientId: "c1", clientName: "Alex Sample" }}
      cancelHref="/clients/c1/reports"
    />,
  )
  await wait(120)
  const reportDate = dateOf("report_date")
  const rangeStart = dateOf("report_range-start")
  await pickDate("report_date", "2026-04-15")
  await pickDate("report_range-start", "2026-02-01", 1)
  const noRecipient = [...document.querySelectorAll("label, button, [role=radio]")].find(
    (node) => node.textContent?.trim() === "No recipient",
  ) as HTMLElement | undefined
  assert.ok(noRecipient, "No recipient")
  await tap(noRecipient)
  await wait(80)
  const kept = () => {
    assert.equal(reportDate.value, "2026-04-15", "the report date stays")
    assert.equal(rangeStart.value, "2026-02-01", "the start date stays")
    assert.equal((document.getElementById("report_type") as HTMLSelectElement).value, "rt1")
  }
  const sentAll = (data: FormData) => {
    assert.equal(data.get("report_date"), "2026-04-15")
    assert.equal(data.get("date_range_start"), "2026-02-01")
    assert.equal(data.get("date_range_end"), "2026-03-31")
    assert.equal(data.get("recipient_type"), "none")
    assert.equal(data.get("report_type_id"), "rt1")
    assert.equal(data.get("clinical_summary_text"), "Steady")
    assert.equal(data.get("recommendations_text"), "Continue")
  }

  const review = buttonNamed("Review and finalise")
  assert.equal(review.name, SAVE_FORM_INTENT)
  await tap(review)
  await wait(80)
  assert.deepEqual(calls.map((call) => call.name), ["preview"], "Review and finalise runs the preview, once")
  assert.equal(calls[0]!.data.get(SAVE_FORM_INTENT), "preview")
  sentAll(calls[0]!.data)
  kept()
  assert.ok(document.body.textContent?.includes("Couldn’t save. Try again."), "the failed preview says why")

  await tap(buttonNamed("Save draft"))
  await wait(80)
  assert.deepEqual(calls.map((call) => call.name), ["preview", "save"], "Save draft runs the save, once")
  assert.equal(calls[1]!.data.get(SAVE_FORM_INTENT), null)
  sentAll(calls[1]!.data)
  kept()

  mode = "ok"
  await tap(buttonNamed("Save draft"))
  await wait(80)
  assert.deepEqual(calls.map((call) => call.name), ["preview", "save", "save"])
  sentAll(calls[2]!.data)
  await tap(review)
  await wait(80)
  assert.deepEqual(calls.map((call) => call.name), ["preview", "save", "save", "preview"])
  sentAll(calls[3]!.data)
  await close()

  console.log("save-form.pn42.dom.selftest.tsx: ok")
}

void main().catch((error) => {
  console.error(error)
  process.exit(1)
})
