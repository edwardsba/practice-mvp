/**
 * A real page in memory, for selftests only (GU-10). It draws the app's own
 * components and presses their buttons. No browser, network or sign-in.
 * Import this file before anything else.
 */

import Module from "node:module"

import { JSDOM } from "jsdom"
import type { ReactNode } from "react"

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" })
const page = dom.window as unknown as Window & typeof globalThis

class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Object.assign(page, {
  ResizeObserver: NoopObserver,
  IntersectionObserver: NoopObserver,
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  scrollTo() {},
  PointerEvent: page.MouseEvent,
})
Object.assign(page.HTMLElement.prototype, {
  scrollIntoView() {},
  hasPointerCapture: () => false,
  releasePointerCapture() {},
})

// A browser never focuses anything inside an inert element; jsdom would.
const focus = page.HTMLElement.prototype.focus
page.HTMLElement.prototype.focus = function (this: HTMLElement, options?: FocusOptions) {
  if (this.closest("[inert]")) return
  focus.call(this, options)
}
for (const name of Object.getOwnPropertyNames(page)) {
  if (name in globalThis) continue
  Object.defineProperty(globalThis, name, { configurable: true, get: () => (page as never)[name] })
}
for (const name of ["window", "self", "document", "Event", "CustomEvent", "MouseEvent", "KeyboardEvent", "EventTarget", "navigator"]) {
  Object.defineProperty(globalThis, name, { configurable: true, value: name === "window" || name === "self" ? page : (page as never)[name] })
}
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

// Next returns the same objects on every render; hooks list them as effect dependencies.
export const router = { push() {}, refresh() {}, replace: (() => {}) as (href: string, options?: { scroll?: boolean }) => void, prefetch() {} }
const searchParams = new URLSearchParams()
const params = {}
let pathname = "/"

/** The page a test is on. */
export function onPage(next: string) {
  pathname = next
}

type Load = (request: string, ...rest: unknown[]) => unknown
const loader = Module as unknown as { _load: Load }
const load = loader._load
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  if (request === "server-only") return {}
  if (request === "next/navigation") {
    return {
      useRouter: () => router,
      usePathname: () => pathname,
      useSearchParams: () => searchParams,
      useParams: () => params,
    }
  }
  return load.call(this, request, ...rest)
}

/** Draw something. Returns a function that takes it away again. */
export async function show(node: ReactNode) {
  const { act } = await import("react")
  const { createRoot } = await import("react-dom/client")
  const host = page.document.createElement("div")
  page.document.body.append(host)
  const root = createRoot(host)
  await act(async () => root.render(node))
  return async () => {
    await act(async () => root.unmount())
    host.remove()
  }
}

/** The one thing on the page with this role and name. Fails if there isn't exactly one. */
export function find(role: "button" | "link" | "menuitem" | "menu" | "dialog", name?: string) {
  const tags = { button: "button,[role=button]", link: "a[href]:not([role])", menuitem: "[role=menuitem]", menu: "[role=menu]", dialog: "[role=dialog]" }
  const found = [...page.document.querySelectorAll<HTMLElement>(tags[role])].filter(
    (el) => name === undefined || (el.getAttribute("aria-label") ?? el.textContent?.trim()) === name
  )
  if (found.length !== 1) throw new Error(`Selftest: ${found.length} of ${role} "${name ?? ""}"`)
  return found[0]
}

export function count(role: Parameters<typeof find>[0]) {
  try {
    find(role)
    return 1
  } catch (error) {
    return Number(/(\d+) of/.exec((error as Error).message)?.[1] ?? 0)
  }
}

/** The list view drawn for a phone or a wide screen. */
export function listView(kind: "slim" | "cards" | "table") {
  const found = page.document.querySelector<HTMLElement>(`[data-record-list="${kind}"]`)
  if (!found) throw new Error(`Selftest: no ${kind} list`)
  return found
}

function fire(element: HTMLElement, types: string[]) {
  for (const type of types) {
    const detail = type.startsWith("pointer") ? 0 : 1
    element.dispatchEvent(new page.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, detail }))
  }
}

/** Tap it the way a finger does. `hold` keeps the finger down that many milliseconds first. */
export async function tap(element: HTMLElement, options: { hold?: number } = {}) {
  const { act } = await import("react")
  await act(async () => fire(element, ["pointerdown", "mousedown"]))
  if (options.hold) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, options.hold))
    })
  }
  await act(async () => fire(element, ["pointerup", "mouseup", "click"]))
  await settle()
}

/** Let everything the last step started finish: React's work, microtasks and zero-delay timers. */
export async function settle() {
  const { act } = await import("react")
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

/** Put a finger down and drag: the browser turns it into a scroll and cancels the tap. */
export async function drag(element: HTMLElement) {
  const { act } = await import("react")
  await act(async () => fire(element, ["pointerdown", "pointermove", "pointercancel"]))
}
