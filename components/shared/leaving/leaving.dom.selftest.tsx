/* eslint-disable @next/next/no-html-link-for-pages -- the plain links are what is tested */
/**
 * Leaving with something unsaved (FM-17, GU-10): the real question, over the real
 * form, panel and full-size view. Nothing is sent or saved.
 */

import { count, find, settle, show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"

import { newDocumentPage } from "@/lib/documents/kinds"
import Module from "node:module"

const went: string[] = []
type Load = (request: string, ...rest: unknown[]) => unknown
const loader = Module as unknown as { _load: Load }
const load = loader._load
const router = {
  push: (href: string) => went.push(`push ${href}`),
  replace: (href: string) => went.push(`replace ${href}`),
  refresh() {},
  prefetch() {},
}
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  if (request === "next/navigation") {
    return { useRouter: () => router, usePathname: () => "/", useSearchParams: () => new URLSearchParams(), useParams: () => ({}) }
  }
  return load.call(this, request, ...rest)
}

/** Waits for something the app does on a short timer, however busy the machine is. */
async function until(done: () => boolean) {
  for (let tries = 0; tries < 100 && !done(); tries += 1) await pause()
}

async function pause(ms = 30) {
  const { act } = await import("react")
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms))
  })
}

async function type(selector: string, words: string) {
  const { act } = await import("react")
  const box = document.querySelector(selector) as HTMLInputElement
  assert.ok(box, selector)
  await act(async () => {
    box.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }))
    const proto = box instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(box, words)
    box.dispatchEvent(new Event("input", { bubbles: true }))
  })
  await pause()
}

const asking = () => (document.body.textContent ?? "").includes("Discard changes?")

async function main() {
  const { LeaveQuestion, usePageMove, useUnsaved } = await import("@/components/shared/leaving")
  const { letUnsavedGo } = await import("@/components/shared/leaving/unsaved")
  const { SaveForm } = await import("@/components/shared/save-form")
  const { SidePanel } = await import("@/components/shared/side-panel")
  const { SessionNotesEditor } = await import("@/components/session-notes/session-notes-editor")
  const { Button, ButtonRow } = await import("@/components/shared/buttons")

  const page = (
    <>
      <LeaveQuestion />
      <a href="/clients">Clients</a>
      <a href="#part">Part</a>
      <a href="/clients" target="_blank" rel="noreferrer">
        New tab
      </a>
      <a href="/api/documents/report/1/pdf" download>
        Download
      </a>
      <SaveForm action={async () => {}}>
        <input name="name" defaultValue="Ada" />
        <ButtonRow
          main={<Button kind="main" type="submit">Save</Button>}
          secondary={<Button kind="secondary" type="button">Cancel</Button>}
        />
      </SaveForm>
    </>
  )

  // Nothing typed: the link just works.
  let close = await show(page)
  await tap(find("link", "Clients"))
  await pause()
  assert.equal(asking(), false, "nothing to ask about")

  // Typed, then put back: still nothing to lose.
  await type("input[name=name]", "Ada B")
  await type("input[name=name]", "Ada")
  await tap(find("link", "Clients"))
  await pause()
  assert.equal(asking(), false, "the words are the same again")

  // Typed: a link asks. Keep editing stays, with the words.
  await type("input[name=name]", "Bea")
  for (const quiet of ["Part", "New tab", "Download"]) {
    await tap(find("link", quiet))
    await pause()
    assert.equal(asking(), false, `${quiet} doesn't leave the page`)
  }
  await tap(find("link", "Clients"))
  await pause()
  assert.equal(asking(), true)
  assert.deepEqual(went, [])
  await tap(find("button", "Keep editing"))
  await pause()
  assert.equal(asking(), false)
  assert.equal((document.querySelector("input[name=name]") as HTMLInputElement).value, "Bea")

  // Back from a part of the page only goes back up the page.
  window.history.back()
  await pause()
  assert.equal(asking(), false)

  // The browser's Back asks too, and Keep editing guards it again.
  for (const time of [1, 2]) {
    window.history.back()
    await pause()
    assert.equal(asking(), true, `Back asks, time ${time}`)
    await tap(find("button", "Keep editing"))
    await pause()
    assert.equal(asking(), false)
  }

  // Closing the tab.
  const closing = new Event("beforeunload", { cancelable: true })
  window.dispatchEvent(closing)
  assert.equal(closing.defaultPrevented, true)

  // Discard goes where the link went, once. The spare history entry is replaced.
  await tap(find("link", "Clients"))
  await pause()
  await tap(find("button", "Discard"))
  await pause()
  assert.deepEqual(went, ["replace /clients"])
  assert.equal(asking(), false)
  // Until something is typed again, it's let go of.
  await tap(find("link", "Clients"))
  await pause()
  assert.equal(asking(), false)
  await type("input[name=name]", "Cy")
  await tap(find("link", "Clients"))
  await pause()
  assert.equal(asking(), true, "typing again counts again")
  await tap(find("button", "Keep editing"))
  await close()
  assert.equal(went.length, 1)
  await pause()

  // Discard on the browser's Back goes back once more, and doesn't ask again.
  close = await show(page)
  await type("input[name=name]", "Dee")
  let backs = 0
  const realBack = window.history.back.bind(window.history)
  window.history.back()
  await pause()
  assert.equal(asking(), true)
  window.history.back = () => {
    backs += 1
  }
  await tap(find("button", "Discard"))
  await pause()
  assert.equal(backs, 1)
  assert.equal(asking(), false)
  // Here Back leads nowhere, so a moment later the page's own way out is used instead.
  await until(() => went.some((move) => move === "replace /dashboard"))
  assert.equal(went.filter((move) => move === "replace /dashboard").length, 1)
  window.history.back = realBack
  await close()

  // A side panel that has changes: leaving the page asks, and the form in it doesn't count twice.
  const panel = (dirty: boolean) => (
    <>
      <LeaveQuestion />
      <SidePanel title="Contact" onDismiss={() => {}} dirty={dirty}>
        <a href="/clients">Clients</a>
        <SaveForm action={async () => {}}>
          <input name="name" defaultValue="Ada" />
          <ButtonRow main={<Button kind="main" type="submit">Save</Button>} />
        </SaveForm>
      </SidePanel>
    </>
  )
  close = await show(panel(false))
  await type("input[name=name]", "Bea")
  await tap(find("link", "Clients"))
  await pause()
  assert.equal(asking(), false, "the panel says what has changed")
  await close()
  close = await show(panel(true))
  await tap(find("link", "Clients"))
  await pause()
  assert.equal(asking(), true)
  await tap(find("button", "Keep editing"))
  await close()

  // After a save the app writes over the history entry. Typing again adds no second one,
  // so one Back is still enough.
  close = await show(page)
  await type("input[name=name]", "Eve")
  const entries = window.history.length
  for (const words of ["Eve B", "Eve C", "Eve D"]) {
    window.history.replaceState({ writtenOver: true }, "")
    await type("input[name=name]", words)
  }
  assert.equal(window.history.length, entries, "one spare entry, however many saves")
  window.history.back()
  await pause()
  assert.equal(asking(), true)
  await tap(find("button", "Keep editing"))
  await close()

  // A row of a list on a computer, and a menu entry, open a page from code. They ask too.
  went.length = 0
  function Opens() {
    const move = usePageMove()
    return (
      <>
        <button onClick={() => move.ask("/results")}>Result</button>
        <button onClick={() => move.saved("/saved")}>Saved</button>
      </>
    )
  }
  close = await show(
    <>
      {page}
      <Opens />
    </>
  )
  await tap(find("button", "Result"))
  await until(() => went.length > 0)
  assert.match(went.splice(0).join(), /^\w+ \/results$/, "nothing to ask about")
  await type("input[name=name]", "Flo")
  await tap(find("button", "Result"))
  await pause()
  assert.equal(asking(), true)
  assert.deepEqual(went, [])
  await tap(find("button", "Keep editing"))
  await pause()
  await tap(find("button", "Saved"))
  await until(() => went.length > 0)
  assert.equal(asking(), false)
  assert.match(went.splice(0).join(), /^\w+ \/saved$/)
  await close()

  // Something kept elsewhere is let go of on purpose.
  function Draft() {
    useUnsaved(true)
    return <button onClick={letUnsavedGo}>Kept</button>
  }
  close = await show(
    <>
      <LeaveQuestion />
      <a href="/clients">Clients</a>
      <Draft />
    </>
  )
  await tap(find("button", "Kept"))
  await tap(find("link", "Clients"))
  await pause()
  assert.equal(asking(), false)
  await close()

  // A draft that saves itself is saved on the way out, and nobody is asked. If it can't be, they are.
  let saves = 0
  let works = true
  function SavesItself() {
    useUnsaved(true, async () => {
      saves += 1
      return works
    })
    return null
  }
  const leaves = (
    <>
      <LeaveQuestion />
      <a href="/clients">Clients</a>
      <SavesItself />
    </>
  )
  went.length = 0
  close = await show(leaves)
  await tap(find("link", "Clients"))
  await pause()
  assert.equal(saves, 1)
  assert.equal(asking(), false)
  assert.match(went.splice(0).join(), /\/clients$/)
  await close()
  works = false
  close = await show(leaves)
  await tap(find("link", "Clients"))
  await pause()
  assert.equal(asking(), true, "it couldn't be saved, so it asks")
  assert.equal(went.length, 0)
  await tap(find("button", "Keep editing"))
  await close()
  // One that saves itself beside one that doesn't: asked, and nothing is half saved.
  works = true
  saves = 0
  close = await show(
    <>
      {leaves}
      <Draft />
    </>
  )
  await tap(find("link", "Clients"))
  await pause()
  assert.equal(asking(), true)
  assert.equal(saves, 0)
  await tap(find("button", "Keep editing"))
  await close()

  // Full screen locks with the box while the first save moves the page (DOC.1's last gap).
  const notePage = { ...newDocumentPage("session_note", { id: "n1", clientId: "c1" }) }
  const editor = (locked: boolean) => (
    <SessionNotesEditor page={notePage} notes="Words" onNotesChange={() => {}} readOnly={false} locked={locked} />
  )
  close = await show(editor(true))
  assert.ok(document.querySelector("textarea")!.matches(":disabled"))
  await tap(find("button", "Full screen"))
  await settle()
  assert.equal(count("dialog"), 1)
  assert.ok(document.querySelector("#session-notes-expanded")!.matches(":disabled"), "Full screen is locked too")
  await close()
  close = await show(editor(false))
  await tap(find("button", "Full screen"))
  assert.equal(document.querySelector("#session-notes-expanded")!.matches(":disabled"), false)
  await close()

  console.log("leaving.dom.selftest.tsx: ok")
  process.exit(0)
}

void main()
