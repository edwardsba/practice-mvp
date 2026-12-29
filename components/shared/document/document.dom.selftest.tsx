/**
 * The real document preview, corner and versions list (DP-11, GU-10): what each
 * status lets a person do. Nothing is sent or saved.
 */

import { count, find, settle, show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"
import Module from "node:module"
import { useState } from "react"

import { InternalError } from "@/lib/ui/user-message"

import type { DocumentPage, DocumentStatus } from "@/lib/documents/kinds"

// The server half has its own test, lib/documents/documents.db.selftest.ts.
const previews: string[] = []
const finalised: string[] = []
let previewResult: () => Promise<unknown> = async () => ({ pdfBase64: "bm90LWEtcGRm", seen: "seen" })
type Load = (request: string, ...rest: unknown[]) => unknown
const loader = Module as unknown as { _load: Load }
const load = loader._load
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  if (request === "@/lib/documents/actions") {
    return {
      previewDocument: (kind: string, id: string) => {
        previews.push(`${kind}:${id}`)
        return previewResult()
      },
      finaliseDocument: async (_kind: string, _id: string, seen: string) => {
        finalised.push(seen)
        return { error: "This has changed since the preview opened.", tried: finalised.length }
      },
      editAsNewVersion: async () => undefined,
    }
  }
  if (request === "@/components/documents/pdf-viewer") {
    return { PdfViewer: ({ onFail }: { onFail: () => void }) => (
        <button data-pdf type="button" onClick={onFail}>
          Pages
        </button>
      ) }
  }
  return load.call(this, request, ...rest)
}

const NEVER_IN_CORNER = ["Send", "Download", "Finalise"]

function page(status: DocumentStatus, more: Partial<DocumentPage> = {}): DocumentPage {
  return {
    kind: "crisis_plan",
    id: "plan",
    clientId: "client",
    status,
    versionNumber: 2,
    summary: "Version 2",
    savedAt: "2026-12-29T00:00:00.000Z",
    changes: [],
    current: null,
    draftId: null,
    replacedOn: null,
    sent: "Not sent",
    otherVersions: [],
    ...more,
  }
}

const words = () =>
  [...document.querySelectorAll("button, a[href]")].map((el) => el.getAttribute("aria-label") ?? el.textContent?.trim())
const pageText = () => document.body.textContent ?? ""

async function main() {
  const { DocumentCorner, DocumentNotices, PreviousVersions } = await import("@/components/shared/document")
  const { DraftWordsRow } = await import("@/components/shared/document/draft-words")
  const { SectionCard } = await import("@/components/shared/section-card")
  const send = {
    kind: "crisis_plan" as const,
    crisisPlanId: "plan",
    to: "sample@example.com",
    templateVariables: { client_first_name: "Sample", practice_name: "Sample", practitioner_name: "Sample" },
  }
  const card = (document: DocumentPage, options: { send?: typeof send; sendBlocked?: string } = { send }) => (
    <SectionCard title="Plan" corner={<DocumentCorner page={document} {...options} />}>
      Body
    </SectionCard>
  )

  // --- a draft: previewed and finalised, never sent or downloaded ---
  let close = await show(card(page("draft")))
  assert.deepEqual(words(), ["Edit", "Preview PDF"])
  assert.equal(find("link", "Edit").getAttribute("href"), "/clients/client/crisis-plan/plan/edit")
  assert.deepEqual(previews, [], "nothing loads until the preview is opened")
  await tap(find("button", "Preview PDF"))
  assert.deepEqual(previews, ["crisis_plan:plan"])
  assert.ok(document.querySelector("[data-pdf]"))
  assert.match(pageText(), /Crisis plan preview/)
  assert.equal(find("button", "Finalise").getAttribute("type"), "submit")
  for (const word of ["Send", "Download"]) assert.equal(words().includes(word), false, `a draft has no ${word}`)
  await tap(find("button", "Pages")) // The phone couldn't draw the pages.
  assert.equal(words().includes("Finalise"), false, "a draft nobody could see can't be finalised")
  await tap(find("button", "Cancel"))
  assert.equal(document.querySelector("[data-pdf]"), null)
  await close()

  // --- finalised: sent and downloaded, from the preview only ---
  close = await show(card(page("finalised")))
  for (const word of NEVER_IN_CORNER) assert.equal(words().includes(word), false, `${word} is only in the preview`)
  await tap(find("button", "Preview PDF"))
  assert.match(pageText(), /Crisis plan, version 2/)
  assert.equal(words().includes("Finalise"), false)
  assert.equal(find("link", "Download").getAttribute("href"), "/api/documents/crisis_plan/plan/pdf")
  await tap(find("button", "Send"))
  assert.equal(words().filter((word) => word === "Send").length, 2, "Send opens the send panel")
  await close()

  // --- no email on file: the reason shows where Send would be ---
  close = await show(card(page("finalised"), { sendBlocked: "No email on file" }))
  await tap(find("button", "Preview PDF"))
  assert.equal(words().includes("Send"), false)
  assert.match(pageText(), /No email on file/)
  assert.ok(find("link", "Download"))
  await close()

  // --- something it shows has changed: still used, and says what ---
  const changes = ["Sam Example: the phone number has changed."]
  close = await show(
    <>
      <DocumentNotices page={page("update_needed", { changes })} />
      {card(page("update_needed", { changes }))}
    </>
  )
  assert.match(pageText(), /the phone number has changed/)
  await tap(find("button", "Preview PDF"))
  assert.equal(pageText().split("the phone number has changed").length, 3, "the preview says it too")
  assert.ok(find("button", "Send"), "it can still be sent")
  await close()

  // --- replaced: read, not edited ---
  const current = { id: "newer", versionNumber: 3 } as DocumentPage["current"]
  close = await show(
    <>
      <DocumentNotices page={page("replaced", { current, replacedOn: "29 Dec 2026" })} />
      {card(page("replaced", { current, replacedOn: "29 Dec 2026" }))}
    </>
  )
  assert.deepEqual(words(), ["Open version 3", "Preview PDF"])
  await close()

  // --- a note is written where it's read, so Edit starts a draft instead of opening a page ---
  close = await show(card(page("finalised", { kind: "session_note", sent: null }), {}))
  assert.equal(find("button", "Edit").getAttribute("type"), "submit")
  await close()
  close = await show(card(page("draft", { kind: "session_note", sent: null }), {}))
  assert.deepEqual(words(), ["Preview PDF"])
  await close()

  // --- a draft written on its own page: Preview PDF saves first, and stays closed if that fails ---
  const saves: string[] = []
  let saveWorks = false
  const row = (
    <DraftWordsRow
      page={page("draft", { kind: "session_note", sent: null })}
      save={async () => {
        saves.push("saved")
        return saveWorks
      }}
      saving={false}
      error={null}
      savedLine={null}
      cancelHref="/session-notes"
    />
  )
  close = await show(row)
  await tap(find("button", "Preview PDF"))
  assert.deepEqual([saves.length, document.querySelector("[data-pdf]")], [1, null])
  saveWorks = true
  await tap(find("button", "Preview PDF"))
  assert.equal(saves.length, 2)
  assert.ok(document.querySelector("[data-pdf]"))
  await close()

  // --- a save with no answer may have been kept, so the next one names those words too ---
  const { useDraftWords } = await import("@/components/shared/document/draft-words")
  const known: string[][] = []
  let answer: () => Promise<{ error?: string }> = async () => {
    throw new InternalError("offline")
  }
  function Words() {
    const [words, setWords] = useState("first")
    const { save, error } = useDraftWords(words, (now, held) => {
      known.push(held)
      return answer()
    })
    return (
      <>
        <button onClick={() => setWords(`${words}+`)}>Type</button>
        <button onClick={() => void save()}>Keep</button>
        <p>{error}</p>
      </>
    )
  }
  close = await show(<Words />)
  await tap(find("button", "Type"))
  await tap(find("button", "Keep"))
  await tap(find("button", "Type"))
  answer = async () => ({})
  await tap(find("button", "Keep"))
  await tap(find("button", "Keep"))
  assert.deepEqual(known, [["first"], ["first", "first+"], ["first++"]])
  await close()

  // --- a preview that can't be drawn can't be finalised ---
  previewResult = async () => ({ error: "Couldn't open the preview." })
  close = await show(card(page("draft")))
  await tap(find("button", "Preview PDF"))
  assert.match(find("dialog").textContent ?? "", /Couldn't open the preview/, "the reason shows in the preview, not behind it")
  assert.equal(words().includes("Finalise"), false)
  await close()
  previewResult = async () => ({ pdfBase64: "bm90LWEtcGRm", seen: "seen" })

  // --- after finalising, the preview opens by itself, once ---
  window.history.replaceState(null, "", "/sample?tab=1&next=preview")
  close = await show(card(page("finalised")))
  await settle()
  assert.ok(document.querySelector("[data-pdf]"), "the finalised PDF opens by itself")
  assert.equal(window.location.search, "?tab=1", "a reload doesn't open it again")
  await close()
  window.history.replaceState(null, "", "/sample?next=other")
  close = await show(card(page("finalised")))
  await settle()
  assert.equal(document.querySelector("[data-pdf]"), null)
  assert.equal(window.location.search, "?next=other", "anything else is left alone")
  await close()
  window.history.replaceState(null, "", "/")

  // --- older versions are folded closed, and nothing shows when there are none ---
  const older = { id: "old", versionNumber: 1, date: "1 Dec 2026", sent: "Sent to client, 2 Dec 2026", replacedOn: "29 Dec 2026" }
  close = await show(
    <PreviousVersions page="/clients/[client_id]/crisis-plan/[plan_id]" kind="crisis_plan" clientId="client" versions={[older]} />
  )
  const fold = find("button", "Previous versions (1)")
  assert.equal(fold.getAttribute("aria-expanded"), "false")
  await tap(fold)
  assert.match(pageText(), /Version 1/)
  assert.match(pageText(), /Sent to client, 2 Dec 2026/)
  assert.match(document.body.innerHTML, /\/clients\/client\/crisis-plan\/old/)
  await close()
  close = await show(
    <PreviousVersions page="/clients/[client_id]" kind="agreement" clientId="client" versions={[older]} />
  )
  assert.ok(find("button", "Previous agreements (1)"), "an agreement has the same list")
  await close()
  close = await show(<PreviousVersions page="/clients/[client_id]/crisis-plan/[plan_id]" kind="crisis_plan" clientId="client" versions={[]} />)
  assert.equal(count("button"), 0)
  await close()

  console.log("document.dom.selftest.tsx: ok")
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error)
    process.exit(1)
  }
)
