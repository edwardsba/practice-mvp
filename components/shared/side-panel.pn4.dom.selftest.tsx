/**
 * PN.4 taps: a closed pop-up adds no space, and a wrapped form row sits in the footer.
 */

import { find, show, tap } from "@/lib/testing/real-dom"

if (typeof globalThis.requestAnimationFrame !== "function") {
  globalThis.requestAnimationFrame = (callback: FrameRequestCallback) =>
    setTimeout(() => callback(Date.now()), 0) as unknown as number
}
if (typeof window.scrollTo !== "function") {
  window.scrollTo = () => {}
}

import assert from "node:assert/strict"

async function wait() {
  await new Promise((resolve) => setTimeout(resolve, 40))
}

async function main() {
  const { ConfirmDialog } = await import("@/components/ui/confirm-dialog")
  const { SidePanel } = await import("@/components/shared/side-panel")
  const { Button, ButtonRow } = await import("@/components/shared/buttons")
  const { TextField } = await import("@/components/shared/fields")

  const close = await show(
    <div className="space-y-6" data-space-stack="">
      <p data-before="">Before</p>
      <ConfirmDialog
        open={false}
        onOpenChange={() => {}}
        title="Discard changes?"
        confirmLabel="Discard"
        onConfirm={() => {}}
      />
    </div>,
  )
  const stack = document.querySelector<HTMLElement>("[data-space-stack]")
  assert.ok(stack)
  const kids = [...stack.children]
  assert.equal(kids.length, 1, "a closed pop-up adds no element to the page")
  const before = document.querySelector<HTMLElement>("[data-before]")
  assert.ok(before)
  const gap = stack.getBoundingClientRect().bottom - before.getBoundingClientRect().bottom
  assert.equal(gap, 0, "a closed ConfirmDialog adds 0 px")
  await close()

  const closePanel = await show(
    <SidePanel title="Wrapped" onDismiss={() => {}}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
        }}
      >
        <div>
          <TextField id="wrapped-name" label="Name" value="Ann" onChange={() => {}} />
          <ButtonRow
            main={
              <Button kind="main" type="submit">
                Save
              </Button>
            }
            secondary={
              <Button kind="secondary" type="button">
                Cancel
              </Button>
            }
          />
        </div>
      </form>
    </SidePanel>,
  )
  await wait()
  const footer = document.querySelector<HTMLElement>("[data-panel-footer]")
  assert.ok(footer, "panel footer is drawn")
  const footerWords = [...footer.querySelectorAll("button")].map((button) => button.textContent?.trim())
  assert.ok(footerWords.includes("Save") && footerWords.includes("Cancel"), "wrapped form row is in the footer")
  const body = document.querySelector<HTMLElement>("[data-panel-body]")
  assert.ok(body)
  assert.equal(
    [...body.querySelectorAll("button")].some((button) => button.textContent?.trim() === "Save"),
    false,
    "Save is not left in the body",
  )
  await tap(find("button", "Cancel"))
  await closePanel()
  console.log("side-panel.pn4.dom.selftest.tsx: ok")
}

void main()
