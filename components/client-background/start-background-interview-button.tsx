import { Button, ButtonRow } from "@/components/shared/buttons"
import { BACKGROUND_INTERVIEW_START_CODE } from "@/lib/assessments/start-list"

/**
 * Primary action in the Client Background page header (PG-5, IV-10, AS-7).
 * Always reads "Start background interview" and opens the shared Start assessment
 * page with the Background interview pre-selected.
 */
export function StartBackgroundInterviewButton({
  clientId,
}: {
  clientId: string
  inProgress?: boolean
}) {
  return (
    <ButtonRow
      main={
        <Button kind="main" href={`/clients/${clientId}/assessments/start?preselect=${BACKGROUND_INTERVIEW_START_CODE}`}>
          Start background interview
        </Button>
      }
    />
  )
}
