import { Button } from "@/components/shared/buttons"

export function SessionNotePdfDownloadLink({
  sessionNoteId,
}: {
  sessionNoteId: string
}) {
  return (
    <Button kind="secondary" href={`/api/session-notes/${sessionNoteId}/pdf`} download>
      Download PDF
    </Button>
  )
}
