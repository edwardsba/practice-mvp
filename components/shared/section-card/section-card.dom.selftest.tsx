/**
 * Taps the real folding card, funding card, section card and document menu.
 */

import { find, show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"

import { DocumentMenu } from "@/components/shared/document-menu"
import { TextField } from "@/components/shared/fields"
import {
  FoldingCard,
  FundingFoldingCard,
  SectionCard,
} from "@/components/shared/section-card"
import { useState } from "react"

function FoldHarness() {
  const [value, setValue] = useState("")
  return (
    <FoldingCard
      page="/clients/[client_id]/background"
      title="Contact details"
      defaultOpen
    >
      <TextField id="phone" label="Phone" value={value} onChange={setValue} />
    </FoldingCard>
  )
}

function FundingHarness() {
  return (
    <FundingFoldingCard
      page="/clients/[client_id]/claims"
      variant="strong"
      defaultOpen
      header={<span>Medicare</span>}
      closedSummary="Closed summary"
    >
      <p>Claim body</p>
    </FundingFoldingCard>
  )
}

async function pressKey(element: HTMLElement, key: string) {
  const { act } = await import("react")
  await act(async () => {
    element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }))
    element.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true }))
    if (key === "Enter" || key === " ") element.click()
  })
}

async function main() {
  let close = await show(<FoldHarness />)
  const heading = find("button", "Contact details")
  assert.equal(heading.getAttribute("aria-expanded"), "true")
  await tap(heading)
  assert.equal(
    heading.getAttribute("aria-expanded"),
    "false",
    "tap closes the card",
  )
  await tap(heading)
  assert.equal(
    heading.getAttribute("aria-expanded"),
    "true",
    "tap opens the card",
  )
  await pressKey(heading, "Enter")
  assert.equal(
    heading.getAttribute("aria-expanded"),
    "false",
    "Enter closes the card",
  )
  await pressKey(heading, " ")
  assert.equal(
    heading.getAttribute("aria-expanded"),
    "true",
    "Space opens the card",
  )
  await close()

  close = await show(<FoldHarness />)
  const phone = document.querySelector<HTMLInputElement>("#phone")
  assert.ok(phone)
  const { act } = await import("react")
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    )?.set
    setter?.call(phone, "0400111222")
    phone!.dispatchEvent(new Event("input", { bubbles: true }))
    phone!.dispatchEvent(new Event("change", { bubbles: true }))
  })
  await tap(find("button", "Contact details"))
  await tap(find("button", "Contact details"))
  const again = document.querySelector<HTMLInputElement>("#phone")
  assert.equal(
    again?.value,
    "0400111222",
    "typed text stays after close and open",
  )
  await close()

  close = await show(
    <FoldingCard
      page="/clients/[client_id]/background"
      title="History"
      summary="Two items"
    >
      <button type="button">Inside</button>
    </FoldingCard>,
  )
  assert.match(document.body.textContent ?? "", /Two items/)
  const closed = [...document.querySelectorAll("button")].find((el) =>
    (el.textContent ?? "").includes("History"),
  )
  assert.ok(closed, "missing History heading")
  assert.equal(closed.getAttribute("aria-expanded"), "false")
  const inside = [...document.querySelectorAll("button")].find(
    (el) => el.textContent === "Inside",
  )
  assert.ok(inside)
  inside!.focus()
  // A closed body is hidden, so Tab should not land on the inner button.
  const body = document.getElementById(
    closed.getAttribute("aria-controls") ?? "",
  )
  assert.ok(body?.hidden || body?.hasAttribute("hidden"))
  assert.equal(body?.getAttribute("aria-hidden"), "true")
  await close()

  close = await show(
    <FoldingCard
      page="/clients/[client_id]/results/[result_id]"
      title="Mood"
      notAsked
    >
      Hidden
    </FoldingCard>,
  )
  const skipped = [...document.querySelectorAll("button")].find((el) =>
    (el.textContent ?? "").includes("Mood"),
  )
  assert.ok(skipped, "missing Mood heading")
  assert.equal(skipped.getAttribute("aria-expanded"), "false")
  await tap(skipped)
  assert.equal(
    skipped.getAttribute("aria-expanded"),
    "false",
    "Not asked cannot be opened",
  )
  await close()

  close = await show(<FundingHarness />)
  const claim = find("button", "Medicare")
  assert.equal(claim.getAttribute("aria-expanded"), "true")
  await tap(claim)
  assert.equal(claim.getAttribute("aria-expanded"), "false")
  assert.match(document.body.textContent ?? "", /Closed summary/)
  await tap(claim)
  assert.equal(claim.getAttribute("aria-expanded"), "true")
  await close()

  close = await show(
    <SectionCard
      title="Status"
      corner={
        <DocumentMenu
          label="Crisis plan menu"
          sendLabel="Send to client"
          sendDisabledReason="No email on file"
          downloadHref="/api/sample"
        />
      }
    >
      Body
    </SectionCard>,
  )
  await tap(find("button", "Crisis plan menu"))
  const card = document.querySelector("[data-slot='card']")
  assert.ok(card, "the document menu still finds its card")
  assert.match(document.body.textContent ?? "", /No email on file/)
  const message = [...document.querySelectorAll("[role=menu] *")].find((el) =>
    (el.textContent ?? "").includes("No email on file"),
  )
  assert.ok(message, "the reason shows")
  await close()

  close = await show(
    <SectionCard>
      <p>Only a sentence.</p>
    </SectionCard>,
  )
  assert.equal(
    document.querySelector("[data-slot='card-header']"),
    null,
    "no title draws no empty header",
  )
  await close()

  close = await show(
    <SectionCard title="Details" corner={<button type="button">Edit</button>}>
      <p id="card-body">Body</p>
    </SectionCard>,
  )
  const titledHeader = document.querySelector("[data-slot='card-header']")
  const titledBody = document.querySelector("[data-slot='card-content']")
  const titledEdit = [...document.querySelectorAll("button")].find(
    (el) => el.textContent === "Edit",
  )
  assert.ok(
    titledHeader && titledEdit && titledHeader.contains(titledEdit),
    "a corner control sits in the header with the title",
  )
  assert.equal(
    titledBody?.contains(titledEdit ?? null),
    false,
    "a corner control is not in the body",
  )
  await close()

  close = await show(
    <SectionCard corner={<button type="button">Menu</button>}>
      <p>Body</p>
    </SectionCard>,
  )
  const bareHeader = document.querySelector("[data-slot='card-header']")
  const bareBody = document.querySelector("[data-slot='card-content']")
  const bareMenu = [...document.querySelectorAll("button")].find(
    (el) => el.textContent === "Menu",
  )
  assert.ok(
    bareHeader && bareMenu && bareHeader.contains(bareMenu),
    "a corner control sits in the header without a title",
  )
  assert.equal(
    bareBody?.contains(bareMenu ?? null),
    false,
    "a corner control without a title is not in the body",
  )
  await close()

  console.log("section-card.dom.selftest.tsx: ok")
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error)
    process.exit(1)
  },
)
