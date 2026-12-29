/**
 * Finalising always leads to the document's own page, which opens the preview
 * (DP-10). Nothing is left for the preview that was open to do, because by then
 * the page it was on may have changed.
 */
const PARAM = "next"
const PREVIEW = "preview"

export function previewHref(documentPath: string): string {
  return `${documentPath}?${PARAM}=${PREVIEW}`
}

/** The address without the request, so a reload doesn't ask again. Null when it doesn't ask. */
export function readPreviewRequest(href: string): string | null {
  const url = new URL(href)
  if (url.searchParams.get(PARAM) !== PREVIEW) return null
  url.searchParams.delete(PARAM)
  return `${url.pathname}${url.search}${url.hash}`
}
