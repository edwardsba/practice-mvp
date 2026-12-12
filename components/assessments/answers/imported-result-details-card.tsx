"use client"

import { AssessmentDetailsCard } from "@/components/assessments/form/assessment-details-card"
import { updateImportedResultDate } from "@/app/clients/[client_id]/results/[result_id]/actions"

/**
 * Imported results (AT-17): tappable details card that corrects assessment_date only.
 */
export function ImportedResultDetailsCard({
  clientId,
  resultId,
  clientName,
  assessmentDate,
  completedByLabel,
}: {
  clientId: string
  resultId: string
  clientName: string
  /** yyyy-MM-dd */
  assessmentDate: string
  completedByLabel: string
}) {
  return (
    <AssessmentDetailsCard
      clientName={clientName}
      assessmentDate={assessmentDate}
      completedByLabel={completedByLabel}
      dateFieldLabel="Date completed"
      onSaveDateAsync={async (next) => {
        return updateImportedResultDate(clientId, resultId, next)
      }}
    />
  )
}
