/**
 * Taps the real document menu and the real Client menu (PG-8, GU-10).
 */

import { count, find, show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"

import {
  DocumentMenu,
  MenuTriggerButton,
} from "@/components/shared/document-menu"
import { SectionCard } from "@/components/shared/section-card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

const variables = {
  client_first_name: "Sample",
  practice_name: "Sample",
  practitioner_name: "Sample",
}
const send = {
  kind: "crisis_plan" as const,
  crisisPlanId: "sample",
  to: "sample@example.com",
  templateVariables: variables,
}

function inCard(menu: React.ReactNode) {
  return (
    <SectionCard title="Details" corner={menu}>
      Body
    </SectionCard>
  )
}

async function main() {
  // The menu opens and holds its items.
  let close = await show(
    inCard(
      <DocumentMenu
        label="Crisis plan menu"
        sendLabel="Send to client"
        send={send}
        downloadHref="/api/sample"
        previousHref="/sample"
      />,
    ),
  )
  assert.equal(count("menu"), 0)
  await tap(find("button", "Crisis plan menu"))
  assert.equal(count("menu"), 1, "tapping the menu button opens the menu")
  assert.equal(
    find("menuitem", "Download PDF").getAttribute("href"),
    "/api/sample",
  )
  assert.equal(
    find("menuitem", "View previous version").getAttribute("href"),
    "/sample",
  )

  // Send closes the menu and opens the send panel. Nothing is sent.
  await tap(find("menuitem", "Send to client"))
  assert.equal(count("menu"), 0, "choosing Send closes the menu")
  assert.equal(count("dialog"), 1, "choosing Send opens the send panel")
  await close()

  // With no email, Send is disabled and the reason shows.
  close = await show(
    inCard(
      <DocumentMenu
        label="Crisis plan menu"
        sendLabel="Send to client"
        sendDisabledReason="No email on file"
        downloadHref="/api/sample"
      />,
    ),
  )
  await tap(find("button", "Crisis plan menu"))
  assert.equal(
    find("menuitem", "Send to client").getAttribute("aria-disabled"),
    "true",
  )
  assert.match(find("menu").textContent ?? "", /No email on file/)
  await close()

  // After "Save and send", the panel opens by itself with the menu closed, once.
  window.history.replaceState(null, "", "/sample?tab=1&next=send")
  close = await show(
    inCard(
      <DocumentMenu
        label="Crisis plan menu"
        sendLabel="Send to client"
        send={send}
        downloadHref="/api/sample"
      />,
    ),
  )
  assert.equal(count("menu"), 0)
  assert.equal(count("dialog"), 1, "the send panel opens by itself")
  assert.equal(window.location.search, "?tab=1", "a reload doesn't ask again")
  await close()

  // After "Save and download", the menu's own download starts, once.
  const downloads: string[] = []
  const onClick = (event: Event) => {
    const link = (event.target as HTMLElement).closest("a[download]")
    if (!link) return
    event.preventDefault()
    downloads.push(link.getAttribute("href") ?? "")
  }
  window.addEventListener("click", onClick, true)
  const saved = () =>
    show(
      inCard(
        <DocumentMenu
          label="Crisis plan menu"
          sendLabel="Send to client"
          send={send}
          downloadHref="/api/sample"
        />,
      ),
    )
  window.history.replaceState(null, "", "/sample?next=download")
  close = await saved()
  assert.deepEqual(downloads, ["/api/sample"], "the download starts by itself")
  assert.equal(count("dialog"), 0)
  assert.equal(window.location.search, "")
  await close()
  close = await saved()
  assert.equal(downloads.length, 1, "opening the page again doesn't download again")
  await close()

  // Anything else in the address does nothing, and is left alone.
  window.history.replaceState(null, "", "/sample?next=other")
  close = await saved()
  assert.equal(downloads.length, 1)
  assert.equal(count("dialog"), 0)
  assert.equal(window.location.search, "?next=other")
  await close()
  window.removeEventListener("click", onClick, true)
  window.history.replaceState(null, "", "/")

  // Nothing to show, no menu.
  close = await show(inCard(<DocumentMenu label="Crisis plan menu" />))
  assert.equal(count("button"), 0)
  await close()

  // The Client menu uses the same button.
  close = await show(
    <SectionCard
      title="Summary"
      corner={
        <>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <MenuTriggerButton label="Client menu" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>Send email</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      }
    >
      Body
    </SectionCard>,
  )
  await tap(find("button", "Client menu"))
  assert.ok(find("menuitem", "Send email"))
  await close()

  // A report with a chosen recipient can be sent from its menu.
  const reportSend = {
    kind: "report" as const,
    reportId: "sample",
    defaultTo: "sample@example.com",
    addressOptions: [{ label: "Sample", value: "sample@example.com" }],
    templateVariables: {
      recipient_name: "Sample",
      client_name: "Sample",
      report_title: "Sample",
      report_title_lower: "sample",
      practice_name: "Sample",
      practitioner_name: "Sample",
    },
  }
  close = await show(
    inCard(
      <DocumentMenu
        label="Report menu"
        sendLabel="Send report"
        send={reportSend}
        downloadHref="/api/sample-report"
      />,
    ),
  )
  await tap(find("button", "Report menu"))
  assert.equal(
    find("menuitem", "Download PDF").getAttribute("href"),
    "/api/sample-report",
  )
  await tap(find("menuitem", "Send report"))
  assert.equal(
    count("dialog"),
    1,
    "a report with a chosen recipient opens the send panel",
  )
  await close()

  // A session note shows Download PDF and View previous version.
  close = await show(
    inCard(
      <DocumentMenu
        label="Session note menu"
        downloadHref="/api/sample-note"
        previousHref="/sample-note"
      />,
    ),
  )
  await tap(find("button", "Session note menu"))
  assert.equal(
    find("menuitem", "Download PDF").getAttribute("href"),
    "/api/sample-note",
  )
  assert.equal(
    find("menuitem", "View previous version").getAttribute("href"),
    "/sample-note",
  )
  await close()

  // Closing the send panel puts focus back on the menu button.
  close = await show(
    inCard(
      <DocumentMenu
        label="Crisis plan menu"
        sendLabel="Send to client"
        send={send}
        downloadHref="/api/sample"
      />,
    ),
  )
  await tap(find("button", "Crisis plan menu"))
  await tap(find("menuitem", "Send to client"))
  assert.equal(count("dialog"), 1)
  await tap(find("button", "Cancel"))
  assert.equal(count("dialog"), 0, "closing the send panel closes it")
  assert.equal(
    pageActiveLabel(),
    "Crisis plan menu",
    "closing the send panel puts focus back on the menu button",
  )
  await close()

  console.log("document-menu.dom.selftest.tsx: ok")
}

function pageActiveLabel() {
  const active = document.activeElement
  return active?.getAttribute("aria-label") ?? active?.textContent?.trim() ?? ""
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error)
    process.exit(1)
  },
)
