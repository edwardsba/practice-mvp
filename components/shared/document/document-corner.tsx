import { CardEditButton, CardEditLink } from "@/components/shared/card-corner"
import {
  DocumentPreview,
  type DocumentSend,
} from "@/components/shared/document/document-preview"
import { DetailLine } from "@/components/shared/details"
import { editAsNewVersion } from "@/lib/documents/actions"
import { DOCUMENT_STATUS_CONFIG, documentHref, type DocumentPage } from "@/lib/documents/kinds"
import { StatusBadge } from "@/components/ui/status-badge"

/** Edit and Preview PDF, side by side in the corner of a document's first card (DP-11). */
export function DocumentCorner({
  page,
  send,
  sendBlocked,
}: {
  page: DocumentPage
  send?: DocumentSend
  sendBlocked?: string | null
}) {
  return (
    <>
      <EditDocument page={page} />
      <DocumentPreview place="corner" page={page} send={send} sendBlocked={sendBlocked} />
    </>
  )
}

/** A replaced version is only read. A note and a SAGE-SR report are written where they're read. */
function EditDocument({ page }: { page: DocumentPage }) {
  const { kind, id, clientId, status } = page
  if (status === "replaced") return null
  if (kind === "session_note" || kind === "sage_sr_report") {
    return status === "draft" ? null : (
      <form action={editAsNewVersion.bind(null, kind, id)}>
        <CardEditButton type="submit" />
      </form>
    )
  }
  return <CardEditLink href={`${documentHref(kind, clientId, id)}/edit`} />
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
