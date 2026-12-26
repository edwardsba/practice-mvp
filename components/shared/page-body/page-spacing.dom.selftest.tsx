/**
 * A page body, a stack, a card and a group each space their contents (PG-3, PG-4).
 */

import { show } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"

import { PageBody } from "@/components/shared/page-body"
import {
  CardGroup,
  FoldingCard,
  SectionCard,
  SectionCards,
} from "@/components/shared/section-card"

function DrawsNothing() {
  return null
}

function TwoCards() {
  return (
    <>
      <SectionCard title="A">
        <p id="card-a">A</p>
      </SectionCard>
      <SectionCard title="B">
        <p id="card-b">B</p>
      </SectionCard>
    </>
  )
}

function TwoParts() {
  return (
    <>
      <p id="part-a">A</p>
      <p id="part-b">B</p>
    </>
  )
}

function spacingParent(id: string) {
  const node = document.getElementById(id)
  assert.ok(node, `${id} is drawn`)
  const parent = node.parentElement
  assert.ok(parent, `${id} has a parent`)
  assert.equal(
    parent.className.includes("space-y-4"),
    true,
    `${id} is a direct child of the element that sets the spacing`,
  )
  return parent
}

async function main() {
  let close = await show(
    <PageBody page="/clients/[client_id]">
      <>
        <p id="one">One</p>
        <p id="two">Two</p>
      </>
    </PageBody>,
  )
  const body = document.querySelector("[data-page-body]")
  assert.ok(body, "page body is drawn")
  assert.ok(
    body.className.includes("max-w-3xl"),
    "a details page uses the narrow column",
  )
  assert.equal(spacingParent("one"), body)
  assert.equal(spacingParent("two"), body)
  await close()

  close = await show(
    <PageBody page="/dashboard">
      <p>Home</p>
    </PageBody>,
  )
  const home = document.querySelector("[data-page-body]")
  assert.ok(home)
  assert.equal(
    home.className.includes("max-w-3xl"),
    false,
    "home stays as wide as the shell",
  )
  await close()

  close = await show(
    <PageBody page="/clients/[client_id]">
      <TwoCards />
      <DrawsNothing />
    </PageBody>,
  )
  const stacked = document.querySelector("[data-page-body]")
  assert.ok(stacked)
  const cardA = document.getElementById("card-a")?.closest("[data-slot='card']")
  const cardB = document.getElementById("card-b")?.closest("[data-slot='card']")
  assert.ok(cardA && cardB)
  assert.equal(cardA.parentElement, stacked)
  assert.equal(cardB.parentElement, stacked)
  assert.equal(stacked.className.includes("space-y-4"), true)
  assert.equal(
    [...stacked.children].some((child) => child.childNodes.length === 0),
    false,
    "a part that draws nothing leaves nothing behind",
  )
  await close()

  close = await show(
    <SectionCards>
      <TwoCards />
    </SectionCards>,
  )
  const stack = document.querySelector(".space-y-4")
  assert.ok(stack, "the stack spaces with a vertical margin")
  assert.equal(
    stack.className.includes("flex"),
    false,
    "the stack is not a flex column",
  )
  const stackedA = document.getElementById("card-a")?.closest("[data-slot='card']")
  const stackedB = document.getElementById("card-b")?.closest("[data-slot='card']")
  assert.equal(stackedA?.parentElement, stack)
  assert.equal(stackedB?.parentElement, stack)
  await close()

  close = await show(
    <SectionCard title="Fields">
      <TwoParts />
      <input type="hidden" defaultValue="x" />
    </SectionCard>,
  )
  const content = document.querySelector("[data-slot='card-content']")
  assert.ok(
    content?.className.includes("space-y-4"),
    "a card spaces its contents",
  )
  assert.equal(content?.className.includes("flex-col"), false)
  assert.equal(document.getElementById("part-a")?.parentElement, content)
  assert.equal(document.getElementById("part-b")?.parentElement, content)
  const heading = document.querySelector("h2")
  assert.equal(heading?.textContent, "Fields")
  await close()

  close = await show(
    <FoldingCard
      page="/clients/[client_id]/background"
      title="Open"
      defaultOpen
    >
      <TwoParts />
    </FoldingCard>,
  )
  const foldContent = document.querySelector("[data-slot='card-content']")
  assert.equal(document.getElementById("part-a")?.parentElement, foldContent)
  assert.equal(document.getElementById("part-b")?.parentElement, foldContent)
  assert.equal(foldContent?.className.includes("space-y-4"), true)
  await close()

  close = await show(
    <SectionCard title="Groups">
      <CardGroup title="First">
        <TwoParts />
      </CardGroup>
      <CardGroup title="Second">
        <p>Gamma</p>
      </CardGroup>
    </SectionCard>,
  )
  const groups = [...document.querySelectorAll("h3")].map(
    (node) => node.parentElement?.parentElement,
  )
  assert.equal(groups.length, 2)
  assert.ok(
    groups[0]?.className.includes("space-y-4"),
    "a group spaces its contents",
  )
  assert.equal(document.getElementById("part-a")?.parentElement, groups[0])
  assert.equal(document.getElementById("part-b")?.parentElement, groups[0])
  assert.ok(
    groups[1]?.className.includes("border-t"),
    "a later group keeps the thin line",
  )
  assert.ok(groups[1]?.className.includes("pt-4"), "16 px below the line")
  await close()

  console.log("page-spacing.dom.selftest.tsx: ok")
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error)
    process.exit(1)
  },
)
