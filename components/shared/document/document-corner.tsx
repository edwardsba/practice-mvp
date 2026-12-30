import { CardEditLink } from "@/components/shared/card-corner"
import { DocumentPreview } from "@/components/shared/document/document-preview"
import { DetailLine } from "@/components/shared/details"
import {
  DOCUMENT_STATUS_CONFIG,
  documentEditHref,
  isWrittenWhereRead,
  type DocumentPage,
  type DocumentSend,
} from "@/lib/documents/kinds"
import { StatusBadge } from "@/components/ui/status-badge"

/** Edit and Preview PDF, side by side in the corner of a document's first card (DP-11). */
export function DocumentCorner({
  page,
  send,
}: {
  page: DocumentPage
  send?: DocumentSend | null
}) {
  return (
    <>
      <EditDocument page={page} />
      <DocumentPreview place="corner" page={page} send={send} />
    </>
  )
}

/** A replaced version is only read. A draft written where it's read is already open to write. */
function EditDocument({ page }: { page: DocumentPage }) {
  const { kind, id, clientId, status } = page
  if (status === "replaced" || (status === "draft" && isWrittenWhereRead(kind))) return null
  // One draft at a time: Edit opens it when there is one.
  return <CardEditLink href={documentEditHref(kind, clientId, page.draftId ?? id)} />
}

/** The chip beside the title. */
export function DocumentBadge({ page }: { page: DocumentPage }) {
  return <StatusBadge status={page.status} statusMap={DOCUMENT_STATUS_CONFIG} />
}

/** Who has this version, as a line in the document's first card. */
export function DocumentSentLine({ page }: { page: DocumentPage }) {
  if (!page.sent) return null
  return <DetailLine label="Email" value={page.sent} />
}
