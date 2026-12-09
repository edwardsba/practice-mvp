/**
 * Token helpers for /q/[token] routing.
 * Full questionnaire payloads load via load-client-questionnaire.ts (AT-14).
 */

import { eq } from "drizzle-orm"

import {
  assessmentAccessLinks,
  assessmentDefinitions,
  assessmentInstances,
} from "@/db/schema"
import { hashAssessmentToken } from "@/lib/assessments/token"
import { db } from "@/lib/db"

function isLinkUsable(
  accessStatus: string,
  expiresAt: Date,
  allowSubmitted = false
) {
  if (expiresAt.getTime() <= Date.now()) {
    return false
  }

  if (accessStatus === "active") {
    return true
  }

  return allowSubmitted && accessStatus === "submitted"
}

async function findUsableAccessLink(
  rawToken: string,
  loadOptions?: { allowSubmitted?: boolean }
) {
  const tokenHash = hashAssessmentToken(rawToken)

  const [accessLink] = await db
    .select()
    .from(assessmentAccessLinks)
    .where(eq(assessmentAccessLinks.tokenHash, tokenHash))
    .limit(1)

  if (
    !accessLink ||
    !isLinkUsable(
      accessLink.accessStatus,
      accessLink.expiresAt,
      loadOptions?.allowSubmitted
    )
  ) {
    return null
  }

  return accessLink
}

export async function loadAssessmentCodeForToken(
  rawToken: string,
  loadOptions?: { allowSubmitted?: boolean }
): Promise<{ ok: true; assessmentCode: string } | { ok: false }> {
  const accessLink = await findUsableAccessLink(rawToken, loadOptions)
  if (!accessLink) return { ok: false }

  const [instance] = await db
    .select({
      assessmentDefinitionId: assessmentInstances.assessmentDefinitionId,
    })
    .from(assessmentInstances)
    .where(
      eq(
        assessmentInstances.assessmentInstanceId,
        accessLink.assessmentInstanceId
      )
    )
    .limit(1)

  if (!instance) return { ok: false }

  const [definition] = await db
    .select({ assessmentCode: assessmentDefinitions.assessmentCode })
    .from(assessmentDefinitions)
    .where(
      eq(
        assessmentDefinitions.assessmentDefinitionId,
        instance.assessmentDefinitionId
      )
    )
    .limit(1)

  if (!definition) return { ok: false }

  return { ok: true, assessmentCode: definition.assessmentCode }
}
