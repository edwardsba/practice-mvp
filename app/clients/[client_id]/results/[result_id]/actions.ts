"use server"

import { and, eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"

import {
  assessmentDefinitions,
  assessmentInstances,
  assessmentResults,
  auditEvents,
} from "@/db/schema"
import {
  IMPORTED_DATE_SAVE_FAILED_MESSAGE,
  IMPORTED_DATE_SIGNED_OUT_MESSAGE,
  validateImportedAssessmentDate,
} from "@/lib/assessments/imported-date"
import { getPractitionerContext, requirePractitionerContext } from "@/lib/auth"
import {
  formatDateForInput,
  practiceLocalToUtc,
} from "@/lib/dates/practice-time"
import { db } from "@/lib/db"

export type MarkReviewedState = {
  error?: string
  success?: boolean
}

export async function markResultAsReviewed(
  clientId: string,
  resultId: string,
  _prevState: MarkReviewedState,
  _formData: FormData
): Promise<MarkReviewedState> {
  const context = await requirePractitionerContext()

  const [result] = await db
    .select({
      assessmentResultId: assessmentResults.assessmentResultId,
      status: assessmentResults.status,
    })
    .from(assessmentResults)
    .where(
      and(
        eq(assessmentResults.assessmentResultId, resultId),
        eq(assessmentResults.clientId, clientId),
        eq(assessmentResults.practiceId, context.practiceId)
      )
    )
    .limit(1)

  if (!result) {
    return { error: "Result not found." }
  }

  if (result.status === "reviewed") {
    return { success: true }
  }

  await db
    .update(assessmentResults)
    .set({ status: "reviewed" })
    .where(eq(assessmentResults.assessmentResultId, resultId))

  await db.insert(auditEvents).values({
    practiceId: context.practiceId,
    userId: context.userId,
    clientId,
    eventType: "assessment_result.reviewed",
    entityType: "assessment_result",
    entityId: resultId,
  })

  revalidatePath(`/clients/${clientId}/results/${resultId}`)
  revalidatePath(`/clients/${clientId}`)

  return { success: true }
}

export type UpdateImportedDateState = {
  error?: string
  success?: boolean
}

function assessmentDateFromInput(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null
  const [year, month, day] = dateStr.split("-").map(Number)
  return practiceLocalToUtc(new Date(year, month - 1, day, 12, 0, 0, 0))
}

/**
 * Imported results only (AT-17): correct assessment_results.assessment_date.
 * Answers are never changed. Audited without clinical content (PV-1, PV-6).
 */
export async function updateImportedResultDate(
  clientId: string,
  resultId: string,
  nextDate: string
): Promise<UpdateImportedDateState> {
  const context = await getPractitionerContext()
  if (!context) {
    return { error: IMPORTED_DATE_SIGNED_OUT_MESSAGE }
  }

  const validationError = validateImportedAssessmentDate(nextDate)
  if (validationError) {
    return { error: validationError }
  }

  const nextAssessmentDate = assessmentDateFromInput(nextDate)
  if (!nextAssessmentDate) {
    return { error: "Enter a valid date." }
  }

  try {
    const [row] = await db
      .select({
        assessmentResultId: assessmentResults.assessmentResultId,
        assessmentDate: assessmentResults.assessmentDate,
        template: assessmentDefinitions.template,
      })
      .from(assessmentResults)
      .innerJoin(
        assessmentInstances,
        eq(
          assessmentResults.assessmentInstanceId,
          assessmentInstances.assessmentInstanceId
        )
      )
      .innerJoin(
        assessmentDefinitions,
        eq(
          assessmentInstances.assessmentDefinitionId,
          assessmentDefinitions.assessmentDefinitionId
        )
      )
      .where(
        and(
          eq(assessmentResults.assessmentResultId, resultId),
          eq(assessmentResults.clientId, clientId),
          eq(assessmentResults.practiceId, context.practiceId)
        )
      )
      .limit(1)

    if (!row || row.template !== "imported") {
      return { error: IMPORTED_DATE_SAVE_FAILED_MESSAGE }
    }

    const oldDate = formatDateForInput(
      row.assessmentDate instanceof Date
        ? row.assessmentDate.toISOString()
        : String(row.assessmentDate)
    )

    await db
      .update(assessmentResults)
      .set({
        assessmentDate: nextAssessmentDate,
      })
      .where(
        and(
          eq(assessmentResults.assessmentResultId, resultId),
          eq(assessmentResults.practiceId, context.practiceId)
        )
      )

    await db.insert(auditEvents).values({
      practiceId: context.practiceId,
      userId: context.userId,
      clientId,
      eventType: "assessment_result.date_corrected",
      entityType: "assessment_result",
      entityId: resultId,
      actorMetadataJson: {
        assessmentResultId: resultId,
        oldDate,
        newDate: nextDate,
      },
    })

    revalidatePath(`/clients/${clientId}/results/${resultId}`)
    revalidatePath(`/clients/${clientId}`)

    return { success: true }
  } catch {
    return { error: IMPORTED_DATE_SAVE_FAILED_MESSAGE }
  }
}
