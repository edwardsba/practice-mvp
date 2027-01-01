/**
 * What is saved shows in the panel and on the page under it, and the page stays where it
 * is when a panel closes (PN-2).
 */

import { router, show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"

async function main() {
  const { ShownAgain, usePageMove } = await import("@/components/shared/leaving")
  const calls: string[] = []
  router.refresh = () => void calls.push("page")
  router.replace = (href, options) => void calls.push(`${href} ${options?.scroll}`)

  function Buttons() {
    const move = usePageMove()
    return (
      <>
        <button id="save" onClick={() => move.refresh()} />
        <button id="close" onClick={() => void move.closePanel("/clients/c1")} />
      </>
    )
  }
  const press = async (id: string) => {
    await tap(document.getElementById(id)!)
    await new Promise((resolve) => setTimeout(resolve, 20))
    return calls.splice(0)
  }

  let close = await show(<Buttons />)
  assert.deepEqual(await press("save"), ["page"])
  assert.deepEqual(await press("close"), ["/clients/c1 false", "page"], "the router is told first, and doesn't scroll")
  await close()

  close = await show(
    <ShownAgain ask={() => calls.push("background")}>
      <ShownAgain ask={() => calls.push("details")}>
        <Buttons />
      </ShownAgain>
    </ShownAgain>
  )
  assert.deepEqual(await press("save"), ["details", "background", "page"])
  await close()
  console.log("refresh.dom.selftest.tsx: ok")
}

void main().then(() => process.exit(0), (error) => {
  console.error(error)
  process.exit(1)
})
