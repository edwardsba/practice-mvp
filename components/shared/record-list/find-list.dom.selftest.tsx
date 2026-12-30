/**
 * The practice lists (LS-7) and the one menu (LS-8), pressed on a real page in memory:
 * search, nothing found, a filter, Show more, a list that couldn't be loaded, and a menu.
 */

import { find, show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"
import Module from "node:module"
import { act } from "react"

import { InternalError } from "@/lib/ui/user-message"

type Ask = { filter?: string; search?: string; count: number }
const asked: Ask[] = []
let offline = false

const names = Array.from({ length: 120 }, (_, index) => `Sample ${index + 1}`)
const listFor = ({ filter = "all", search = "", count }: Ask) => {
  const found = names.filter((name) => name.includes(search))
  return {
    name: "clients",
    page: "/clients",
    things: "clients",
    searchWords: "Search by name",
    columns: [{ id: "name", label: "Name", part: "name" }],
    filters: [
      { value: "all", label: "All" },
      { value: "past", label: "Past" },
    ],
    filter,
    items: found.slice(0, count).map((name) => ({ key: name, href: `/clients/${name}`, cells: { name } })),
    total: found.length,
  }
}

const loader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown }
const load = loader._load
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  if (request.includes("lib/lists/actions")) {
    return {
      searchFindList: async (_name: string, ask: Ask) => {
        asked.push(ask)
        if (offline) throw new InternalError("offline")
        return listFor(ask)
      },
    }
  }
  return load.call(this, request, ...rest)
}

const wait = (ms: number) => act(async () => new Promise((resolve) => setTimeout(resolve, ms)))
const text = () => document.body.textContent ?? ""

async function type(words: string) {
  const box = document.querySelector<HTMLInputElement>("#list_search")!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(box, words)
    box.dispatchEvent(new Event("input", { bubbles: true }))
  })
  await wait(350)
}

async function main() {
  const { FilterRow, FindList } = await import("@/components/shared/record-list")
  const { Menu } = await import("@/components/shared/menu")

  let close = await show(<FindList first={listFor({ count: 50 }) as never} />)
  assert.ok(text().includes("Showing 50 of 120"))
  assert.equal(asked.length, 0, "the first rows come with the page")

  await tap(find("button", "Show more"))
  await wait(350)
  assert.equal(asked.at(-1)!.count, 100)
  assert.ok(text().includes("Showing 100 of 120"))
  await tap(find("button", "Show more"))
  await wait(350)
  assert.ok(!text().includes("Showing"), "every row is here, so nothing more to show")

  await type("Sample 12")
  assert.deepEqual([asked.at(-1)!.search, asked.at(-1)!.count], ["Sample 12", 50], "a search starts from the first rows")
  assert.ok(text().includes("Sample 120") && !text().includes("Sample 50"))
  assert.ok(!window.location.href.includes("Sample"), "the words never go in the address")

  await type("Nobody")
  assert.match(text(), /No clients match/i)

  offline = true
  await type("Sample 7")
  assert.match(text(), /Couldn’t load the list/)
  offline = false
  const before = asked.length
  await type("")
  assert.equal(asked.length, before, "an empty search is the page's own rows")
  assert.ok(!/Couldn’t/.test(text()), "and the error goes with it")
  assert.ok(text().includes("Showing 50 of 120"))

  const past = find("link", "Past") as HTMLAnchorElement
  assert.ok(past.getAttribute("href")!.endsWith("?filter=past"))
  assert.equal(find("link", "All").getAttribute("aria-current"), "true")
  await close()

  // --- a filter made from the records grows, so it is a dropdown ---
  const chosen: string[] = []
  close = await show(
    <FilterRow
      label="Assessment type"
      options={names.slice(0, 28).map((name) => ({ value: name, label: name }))}
      value="Sample 1"
      onChange={(next) => chosen.push(next)}
    />
  )
  const select = document.querySelector("select")!
  assert.equal(select.options.length, 28)
  assert.equal(document.querySelectorAll("button").length, 0)
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, "Sample 7")
    select.dispatchEvent(new Event("change", { bubbles: true }))
  })
  assert.deepEqual(chosen, ["Sample 7"])
  await close()

  // --- the menu ---
  const pressed: string[] = []
  close = await show(
    <Menu
      groups={[
        {
          title: "Actions",
          items: [
            { label: "Send", hint: "By email", onSelect: () => pressed.push("send") },
            { label: "Export", keepOpen: true, onSelect: () => pressed.push("export") },
          ],
        },
        { title: "Pages", items: [{ label: "Reports", href: "/reports" }, { label: "Tasks", note: "Coming soon", disabled: true }] },
      ]}
    >
      <button type="button">Open</button>
    </Menu>
  )
  await tap(find("button", "Open"))
  for (const row of document.querySelectorAll('[role="menuitem"]')) {
    assert.ok(row.className.includes("min-h-11"), "every row is 44 px")
  }
  assert.equal(document.querySelectorAll('[role="menuitem"]').length, 4)
  assert.ok(document.querySelector('a[href="/reports"]'))
  const row = (words: string) =>
    [...document.querySelectorAll('[role="menuitem"]')].find((item) => item.textContent!.startsWith(words))!
  await tap(row("Export") as HTMLElement)
  assert.ok(row("Export"), "it stays open")
  await tap(row("Send") as HTMLElement)
  assert.deepEqual(pressed, ["export", "send"])
  assert.equal(document.querySelectorAll('[role="menuitem"]').length, 0)
  await close()

  console.log("find-list.dom.selftest.tsx: ok")
}

void main().then(
  () => process.exit(0),
  (error) => {
    console.error(error)
    process.exit(1)
  }
)
