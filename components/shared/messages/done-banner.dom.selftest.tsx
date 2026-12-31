/** The banner that says it's done (MS-7): shows, waits, closes, and replaces the one before. */

import { find, show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"
import { act } from "react"

import { DONE_BANNER_MS, DoneBanner, showDone } from "@/components/shared/messages/done-banner"

type Timer = { run: () => void; ms: number }
const timers = new Map<number, Timer>()
let next = 0
window.setTimeout = ((run: () => void, ms: number) => {
  timers.set(++next, { run, ms })
  return next
}) as unknown as typeof window.setTimeout
window.clearTimeout = ((id: number) => void timers.delete(id)) as unknown as typeof window.clearTimeout

const waiting = () => [...timers.values()].filter((timer) => timer.ms === DONE_BANNER_MS)
const words = () => document.querySelector('[role="status"]')!.textContent

async function main() {
  const close = await show(<DoneBanner />)
  assert.equal(words(), "", "the place is there for a screen reader before anything is said")

  await act(async () => showDone("Email sent to alex@example.test."))
  assert.equal(words(), "Email sent to alex@example.test.")
  assert.equal(document.querySelectorAll('[role="alert"]').length, 0)
  assert.equal(waiting().length, 1)
  await act(async () => waiting()[0]!.run())
  assert.equal(words(), "", "goes by itself")

  await act(async () => showDone("First."))
  await act(async () => showDone("Second."))
  assert.equal(words(), "Second.")
  assert.equal(waiting().length, 1, "a new one starts its own 6 seconds")

  const button = find("button", "Close message")
  await act(async () => button.focus())
  assert.equal(waiting().length, 0, "waits while the keyboard is on it")
  await tap(button)
  assert.equal(words(), "", "× closes it")

  await act(async () => showDone("Third."))
  assert.equal(waiting().length, 1, "one after × still goes by itself")
  await close()
  console.log("done-banner.dom.selftest.tsx: ok")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
