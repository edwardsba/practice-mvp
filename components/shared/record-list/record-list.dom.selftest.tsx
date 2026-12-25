/**
 * Taps the real RecordList once for each label (LS-1, GU-10).
 */

import { find, listView, show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"

import { RecordList, type RecordListColumn, type RecordListItem } from "@/components/shared/record-list"
import { StatusBadge } from "@/components/ui/status-badge"
import { recordListDesign } from "@/lib/ui/record-list"
import { CLIENT_STATUS_CONFIG } from "@/lib/status"

const longName = "Samplelongnamethatmustwrapratherthanrunoffthesideofthephone"

function status(value: string) {
  return <StatusBadge status={value} statusMap={CLIENT_STATUS_CONFIG} />
}

const findColumns: RecordListColumn[] = [
  { id: "last", label: "Last name", part: "name" },
  { id: "first", label: "First name", part: "name" },
  { id: "next", label: "Next appointment", part: "fact", labelled: true },
  { id: "status", label: "Status", part: "status" },
  { id: "email", label: "Email", part: "hidden" },
]

function findItem(overrides: Partial<RecordListItem> = {}): RecordListItem {
  return {
    key: "one",
    href: "/clients/sample",
    cells: {
      last: "Sample",
      first: "Alex",
      next: "12 Nov 2026",
      status: status("active"),
      email: "sample@example.com",
    },
    ...overrides,
  }
}

async function main() {
  // Find list: slim rows on a phone, table from 640 px. Hidden email stays in the table.
  let opened = ""
  let close = await show(
    <RecordList
      page="/clients"
      empty="No clients yet."
      columns={findColumns}
      items={[findItem()]}
    />
  )
  const slim = listView("slim")
  const table = listView("table")
  assert.match(slim.textContent ?? "", /Sample, Alex/)
  assert.match(slim.textContent ?? "", /Next appointment: 12 Nov 2026/)
  assert.match(slim.textContent ?? "", /Active/)
  assert.doesNotMatch(slim.textContent ?? "", /sample@example.com/)
  assert.match(table.textContent ?? "", /Last name/)
  assert.match(table.textContent ?? "", /First name/)
  assert.match(table.textContent ?? "", /sample@example.com/)
  assert.match(table.textContent ?? "", /—|Sample/)
  const slimLink = slim.querySelector("a[href='/clients/sample']")
  assert.ok(slimLink, "a slim row is a link")
  await tap(slimLink as HTMLElement)
  const nameLink = table.querySelector("[data-record-list-name]") as HTMLElement
  assert.ok(nameLink)
  assert.equal(table.querySelectorAll("a,button").length, 1, "only the name is a Tab stop")
  const row = table.querySelector("tbody tr") as HTMLElement
  await tap(row)
  await close()

  // Empty find list.
  close = await show(
    <RecordList page="/clients" empty="No clients yet." columns={findColumns} items={[]} />
  )
  assert.match(listView("slim").textContent ?? "", /No clients yet/)
  assert.match(listView("table").textContent ?? "", /No clients yet/)
  await close()

  // Client find list uses the same slim / table design.
  close = await show(
    <RecordList
      page="/clients/[client_id]/appointments"
      empty="No appointments scheduled."
      columns={[
        { id: "when", label: "Date", part: "name" },
        { id: "mode", label: "Mode", part: "fact" },
        { id: "status", label: "Status", part: "status" },
      ]}
      items={[
        {
          key: "appt",
          href: "/appointments/sample",
          cells: { when: "12 Nov 2026, 2:30 pm", mode: "Online", status: status("active") },
        },
      ]}
    />
  )
  assert.ok(listView("slim"))
  assert.ok(listView("table"))
  await close()

  // Reference list that opens nothing: no link, no button, no arrow.
  close = await show(
    <RecordList
      page="/settings/professions"
      empty="No professions yet."
      columns={[{ id: "name", label: "Profession", part: "name" }]}
      items={[{ key: "p", cells: { name: "Psychologist" } }]}
    />
  )
  assert.equal(listView("cards").querySelectorAll("a,button").length, 0)
  assert.equal(listView("cards").querySelectorAll("[aria-hidden]").length, 0)
  assert.match(listView("table").textContent ?? "", /Psychologist/)
  await close()

  // Claim types: tapping opens the edit form in place.
  let editing = false
  function ClaimTypes() {
    return (
      <RecordList
        page="/funding/claim-types"
        empty="No claim types yet."
        columns={[{ id: "name", label: "Claim type name", part: "name" }]}
        items={[
          {
            key: "c",
            onOpen: () => {
              editing = true
            },
            cells: { name: "Medicare" },
            replace: editing ? <form>Edit claim type</form> : undefined,
          },
        ]}
      />
    )
  }
  close = await show(<ClaimTypes />)
  await tap(listView("cards").querySelector("button") as HTMLElement)
  assert.equal(editing, true)
  await close()
  close = await show(
    <RecordList
      page="/funding/claim-types"
      empty="No claim types yet."
      columns={[{ id: "name", label: "Claim type name", part: "name" }]}
      items={[{ key: "c", cells: { name: "Medicare" }, replace: <form>Edit claim type</form> }]}
    />
  )
  assert.match(listView("cards").textContent ?? "", /Edit claim type/)
  assert.match(listView("table").textContent ?? "", /Edit claim type/)
  await close()

  // Nested list on a details page: cards on a phone, table from 640 px, every value.
  close = await show(
    <RecordList
      page="/appointments/[appointment_id]"
      empty="No appointment type selected."
      columns={[
        { id: "name", label: "Name", part: "name" },
        { id: "fee", label: "Fee", part: "fact" },
      ]}
      items={[{ key: "fee", cells: { name: "Standard", fee: "$120.00" } }]}
    />
  )
  assert.match(listView("cards").textContent ?? "", /Standard/)
  assert.match(listView("cards").textContent ?? "", /\$120.00/)
  assert.match(listView("table").textContent ?? "", /Fee/)
  await close()

  // Home: cards at every width.
  close = await show(
    <RecordList
      page="/dashboard"
      empty="No appointments scheduled today."
      columns={[
        { id: "when", label: "Time", part: "name" },
        { id: "where", label: "Location", part: "fact" },
        { id: "psq", label: "PSQ", part: "status" },
      ]}
      items={[
        {
          key: "today",
          href: "/appointments/sample",
          cells: { when: "2:30 pm, Sample", where: "Online", psq: status("active") },
        },
      ]}
    />
  )
  assert.ok(listView("cards"))
  assert.throws(() => listView("table"))
  await tap(listView("cards").querySelector("a[href='/appointments/sample']") as HTMLElement)
  await close()

  // A panel opens from a client find list.
  let panel = false
  close = await show(
    <RecordList
      page="/clients/[client_id]/communications"
      empty="No communications recorded yet."
      columns={[
        { id: "date", label: "Date", part: "name" },
        { id: "type", label: "Type", part: "fact" },
      ]}
      items={[
        {
          key: "msg",
          onOpen: () => {
            panel = true
          },
          cells: { date: "12 Nov 2026", type: "Ad hoc" },
        },
      ]}
    />
  )
  await tap(listView("slim").querySelector("button") as HTMLElement)
  assert.equal(panel, true)
  panel = false
  await tap(listView("table").querySelector("tbody tr") as HTMLElement)
  assert.equal(panel, true)
  await close()

  // A row action works and does not also open the row.
  let rowOpened = false
  let actioned = false
  close = await show(
    <RecordList
      page="/clients/[client_id]/session-notes"
      empty="No session notes yet."
      columns={[
        { id: "when", label: "Date", part: "name" },
        { id: "pdf", label: "PDF", part: "hidden" },
      ]}
      items={[
        {
          key: "note",
          href: "/session-notes/sample",
          onOpen: () => {
            rowOpened = true
          },
          cells: {
            when: "12 Nov 2026",
            pdf: (
              <button
                type="button"
                onClick={() => {
                  actioned = true
                }}
              >
                Download
              </button>
            ),
          },
        },
      ]}
    />
  )
  assert.doesNotMatch(listView("slim").textContent ?? "", /Download/)
  await tap(find("button", "Download"))
  assert.equal(actioned, true)
  assert.equal(rowOpened, false, "the download does not also open the row")
  await close()

  // Long names wrap: the list itself has min-w-0.
  close = await show(
    <RecordList
      page="/contacts/professionals"
      empty="No professionals yet."
      columns={[{ id: "name", label: "Name", part: "name" }]}
      items={[{ key: "pro", href: "/contacts/professionals/sample", cells: { name: longName } }]}
    />
  )
  assert.match(listView("slim").innerHTML, /overflow-wrap:anywhere|break-words/)
  await close()

  assert.equal(recordListDesign("list:client-reference"), null)
  assert.equal(recordListDesign("form"), null)
  assert.deepEqual(recordListDesign("list:practice-find"), { phone: "slim", wide: "table" })
  assert.deepEqual(recordListDesign("list:practice-reference"), { phone: "cards", wide: "table" })
  assert.deepEqual(recordListDesign("overview:home"), { phone: "cards", wide: "cards" })
  assert.deepEqual(recordListDesign("details:record"), { phone: "cards", wide: "table" })

  void opened
  console.log("record-list.dom.selftest.tsx: ok")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
