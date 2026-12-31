/**
 * The Add assessment panel (AS-7), pressed on a real page in memory: search, ticks, which
 * buttons are there, what the send panel is given, and starting.
 */

import { find, settle, show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"
import Module from "node:module"
import { act } from "react"

import { addAssessmentGroups, whatNext } from "@/lib/assessments/add-assessment-rows"
import { InternalError } from "@/lib/ui/user-message"

const definition = (assessmentCode: string, nickname: string, client = true) => ({
  assessmentCode,
  nickname,
  clientCompletable: client,
  practitionerCompletable: true,
  elementCount: 5,
  isActive: true,
})
const groups = addAssessmentGroups({
  clientId: "c1",
  sessionNoteId: null,
  definitions: [
    definition("PHQ9", "PHQ-9"),
    definition("GAD7", "GAD-7"),
    { ...definition("BACKGROUND_SR", "Background questionnaire"), practitionerCompletable: false },
    { ...definition("BTP", "Behavioural Targets"), elementCount: 0 },
    { ...definition("PSF", "PSF"), practitionerCompletable: false },
    definition("LRAMP", "LRAMP", false),
    definition("mse", "MSE", false),
  ],
  sendable: ["PHQ9", "GAD7", "BACKGROUND_SR"],
  lastDone: [
    { code: "GAD7", words: "Last done 13 Dec 2026 · 14" },
    // Had before, and can't be used now: PSF isn't offered, and Behavioural Targets says why.
    { code: "PSF", words: "Last done 21 Oct 2026" },
    { code: "BTP", words: "Last done 13 Dec 2026" },
  ],
  interviewStatus: null,
})
assert.deepEqual(
  groups.map((group) => [group.title, group.rows.map((row) => row.name)]),
  [
    ["Used before with this client", ["GAD-7"]],
    ["Practitioner assessments", ["Background interview", "LRAMP", "MSE"]],
    ["Client questionnaires", ["Background questionnaire", "Behavioural Targets", "PHQ-9"]],
  ],
  "each assessment is in one group, those used before first"
)

// With goals to rate, a BTP is like any other questionnaire: both buttons.
const withGoals = addAssessmentGroups({
  clientId: "c1",
  sessionNoteId: "n1",
  definitions: [{ ...definition("BTP", "BTP"), elementCount: 2 }],
  sendable: ["BTP"],
  lastDone: [],
  interviewStatus: null,
})
const btp = withGoals.flatMap((group) => group.rows).find((row) => row.code === "BTP")!
assert.deepEqual([whatNext([btp]).start?.code, whatNext([btp]).send], ["BTP", true])
assert.deepEqual(btp.start, { href: "/clients/c1/assessments/new/BTP?session_note_id=n1" })

let fails = false
let interviews = 0
const sendPanels: { open: boolean; defaultAssessments: { code: string; selected: boolean }[] }[] = []
let sendDone: (result: { sent: boolean; email: string }) => void = () => {}
const opened: string[] = []

const loader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown }
const load = loader._load
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  if (request.includes("load-add-assessment")) {
    return {
      loadAddAssessment: async (clientId: string) => {
        if (fails) throw new InternalError("offline")
        if (clientId !== "c1") return null
        return {
          clientName: "Alex Example",
          attachment: "Not attached to a session note",
          groups,
          send: {
            clientId,
            practiceId: "p1",
            practitionerProfileId: "pr1",
            clientEmail: "alex@example.test",
            templateVariables: {},
            defaultAssessments: ["PHQ9", "GAD7", "BACKGROUND_SR"].map((code) => ({ code, label: code, selected: true })),
          },
        }
      },
    }
  }
  if (request.includes("background/actions")) {
    return {
      startBackgroundInterviewAction: async () => {
        interviews += 1
        return interviews === 1 ? { error: "Couldn’t start the interview." } : { interviewId: "i1" }
      },
    }
  }
  if (request.includes("send-email-panel/send-email-panel")) {
    return {
      SendEmailPanel: (props: (typeof sendPanels)[number] & { onSendComplete: typeof sendDone }) => {
        sendPanels.push(props)
        sendDone = props.onSendComplete
        return null
      },
    }
  }
  if (request.includes("components/shared/leaving")) {
    const real = load.call(this, request, ...rest) as Record<string, unknown>
    return { ...real, usePageMove: () => ({ instead: async (href: string) => void opened.push(href) }) }
  }
  return load.call(this, request, ...rest)
}

const text = () => document.body.textContent ?? ""
const has = (name: string) => [...document.querySelectorAll("button")].some((button) => button.textContent?.trim() === name)
const box = (code: string) => document.querySelector<HTMLInputElement>(`input[id$="-${code}"]`)!

async function type(words: string) {
  const search = document.querySelector<HTMLInputElement>("#assessment_search")!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(search, words)
    search.dispatchEvent(new Event("input", { bubbles: true }))
  })
}

async function main() {
  const { AddAssessmentPanel } = await import("@/components/assessments/add-assessment-panel")
  let closed = 0
  const panel = (preselect: string | null, clientId = "c1") => (
    <AddAssessmentPanel clientId={clientId} preselect={preselect} note={null} onClose={() => (closed += 1)} />
  )

  let close = await show(panel(null))
  await settle()
  assert.ok(text().includes("Alex Example") && text().includes("Last done 13 Dec 2026 · 14"))
  assert.ok(text().includes("Tick what you need."))
  assert.ok(!has("Start now") && !has("Send to client"), "nothing ticked, nothing to press")
  assert.ok(box("BTP").disabled && text().includes("Needs a SMART goal"), "one that can't be used says why")

  await tap(box("PHQ9"))
  assert.ok(has("Start now") && has("Send to client"), "one the client can fill in: both")
  await type("mse")
  assert.ok(!text().includes("GAD-7") && text().includes("PHQ-9 chosen"), "a search keeps what is ticked")
  await type("nothing like this")
  assert.match(text(), /No assessments match/)
  await type("")
  assert.ok(box("PHQ9").checked)

  await tap(box("GAD7"))
  assert.ok(text().includes("2 chosen, sent together in one email"))
  assert.ok(!has("Start now") && has("Send to client"), "several: only send")
  await tap(find("button", "Send to client"))
  assert.equal(sendPanels.at(-1)!.open, true)
  assert.deepEqual(
    sendPanels.at(-1)!.defaultAssessments.filter((item) => item.selected).map((item) => item.code),
    ["PHQ9", "GAD7"],
    "the send panel opens with only what was ticked"
  )

  await tap(box("mse"))
  assert.ok(text().includes("MSE is completed by you, one at a time. Untick the others to start."))
  assert.ok(!has("Start now") && !has("Send to client"))
  await act(async () => sendDone({ sent: false, email: "alex@example.test" }))
  assert.equal(closed, 0, "one that didn't send leaves everything open")
  await act(async () => sendDone({ sent: true, email: "alex@example.test" }))
  assert.equal(closed, 1, "once it's sent the panel closes by itself")
  await close()

  close = await show(panel("lramp"))
  await settle()
  assert.ok(box("LRAMP").checked, "the button for one assessment opens with it ticked")
  assert.ok(!has("Send to client"))
  await tap(find("button", "Start LRAMP"))
  assert.deepEqual(opened, ["/clients/c1/assessments/new/LRAMP"])
  await close()

  close = await show(panel("BACKGROUND_INTERVIEW"))
  await settle()
  await tap(find("button", "Start background interview"))
  await settle()
  assert.ok(text().includes("Couldn’t start the interview."))
  assert.equal(opened.length, 1, "a start that failed goes nowhere")
  await tap(find("button", "Start background interview"))
  await settle()
  assert.equal(opened.at(-1), "/clients/c1/background/interview")
  await close()

  close = await show(panel("NO_SUCH_CODE"))
  await settle()
  assert.equal(document.querySelectorAll("input:checked").length, 0, "an unknown code ticks nothing")
  await close()

  close = await show(panel(null, "c2"))
  await settle()
  assert.ok(/Couldn’t find this client/.test(text()))
  await close()

  fails = true
  close = await show(panel(null))
  await settle()
  assert.match(text(), /Couldn’t load the assessments/)
  await close()
  console.log("add-assessment-panel.dom.selftest.tsx: ok")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
