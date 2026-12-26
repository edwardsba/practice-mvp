/**
 * A page body, a stack, a card and a group each space their contents (PG-3, PG-4).
 */

import { show } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"

import { PageBody } from "@/components/shared/page-body"

function DrawsNothing() {
  return null
}
import {
  CardGroup,
  SectionCard,
  SectionCards,
} from "@/components/shared/section-card"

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
  const one = document.getElementById("one")
  const two = document.getElementById("two")
  assert.ok(one && two)
  assert.equal(one.parentElement?.className.includes("mt-4"), false)
  assert.equal(
    two.parentElement?.className.includes("mt-4"),
    true,
    "page body spaces fragment contents",
  )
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
    <SectionCards>
      <SectionCard title="A">
        <p id="card-a">A</p>
      </SectionCard>
      <SectionCard title="B">
        <p id="card-b">B</p>
      </SectionCard>
    </SectionCards>,
  )
  const stack = document.querySelector(".space-y-4")
  assert.ok(stack, "the stack spaces with a vertical margin")
  assert.equal(
    stack.className.includes("flex"),
    false,
    "the stack is not a flex column",
  )
  await close()

  close = await show(
    <SectionCard title="Fields">
      <p id="field-one">One</p>
      <p id="field-two">Two</p>
      <input type="hidden" defaultValue="x" />
    </SectionCard>,
  )
  const content = document.querySelector("[data-slot='card-content']")
  assert.ok(
    content?.className.includes("space-y-4"),
    "a card spaces its contents",
  )
  assert.equal(content?.className.includes("flex-col"), false)
  const heading = document.querySelector("h2")
  assert.equal(heading?.textContent, "Fields")
  await close()

  close = await show(
    <SectionCard title="Groups">
      <CardGroup title="First">
        <p>Alpha</p>
        <p>Beta</p>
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
  assert.ok(
    groups[1]?.className.includes("border-t"),
    "a later group keeps the thin line",
  )
  assert.ok(groups[1]?.className.includes("pt-4"), "16 px below the line")
  await close()

  close = await show(
    <PageBody page="/clients/[client_id]">
      <p id="before">Before</p>
      <DrawsNothing />
      <p id="after">After</p>
    </PageBody>,
  )
  const empty = [...document.querySelectorAll("[data-page-body] > div")].find(
    (node) => node.childNodes.length === 0 || !node.querySelector("*"),
  )
  assert.ok(empty, "a child that draws nothing still has a wrapper")
  assert.equal(
    empty?.className.includes("hidden"),
    true,
    "PageBody gives no gap to a child that draws nothing",
  )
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
