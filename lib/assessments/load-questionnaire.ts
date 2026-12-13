/**
 * Access-link helpers for the client page /q.
 * Full questionnaire payloads load via load-client-questionnaire.ts (AT-14).
 */

import { eq } from "drizzle-orm"

import {
  assessmentAccessLinks,
  assessmentDefinitions,
  assessmentInstances,
} from "@/db/schema"
import { db } from "@/lib/db"

function isLinkUsable(accessStatus: string, expiresAt: Date) {
  if (expiresAt.getTime() <= Date.now()) {
    return false
  }
  return accessStatus === "active"
}

async function findUsableAccessLink(accessLinkId: string) {
  const [accessLink] = await db
    .select()
    .from(assessmentAccessLinks)
    .where(eq(assessmentAccessLinks.assessmentAccessLinkId, accessLinkId))
    .limit(1)

  if (
    !accessLink ||
    !isLinkUsable(accessLink.accessStatus, accessLink.expiresAt)
  ) {
    return null
  }

  return accessLink
}

export async function loadAssessmentCodeForToken(
  accessLinkId: string,
  scope?: { practiceId: string; clientId: string }
): Promise<{ ok: true; assessmentCode: string } | { ok: false }> {
  const accessLink = await findUsableAccessLink(accessLinkId)
  if (!accessLink) return { ok: false }
  if (
    scope &&
    (accessLink.practiceId !== scope.practiceId ||
      accessLink.clientId !== scope.clientId)
  ) {
    return { ok: false }
  }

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
