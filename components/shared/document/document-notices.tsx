import { ValueLink } from "@/components/shared/details"
import { Notice } from "@/components/shared/messages"
import { DOCUMENT_NAMES, documentHref, type DocumentPage } from "@/lib/documents/kinds"
import {
  documentDraftInProgress,
  documentReplaced,
  documentStillCurrent,
  documentUpdateNeeded,
  savesAsDraft,
} from "@/lib/ui/message-words"

/** Says where this version stands, above a document's cards (DP-11). At most one line. */
export function DocumentNotices({
  page,
  writing = false,
}: {
  page: DocumentPage
  /** Being edited where it's read. */
  writing?: boolean
}) {
  const { kind, clientId, status, current, draftId, changes, replacedOn } = page
  const open = (id: string, words: string) => (
    <ValueLink href={documentHref(kind, clientId, id)}>{words}</ValueLink>
  )

  if (status === "draft") {
    return current ? (
      <Notice tone="attention">
        {documentStillCurrent(DOCUMENT_NAMES[kind], current.versionNumber)}{" "}
        {open(current.id, `Open version ${current.versionNumber}`)}
      </Notice>
    ) : null
  }
  if (writing) return <Notice tone="attention">{savesAsDraft(page.versionNumber)}</Notice>
  if (status === "replaced") {
    return (
      <Notice tone="attention">
        {documentReplaced(replacedOn)}{" "}
        {current ? open(current.id, `Open version ${current.versionNumber}`) : null}
      </Notice>
    )
  }
  if (draftId) {
    return (
      <Notice tone="attention">
        {documentDraftInProgress()} {open(draftId, "Open the draft")}
      </Notice>
    )
  }
  if (changes.length === 0) return null
  return <Notice tone="attention" heading={documentUpdateNeeded()} items={changes} />
}
