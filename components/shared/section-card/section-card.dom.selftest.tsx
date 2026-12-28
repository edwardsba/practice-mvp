/**
 * Taps the real folding card, funding card, section card and document menu.
 */

import { find, show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"

import { DocumentMenu } from "@/components/shared/document-menu"
import { TextField } from "@/components/shared/fields"
import {
  FoldingCard,
  FormCard,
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

/** A lone tick that becomes a panel once it is ticked and asks a follow-up. */
function FlatHarness() {
  const [ticked, setTicked] = useState(false)
  return (
    <FormCard flat={!ticked}>
      <button id="lone-tick" type="button" onClick={() => setTicked(true)}>
        Tick
      </button>
      {ticked ? <p>Follow-up</p> : null}
    </FormCard>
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

type Flex = { grow: number; shrink: number; basis: "auto" | 0; minZero: boolean }

/** The flex settings an element's own classes give it. */
function flexOf(element: Element): Flex {
  const flex: Flex = { grow: 0, shrink: 1, basis: "auto", minZero: false }
  for (const name of element.getAttribute("class")?.split(/\s+/) ?? []) {
    if (name === "flex-1") Object.assign(flex, { grow: 1, shrink: 1, basis: 0 })
    if (name === "flex-none") Object.assign(flex, { grow: 0, shrink: 0, basis: "auto" })
    const parts = /^flex-\[(\d+)_(\d+)_(auto|0%?)\]$/.exec(name)
    if (parts) {
      flex.grow = Number(parts[1])
      flex.shrink = Number(parts[2])
      flex.basis = parts[3] === "auto" ? "auto" : 0
    }
    if (name === "grow") flex.grow = 1
    if (name === "shrink-0") flex.shrink = 0
    const shrink = /^shrink-\[(\d+)\]$/.exec(name)
    if (shrink) flex.shrink = Number(shrink[1])
    if (name === "basis-0") flex.basis = 0
    if (name === "basis-auto") flex.basis = "auto"
    if (name === "min-w-0") flex.minZero = true
  }
  return flex
}

/** One row of the CSS flexible-length steps, enough to check a card heading. */
function layOut(row: number, gap: number, items: { flex: Flex; words: number; longest: number }[]) {
  const base = items.map((item) => (item.flex.basis === "auto" ? item.words : 0))
  const min = items.map((item) => (item.flex.minZero ? 0 : Math.min(item.longest, item.words)))
  const size = [...base]
  const frozen = items.map(() => false)
  for (let round = 0; round < items.length + 1; round += 1) {
    const free = row - gap * (items.length - 1) - size.reduce((sum, value, index) => sum + (frozen[index] ? value : base[index]!), 0)
    const open = items.map((_, index) => index).filter((index) => !frozen[index])
    if (open.length === 0) break
    if (free >= 0) {
      const grow = open.reduce((sum, index) => sum + items[index]!.flex.grow, 0)
      for (const index of open) size[index] = base[index]! + (grow > 0 ? (free * items[index]!.flex.grow) / grow : 0)
      break
    }
    const weight = open.reduce((sum, index) => sum + items[index]!.flex.shrink * base[index]!, 0)
    let clamped = false
    for (const index of open) {
      const share = weight > 0 ? (items[index]!.flex.shrink * base[index]!) / weight : 0
      size[index] = base[index]! + free * share
      if (size[index]! < min[index]!) {
        size[index] = min[index]!
        frozen[index] = true
        clamped = true
      }
    }
    if (!clamped) break
  }
  return size
}

function headingButton(title: string): HTMLButtonElement {
  const button = [...document.querySelectorAll("button[aria-expanded]")].find(
    (item) => item.querySelector("[data-fold-title]")?.textContent === title,
  )
  assert.ok(button, title)
  return button as HTMLButtonElement
}

/** Card heading width at a screen width: page padding, then the card's own padding. */
function headingWidth(screen: number) {
  return screen - 32 - 32
}

async function checkSummaryRule() {
  const cases = [
    { title: "Demographics", summary: "Demographics · Living situation" },
    { title: "Details", summary: "Account status · Contact information" },
    { title: "Relationships", summary: "Intimate relationships and children · Primary caregivers and siblings" },
    { title: "Communication preferences", summary: "Global opt-out: No" },
  ]
  const titleChar = 9
  const summaryChar = 6.5
  for (const item of cases) {
    const close = await show(
      <FoldingCard page="/clients/[client_id]/edit" title={item.title} summary={item.summary}>
        <p>Body</p>
      </FoldingCard>,
    )
    const button = headingButton(item.title)
    const title = button.querySelector("[data-fold-title]")
    const summary = button.querySelector("[data-fold-summary]")
    assert.ok(title && summary, `${item.title}: title and summary are drawn`)
    const arrow = button.querySelector("svg")
    assert.ok(arrow)
    assert.equal(flexOf(arrow).shrink, 0, "the arrow never shrinks")
    const titleFlex = flexOf(title)
    const summaryFlex = flexOf(summary)
    assert.ok(summaryFlex.grow >= 1, `${item.title}: the summary can grow`)
    assert.equal(summaryFlex.basis, 0, `${item.title}: the summary starts from nothing, so it never takes the title's room`)
    assert.ok(summaryFlex.minZero, `${item.title}: the summary may shrink to nothing`)
    assert.equal(titleFlex.grow, 0, `${item.title}: the title can't take the summary's room`)
    assert.equal(titleFlex.basis, "auto", `${item.title}: the title takes the width of its words`)
    const words = summary.firstElementChild
    assert.ok(words?.classList.contains("truncate"), "the summary ends in …")
    assert.ok(words?.classList.contains("text-right"), "the summary sits on the right")
    assert.ok(words?.classList.contains("@max-[4rem]:hidden"), "under 64 px the summary isn't drawn")
    assert.ok(summary.classList.contains("@container"), "the summary measures its own room")
    for (const screen of [320, 375, 700, 1200]) {
      const longest = Math.max(...item.title.split(" ").map((word) => word.length)) * titleChar
      const [titleWidth, summaryWidth] = layOut(headingWidth(screen) - 16 - 12, 12, [
        { flex: titleFlex, words: item.title.length * titleChar, longest },
        { flex: summaryFlex, words: item.summary.length * summaryChar, longest: 0 },
      ])
      const room = headingWidth(screen) - 16 - 12 * 2 - item.title.length * titleChar
      if (room > 0) {
        assert.equal(titleWidth, item.title.length * titleChar, `${item.title} at ${screen}: the title keeps its words' width`)
        assert.ok(Math.abs(summaryWidth! - room) < 0.5, `${item.title} at ${screen}: the summary gets the rest (${summaryWidth} of ${room})`)
      } else {
        assert.ok(titleWidth! >= longest, `${item.title} at ${screen}: no word is broken`)
        assert.equal(summaryWidth, 0, `${item.title} at ${screen}: no room, no summary`)
      }
      if (item.title === "Demographics" && screen === 320) {
        assert.equal(titleWidth, item.title.length * titleChar, "Demographics is whole at 320 px")
        assert.ok(summaryWidth! >= 64, `Demographics has a summary beside it at 320 px (${summaryWidth})`)
      }
    }
    await tap(button)
    assert.equal(button.querySelector("[data-fold-summary]"), null, "an open card has no summary")
    assert.ok(flexOf(button.querySelector("[data-fold-title]")!).grow >= 1, "an open card's title fills the row, so the arrow stays right")
    await close()
  }

  {
    const pn41 = flexOf(Object.assign(document.createElement("span"), { className: "min-w-0 shrink-[999] basis-0 truncate" }))
    const title = flexOf(Object.assign(document.createElement("span"), { className: "min-w-0 flex-1 basis-0" }))
    const [, width] = layOut(220, 12, [
      { flex: title, words: 108, longest: 108 },
      { flex: pn41, words: 200, longest: 0 },
    ])
    assert.equal(width, 0, "the model sees the PN.4.1 summary at 0 px")
  }

  const close = await show(
    <FoldingCard
      page="/clients/[client_id]/background"
      title="Mood"
      letter={{ letter: "A", status: "left" }}
      progress={{ status: "left", left: 2, toConfirm: 0, hasDefaults: false, clientChanges: 0, toCheck: 0, warnings: 0, toLink: 0 }}
    >
      <p>Body</p>
    </FoldingCard>,
  )
  const heading = headingButton("Mood")
  for (const child of [...heading.children]) {
    if (child.hasAttribute("data-fold-title")) continue
    assert.equal(flexOf(child).shrink, 0, `${child.tagName} ${child.textContent}: badges, chips and the arrow never shrink`)
  }
  await close()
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
  await checkSummaryRule()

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

  const closeFlat = await show(<FlatHarness />)
  const tick = document.getElementById("lone-tick")
  assert.ok(tick)
  assert.equal(tick.parentElement?.className.includes("shadow-sm"), false)
  tick.focus()
  await tap(tick)
  assert.equal(tick.parentElement?.className.includes("shadow-sm"), true)
  assert.equal(
    document.getElementById("lone-tick"),
    tick,
    "becoming a panel keeps the question being answered",
  )
  assert.equal(document.activeElement, tick, "and keeps focus on it")
  await closeFlat()

  console.log("section-card.dom.selftest.tsx: ok")
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error)
    process.exit(1)
  },
)
