/** What a panel shows comes from the page underneath (PN-9). */

import { onPage, show } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"

async function main() {
  const { SidePanel } = await import("@/components/shared/side-panel")
  const { LeadsAway, placeOver, useOnItsOwnPage } = await import("@/components/shared/panel-place")
  const { ValueLink } = await import("@/components/shared/details")
  const { AddButton, Button, ButtonRow } = await import("@/components/shared/buttons")
  const { RecordList } = await import("@/components/shared/record-list")

  const id = "11111111-1111-4111-8111-111111111111"
  const documents = [
    `/session-notes/${id}`,
    `/clients/${id}/session-notes/new`,
    `/clients/${id}/treatment-plan/new`,
    `/clients/${id}/reports/${id}`,
  ]
  for (const path of documents) assert.equal(placeOver(path), "panel over a document", path)
  for (const path of ["/calendar", "/appointments", "/clients", `/clients/${id}`, "/", null]) {
    assert.equal(placeOver(path), "panel", String(path))
  }

  function Referrals() {
    return useOnItsOwnPage() ? <p>Referrals</p> : null
  }
  const details = (
    <>
      <ValueLink href="/clients/c1">Alex Example</ValueLink>
      <RecordList
        page="/appointments/[appointment_id]"
        empty="None."
        columns={[{ id: "name", label: "Name", part: "name" }]}
        items={[{ key: "a", href: "/clients/c2", cells: { name: "Ada Sample" } }]}
      />
      <AddButton href="/session-notes/new">+ Add session note</AddButton>
      <ButtonRow main={<Button kind="main" type="button">Send</Button>} />
      <LeadsAway>
        <p>Session note</p>
      </LeadsAway>
      <Referrals />
    </>
  )
  const says = (words: string) => document.body.textContent?.includes(words) ?? false
  const links = () => [...document.querySelectorAll("a[href]")].map((link) => link.getAttribute("href"))
  const has = (href: string) => links().includes(href)

  onPage("/appointments/a1")
  let close = await show(details)
  assert.ok(says("Referrals") && says("Session note"), "a record's own page shows everything")
  assert.ok(has("/clients/c1") && has("/clients/c2") && has("/session-notes/new"))
  await close()

  onPage("/calendar")
  close = await show(<SidePanel title="A" onDismiss={() => {}}>{details}</SidePanel>)
  assert.ok(has("/clients/c1") && has("/clients/c2") && has("/session-notes/new"), "links stay over the calendar")
  assert.ok(says("Session note") && !says("Referrals"))
  await close()

  onPage(`/session-notes/${id}`)
  close = await show(<SidePanel title="A" onDismiss={() => {}}>{details}</SidePanel>)
  assert.deepEqual(links(), [], "nothing leads away from a document")
  assert.ok(says("Alex Example") && says("Ada Sample"), "the names are still there to read")
  assert.ok(!says("Session note") && !says("+ Add session note") && !says("Referrals"))
  assert.ok(says("Send"), "a button that does something here stays")
  await close()

  // The page itself, under the panel, keeps its links.
  close = await show(<ValueLink href="/clients/c1">Alex Example</ValueLink>)
  assert.ok(has("/clients/c1"))
  await close()

  console.log("panel-place.dom.selftest.tsx: ok")
}

void main().then(() => process.exit(0), (error) => {
  console.error(error)
  process.exit(1)
})
