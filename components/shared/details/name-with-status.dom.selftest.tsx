/**
 * Taps the real name-and-status parts (LS-6, DP-6, PG-1, GU-10).
 */

import { show } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"

import { NameWithStatus, RecordCard } from "@/components/shared/details"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { DOCUMENT_STATUS_CONFIG } from "@/lib/documents/kinds"
import { CLIENT_STATUS_CONFIG } from "@/lib/status"
import { emptyList } from "@/lib/ui/message-words"

function chipAndNameShareParent(root: ParentNode, name: string, chip: string) {
  const wrap = [...root.querySelectorAll("[data-name-with-status]")].find((node) =>
    (node.textContent ?? "").includes(name) && (node.textContent ?? "").includes(chip)
  )
  assert.ok(wrap, `no name-and-status for ${name}`)
  const nameNode = wrap!.querySelector("[data-name-with-status-name]")
  const chipNode = wrap!.querySelector("[data-name-with-status-chip]")
  assert.ok(nameNode, "the name is missing")
  assert.ok(chipNode, "the chip is missing")
  assert.equal(nameNode!.parentElement, wrap)
  assert.equal(chipNode!.parentElement, wrap)
}

async function main() {
  let close = await show(
    <RecordCard role="Partner" name="Sample" facts={["Face to face"]} status={<span>Active</span>} />
  )
  chipAndNameShareParent(document, "Sample", "Active")
  const role = [...document.querySelectorAll("span")].find((node) => node.textContent === "Partner")
  const name = [...document.querySelectorAll("[data-name-with-status-name]")].find((node) =>
    (node.textContent ?? "").includes("Sample")
  )
  assert.ok(role && name)
  assert.ok(
    Boolean(role!.compareDocumentPosition(name!) & Node.DOCUMENT_POSITION_FOLLOWING),
    "the role stays above the name"
  )
  await close()

  close = await show(<RecordCard name="Sample" facts={["Face to face"]} status={<span>Active</span>} />)
  chipAndNameShareParent(document, "Sample", "Active")
  await close()

  close = await show(<RecordCard name="Sample" facts={["Face to face"]} />)
  assert.equal(document.querySelector("[data-name-with-status-chip]"), null)
  assert.doesNotMatch(document.body.textContent ?? "", /Active/)
  await close()

  close = await show(
    <RecordCard
      name="Sample"
      facts={["Face to face"]}
      status={<span>Active</span>}
      secondStatuses={[{ label: "Session note", status: <span>Finalised</span> }]}
    />
  )
  chipAndNameShareParent(document, "Sample", "Active")
  assert.match(document.body.textContent ?? "", /Session note/)
  assert.match(document.body.textContent ?? "", /Finalised/)
  const second = [...document.querySelectorAll("span")].find((node) => (node.textContent ?? "").includes("Session note"))
  assert.ok(second)
  assert.equal(second!.closest("[data-name-with-status]"), null)
  await close()

  close = await show(
    <RecordList
      page="/clients"
      empty={emptyList("clients")}
      columns={[
        { id: "name", label: "Name", part: "name" },
        { id: "status", label: "Status", part: "status" },
      ]}
      items={[
        {
          key: "one",
          href: "/clients/sample",
          cells: {
            name: "Sample",
            status: { status: "active", statusMap: CLIENT_STATUS_CONFIG },
          },
        },
      ]}
    />
  )
  const slim = document.querySelector('[data-record-list="slim"]')
  assert.ok(slim)
  chipAndNameShareParent(slim!, "Sample", "Active")
  await close()

  close = await show(
    <PageHeader
      page="/clients/[client_id]"
      data={{ clientId: "sample", clientName: "Sample" }}
      kicker="Client details"
      title="Sample"
      badge={<span>Active</span>}
    />
  )
  const title = document.querySelector("h1")
  assert.ok(title)
  chipAndNameShareParent(document, "Sample", "Active")
  assert.equal(title!.closest("[data-name-with-status]")?.querySelector("[data-name-with-status-chip]")?.textContent, "Active")
  await close()

  close = await show(
    <PageHeader
      page="/session-notes/[session_note_id]"
      data={{ clientId: "sample", sessionNoteId: "note", sessionNoteDate: "2026-11-12", clientName: "Sample" }}
      kicker="Session note"
      title="Sample"
      badge={<span>Finalised</span>}
    />
  )
  const noteTitle = document.querySelector("h1")
  assert.ok(noteTitle)
  assert.equal(noteTitle!.closest("[data-name-with-status]"), null)
  const kicker = [...document.querySelectorAll("p")].find((node) => node.textContent === "Session note")
  assert.ok(kicker)
  assert.equal(
    kicker!.closest("[data-name-with-status]")?.querySelector("[data-name-with-status-chip]")?.textContent,
    "Finalised"
  )
  assert.equal(noteTitle!.textContent, "Sample")
  void DOCUMENT_STATUS_CONFIG
  await close()

  close = await show(<NameWithStatus name="Sample" />)
  assert.equal(document.querySelector("[data-name-with-status-chip]"), null)
  await close()

  console.log("name-with-status.dom.selftest.tsx: ok")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
