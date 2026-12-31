/**
 * Taps the real RecordList once for each label (LS-1, GU-10).
 */

import { find, listView, show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"

import { RecordList, type RecordListColumn, type RecordListItem } from "@/components/shared/record-list"
import { recordListDesign } from "@/lib/ui/record-list"
import { DOCUMENT_STATUS_CONFIG } from "@/lib/documents/kinds"
import { CLIENT_STATUS_CONFIG, PSQ_STATUS_CONFIG } from "@/lib/status"
import { emptyList } from "@/lib/ui/message-words"

const longName = "Samplelongnamethatmustwrapratherthanrunoffthesideofthephone"

function status(value: string) {
  return { status: value, statusMap: CLIENT_STATUS_CONFIG }
}

const findColumns: RecordListColumn[] = [
  { id: "first", label: "First name", part: "name" },
  { id: "last", label: "Last name", part: "name" },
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
  let close = await show(
    <RecordList
      page="/clients"
      empty={emptyList("clients")}
      columns={findColumns}
      items={[findItem()]}
    />
  )
  const slim = listView("slim")
  const table = listView("table")
  assert.match(slim.textContent ?? "", /Alex Sample/)
  assert.doesNotMatch(slim.textContent ?? "", /Sample, Alex/)
  assert.doesNotMatch(slim.textContent ?? "", /Sample Alex/)
  assert.match(slim.textContent ?? "", /Next appointment: 12 Nov 2026/)
  assert.match(slim.textContent ?? "", /Active/)
  assert.doesNotMatch(slim.textContent ?? "", /sample@example.com/)
  assert.match(table.textContent ?? "", /Last name/)
  assert.match(table.textContent ?? "", /First name/)
  assert.match(table.textContent ?? "", /sample@example.com/)
  const slimLink = slim.querySelector("a[href='/clients/sample']")
  assert.ok(slimLink, "a slim row is a link")
  await tap(slimLink as HTMLElement)
  const nameLink = table.querySelector("[data-record-list-name]") as HTMLElement
  assert.ok(nameLink)
  assert.equal(table.querySelectorAll("a,button").length, 1, "only the name is a Tab stop")
  await tap(table.querySelector("tbody tr") as HTMLElement)
  await close()

  close = await show(
    <RecordList page="/clients" empty={emptyList("clients")} columns={findColumns} items={[]} />
  )
  assert.match(listView("slim").textContent ?? "", /No clients yet/)
  assert.match(listView("table").textContent ?? "", /No clients yet/)
  await close()

  close = await show(
    <RecordList
      page="/clients/[client_id]/appointments"
      empty={emptyList("appointments scheduled", { yet: false })}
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

  close = await show(
    <RecordList
      page="/clients/[client_id]/appointments"
      empty={emptyList("appointments scheduled", { yet: false })}
      columns={[
        { id: "date", label: "Date", part: "name" },
        { id: "time", label: "Time", part: "name" },
      ]}
      items={[
        {
          key: "appt",
          href: "/appointments/sample",
          cells: { date: "Wed, 23 Sep 2026", time: "11:00 am" },
        },
      ]}
    />
  )
  assert.match(listView("slim").textContent ?? "", /Wed, 23 Sep 2026, 11:00 am/)
  assert.doesNotMatch(listView("slim").textContent ?? "", /2026 11:00 am/)
  await close()

  close = await show(
    <RecordList
      page="/clients"
      empty={emptyList("clients")}
      columns={findColumns}
      items={[findItem()]}
    />
  )
  assert.match(listView("slim").textContent ?? "", /Alex Sample/)
  assert.doesNotMatch(listView("slim").textContent ?? "", /Alex, Sample/)
  await close()

  close = await show(
    <RecordList
      page="/settings/professions"
      empty={emptyList("professions")}
      columns={[{ id: "name", label: "Profession", part: "name" }]}
      items={[{ key: "p", cells: { name: "Psychologist" } }]}
    />
  )
  assert.equal(listView("cards").querySelectorAll("a,button").length, 0)
  assert.equal(listView("cards").querySelectorAll("[aria-hidden]").length, 0)
  assert.match(listView("table").textContent ?? "", /Psychologist/)
  await close()

  let editing = false
  function ClaimTypes() {
    return (
      <RecordList
        page="/funding/claim-types"
        empty={emptyList("claim types")}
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
      empty={emptyList("claim types")}
      columns={[{ id: "name", label: "Claim type name", part: "name" }]}
      items={[{ key: "c", cells: { name: "Medicare" }, replace: <form>Edit claim type</form> }]}
    />
  )
  assert.match(listView("cards").textContent ?? "", /Edit claim type/)
  assert.match(listView("table").textContent ?? "", /Edit claim type/)
  await close()

  close = await show(
    <RecordList
      page="/appointments/[appointment_id]"
      empty={emptyList("appointment type selected", { yet: false })}
      columns={[
        { id: "name", label: "Name", part: "name" },
        { id: "fee", label: "Fee", part: "fact" },
      ]}
      items={[{ key: "fee", cells: { name: "Standard", fee: "$120.00" } }]}
    />
  )
  assert.match(listView("cards").textContent ?? "", /Standard/)
  assert.match(listView("cards").textContent ?? "", /Fee: \$120.00/)
  assert.equal((listView("cards").textContent ?? "").split("Fee:").length - 1, 1)
  assert.match(listView("table").textContent ?? "", /Fee/)
  assert.doesNotMatch(listView("table").textContent ?? "", /Fee:/)
  await close()

  close = await show(
    <RecordList
      page="/dashboard"
      empty={emptyList("appointments scheduled today", { yet: false })}
      columns={[
        { id: "client", label: "Client", part: "name" },
        { id: "when", label: "Time", part: "fact" },
        { id: "where", label: "Location", part: "fact" },
        { id: "psq", label: "PSQ", part: "second-status" },
      ]}
      items={[
        {
          key: "today",
          href: "/appointments/sample",
          cells: { client: "Sample", when: "2:30 pm", where: "Online", psq: null },
        },
      ]}
    />
  )
  assert.ok(listView("cards"))
  assert.doesNotMatch(listView("cards").textContent ?? "", /—/)
  assert.throws(() => listView("table"))
  await close()

  close = await show(
    <RecordList
      page="/dashboard"
      empty={emptyList("appointments scheduled today", { yet: false })}
      columns={[
        { id: "client", label: "Client", part: "name" },
        { id: "when", label: "Time", part: "fact" },
        { id: "psq", label: "PSQ", part: "second-status" },
      ]}
      items={[
        {
          key: "today",
          href: "/appointments/sample",
          cells: {
            client: "Sample",
            when: "2:30 pm",
            psq: { status: "completed", statusMap: PSQ_STATUS_CONFIG },
          },
        },
      ]}
    />
  )
  assert.match(listView("cards").textContent ?? "", /Completed/)
  await tap(listView("cards").querySelector("a[href='/appointments/sample']") as HTMLElement)
  await close()

  let panel = false
  close = await show(
    <RecordList
      page="/clients/[client_id]/communications"
      empty={emptyList("communications")}
      columns={[
        { id: "date", label: "Date", part: "name" },
        { id: "type", label: "Type", part: "fact" },
        { id: "status", label: "Status", part: "status" },
      ]}
      items={[
        {
          key: "msg",
          onOpen: () => {
            panel = true
          },
          cells: { date: "12 Nov 2026", type: "Ad hoc", status: null },
        },
      ]}
    />
  )
  assert.doesNotMatch(listView("slim").textContent ?? "", /—/)
  assert.match(listView("table").textContent ?? "", /—/)
  await tap(listView("slim").querySelector("button") as HTMLElement)
  assert.equal(panel, true)
  panel = false
  await tap(listView("table").querySelector("tbody tr") as HTMLElement)
  assert.equal(panel, true)
  await close()

  let rowOpened = false
  let actioned = false
  close = await show(
    <RecordList
      page="/clients/[client_id]/session-notes"
      empty={emptyList("session notes")}
      columns={[
        { id: "when", label: "Date", part: "name" },
        { id: "pdf", label: "PDF", part: "action" },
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

  close = await show(
    <RecordList
      page="/settings/assessments/[assessment_code]"
      empty={emptyList("questions configured", { yet: false })}
      columns={[
        { id: "no", label: "#", part: "name" },
        { id: "required", label: "Required", part: "fact" },
        { id: "count", label: "Questions", part: "fact" },
      ]}
      items={[{ key: "q", cells: { no: "1", required: "Yes", count: 3 } }]}
    />
  )
  assert.match(listView("cards").textContent ?? "", /# 1/)
  assert.match(listView("cards").textContent ?? "", /Required: Yes/)
  assert.match(listView("cards").textContent ?? "", /Questions: 3/)
  assert.doesNotMatch(listView("table").textContent ?? "", /Required:/)
  await close()

  close = await show(
    <RecordList
      page="/funding/approvals/[approval_id]"
      empty={emptyList("reporting requirements configured for this approval type", { yet: false })}
      columns={[
        { id: "session", label: "Session", part: "name" },
        { id: "action", label: "Linked report", part: "action" },
      ]}
      items={[
        {
          key: "open",
          cells: {
            session: 1,
            action: <button type="button">Create report</button>,
          },
        },
        {
          key: "linked",
          href: "/clients/sample/reports/sample",
          cells: { session: 2, action: null },
        },
      ]}
    />
  )
  assert.equal(listView("cards").querySelectorAll("button").length, 1)
  assert.match(listView("cards").textContent ?? "", /Create report/)
  assert.ok(listView("cards").querySelector("a[href='/clients/sample/reports/sample']"))
  await close()

  close = await show(
    <RecordList
      page="/contacts/professionals"
      empty={emptyList("professionals")}
      columns={[{ id: "name", label: "Name", part: "name" }]}
      items={[{ key: "pro", href: "/contacts/professionals/sample", cells: { name: longName } }]}
    />
  )
  assert.match(listView("slim").innerHTML, /overflow-wrap:anywhere|break-words/)
  await close()

  close = await show(
    <RecordList
      page="/funding/approvals/[approval_id]"
      empty={emptyList("linked appointments", { yet: false })}
      columns={[
        { id: "no", label: "No.", part: "name" },
        { id: "date", label: "Date", part: "fact" },
        { id: "time", label: "Time", part: "fact" },
        { id: "status", label: "Status", part: "status" },
        { id: "psq", label: "PSQ", part: "second-status" },
        { id: "note", label: "Session note", part: "second-status" },
      ]}
      items={[
        {
          key: "both",
          href: "/appointments/sample",
          cells: {
            no: "1",
            date: "12 Nov 2026",
            time: "9:00 am",
            status: status("active"),
            psq: { status: "completed", statusMap: PSQ_STATUS_CONFIG },
            note: { status: "finalised", statusMap: DOCUMENT_STATUS_CONFIG },
          },
        },
        {
          key: "empty",
          href: "/appointments/other",
          cells: {
            no: "2",
            date: "13 Nov 2026",
            time: "10:00 am",
            status: status("active"),
            psq: null,
            note: null,
          },
        },
      ]}
    />
  )
  const cards = listView("cards")
  const factLines = [...cards.querySelectorAll(".text-muted-foreground")]
  assert.ok(factLines.length > 0)
  for (const line of factLines) {
    assert.doesNotMatch(line.textContent ?? "", /Completed|Finalised|PSQ|Session Note/)
    assert.equal(line.querySelector("[data-slot], .inline-flex"), null)
  }
  assert.equal((cards.textContent ?? "").split("PSQ").length - 1, 1)
  assert.equal((cards.textContent ?? "").split("Session note").length - 1, 1)
  assert.match(cards.textContent ?? "", /PSQ/)
  assert.match(cards.textContent ?? "", /Completed/)
  assert.match(cards.textContent ?? "", /Session note/)
  assert.match(cards.textContent ?? "", /Finalised/)
  const statusLines = [...cards.querySelectorAll("span.mt-1.flex")]
  assert.equal(statusLines.length, 2)
  assert.match(statusLines[0]?.textContent ?? "", /PSQ/)
  assert.match(statusLines[0]?.textContent ?? "", /Completed/)
  assert.match(statusLines[1]?.textContent ?? "", /Session note/)
  assert.match(statusLines[1]?.textContent ?? "", /Finalised/)
  await close()

  // LS-11: an item with parts is one card with a dividing line, and rows under its own in a table.
  close = await show(
    <RecordList
      page="/session-notes/[session_note_id]"
      empty={emptyList("assessments", { yet: false })}
      columns={[
        { id: "name", label: "Name", part: "name" },
        { id: "result", label: "Result", part: "fact" },
      ]}
      items={[
        {
          key: "btp",
          href: "/results/one",
          cells: { name: "BTP", result: "Completed" },
          parts: [
            { label: "Walk", value: "4 / 5" },
            { label: "Sleep", value: "3 / 5" },
          ],
        },
        { key: "phq", href: "/results/two", cells: { name: "PHQ-9", result: "14 / 27" }, parts: [] },
      ]}
    />
  )
  const [withParts, plain] = [...listView("cards").querySelectorAll("li")]
  assert.equal(withParts!.querySelectorAll("dl > div").length, 2, "one detail line for each part")
  assert.equal(withParts!.querySelector("a")!.textContent, "BTPCompleted", "the top opens it, the parts are only read")
  assert.ok(withParts!.querySelector(".border-t dl"), "under a dividing line")
  assert.equal(plain!.querySelector("dl"), null, "one with no parts is the ordinary card")
  assert.deepEqual(
    [...listView("table").querySelectorAll("tbody tr")].map((row) => row.textContent),
    ["BTPCompleted", "Walk4 / 5", "Sleep3 / 5", "PHQ-914 / 27"]
  )
  await close()

  // A list people search keeps every row the same size.
  const quiet = console.error
  console.error = () => {}
  await assert.rejects(async () =>
    show(
      <RecordList
        page="/clients"
        empty={emptyList("clients")}
        columns={findColumns}
        items={[findItem({ parts: [{ label: "A", value: "1" }] })]}
      />
    )
  )
  console.error = quiet

  assert.equal(recordListDesign("list:client-reference"), null)
  assert.equal(recordListDesign("assessment:fill"), null)
  assert.deepEqual(recordListDesign("list:practice-find"), { phone: "slim", wide: "table" })
  assert.deepEqual(recordListDesign("list:practice-reference"), { phone: "cards", wide: "table" })
  assert.deepEqual(recordListDesign("overview:home"), { phone: "cards", wide: "cards" })
  assert.deepEqual(recordListDesign("details:record"), { phone: "cards", wide: "table" })

  console.log("record-list.dom.selftest.tsx: ok")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
