/**
 * What to do once a document is saved (DP-10): show it, download its PDF, or open
 * its send panel. The save always leads to the saved document's own page, which
 * does the rest. Nothing is left for the form to do, because by then the page it
 * was on may be gone.
 */
export type AfterSave = "open" | "download" | "send"

const PARAM = "next"

export function afterSaveHref(documentPath: string, next: AfterSave): string {
  return next === "open" ? documentPath : `${documentPath}?${PARAM}=${next}`
}

/** What the address asks for, and the address without it, so a reload doesn't ask again. */
export function readAfterSave(href: string): { next: AfterSave; clean: string } | null {
  const url = new URL(href)
  const next = url.searchParams.get(PARAM)
  if (next !== "download" && next !== "send") return null
  url.searchParams.delete(PARAM)
  return { next, clean: `${url.pathname}${url.search}${url.hash}` }
}
