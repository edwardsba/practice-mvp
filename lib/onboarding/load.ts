import "server-only"

import { and, desc, eq, inArray, isNotNull } from "drizzle-orm"

import {
  assessmentAccessLinks,
  assessmentDefinitions,
  assessmentInstances,
  assessmentResults,
  claims,
  claimTypes,
  fundingApprovals,
  sessionNotes,
} from "@/db/schema"
import { clientNeedsAgreement, loadLatestAcceptance } from "@/lib/agreement/load"
import { welcomeEmailSentAt } from "@/lib/appointments/first-appointment"
import { todayDateString } from "@/lib/dates/practice-time"
import { db } from "@/lib/db"
import { onboardingOf, type Onboarding, type OnboardingFacts } from "@/lib/onboarding/steps"

/** The intake they completed, or the last one they were sent. */
async function loadIntake(clientId: string, practiceId: string): Promise<OnboardingFacts["intake"]> {
  const rows = await db
    .select({
      submittedAt: assessmentInstances.submittedAt,
      linkEndsAt: assessmentAccessLinks.expiresAt,
      resultId: assessmentResults.assessmentResultId,
    })
    .from(assessmentInstances)
    .innerJoin(
      assessmentDefinitions,
      eq(assessmentDefinitions.assessmentDefinitionId, assessmentInstances.assessmentDefinitionId)
    )
    .leftJoin(
      assessmentAccessLinks,
      eq(assessmentAccessLinks.assessmentInstanceId, assessmentInstances.assessmentInstanceId)
    )
    .leftJoin(
      assessmentResults,
      eq(assessmentResults.assessmentInstanceId, assessmentInstances.assessmentInstanceId)
    )
    .where(
      and(
        eq(assessmentInstances.clientId, clientId),
        eq(assessmentInstances.practiceId, practiceId),
        eq(assessmentDefinitions.assessmentCode, "INTAKE")
      )
    )
    .orderBy(desc(assessmentInstances.assignedAt))
  return rows.find((row) => row.submittedAt) ?? rows[0] ?? null
}

async function loadClaims(clientId: string, practiceId: string): Promise<OnboardingFacts["claims"]> {
  const found = await db
    .select({ claimId: claims.claimId, typeCode: claimTypes.code, endDate: claims.endDate })
    .from(claims)
    .innerJoin(claimTypes, eq(claimTypes.claimTypeId, claims.claimTypeId))
    .where(and(eq(claims.clientId, clientId), eq(claims.practiceId, practiceId), eq(claims.isActive, true)))
  if (found.length === 0) return []
  const approvals = await db
    .select({
      claimId: fundingApprovals.claimId,
      approvalStatus: fundingApprovals.approvalStatus,
      endDate: fundingApprovals.endDate,
    })
    .from(fundingApprovals)
    .where(
      and(
        eq(fundingApprovals.practiceId, practiceId),
        eq(fundingApprovals.isActive, true),
        isNotNull(fundingApprovals.claimId),
        inArray(
          fundingApprovals.claimId,
          found.map((claim) => claim.claimId)
        )
      )
    )
  return found.map((claim) => ({
    ...claim,
    approvals: approvals.filter((approval) => approval.claimId === claim.claimId),
  }))
}

/** The Onboarding card for one client (CP-13), or null when there is nothing left to do. */
export async function loadOnboarding(
  clientId: string,
  practiceId: string
): Promise<(Onboarding & { intakeResultId: string | null; welcomeSent: boolean }) | null> {
  const [intake, clientClaims, welcomeSentAt, needsAgreement, accepted, [note]] = await Promise.all([
    loadIntake(clientId, practiceId),
    loadClaims(clientId, practiceId),
    welcomeEmailSentAt(clientId, practiceId),
    clientNeedsAgreement(clientId, practiceId),
    loadLatestAcceptance(clientId, practiceId),
    db
      .select({ id: sessionNotes.sessionNoteId })
      .from(sessionNotes)
      .where(
        and(
          eq(sessionNotes.clientId, clientId),
          eq(sessionNotes.practiceId, practiceId),
          eq(sessionNotes.isActive, true)
        )
      )
      .limit(1),
  ])
  const onboarding = onboardingOf({
    today: todayDateString(),
    welcomeSentAt,
    hasSessionNote: Boolean(note),
    intake,
    needsAgreement,
    acceptedBefore: Boolean(accepted),
    claims: clientClaims,
  })
  return (
    onboarding && {
      ...onboarding,
      intakeResultId: intake?.submittedAt ? intake.resultId : null,
      welcomeSent: Boolean(welcomeSentAt),
    }
  )
}
