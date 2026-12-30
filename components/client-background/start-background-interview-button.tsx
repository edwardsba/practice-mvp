import { Button, ButtonRow } from "@/components/shared/buttons"
import { BACKGROUND_INTERVIEW_START_CODE } from "@/lib/assessments/start-list"
import { addAssessmentHref } from "@/lib/navigation/panel-url"

/**
 * Primary action in the Client Background page header (PG-5, IV-10, AS-7).
 * Always reads "Start background interview" and opens Add assessment with the
 * Background interview ticked.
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
        <Button kind="main" href={addAssessmentHref(`/clients/${clientId}/background`, clientId, { preselect: BACKGROUND_INTERVIEW_START_CODE })}>
          Start background interview
        </Button>
      }
    />
  )
}
