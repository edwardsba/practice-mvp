import { and, desc, eq } from "drizzle-orm"

import {
  agreementAcceptances,
  agreementVersions,
} from "@/db/schema"
import type { AgreementBlock } from "@/lib/agreement/types"
import { db } from "@/lib/db"

export type CurrentAgreementVersion = {
  agreementVersionId: string
  versionNumber: number
  title: string
  bodyJson: AgreementBlock[]
  bodySha256: string
  isDraft: boolean
}

export type LatestAcceptance = {
  agreementAcceptanceId: string
  agreementVersionId: string
  versionNumber: number
  acceptedAt: Date
  acceptedName: string
  bodySha256: string
  pdfStoragePath: string | null
  pdfSha256: string | null
  isDraft: boolean
}

function asBlocks(value: unknown): AgreementBlock[] {
  return Array.isArray(value) ? (value as AgreementBlock[]) : []
}

export async function loadCurrentAgreementVersion(
  practiceId: string
): Promise<CurrentAgreementVersion | null> {
  const [row] = await db
    .select({
      agreementVersionId: agreementVersions.agreementVersionId,
      versionNumber: agreementVersions.versionNumber,
      title: agreementVersions.title,
      bodyJson: agreementVersions.bodyJson,
      bodySha256: agreementVersions.bodySha256,
      isDraft: agreementVersions.isDraft,
    })
    .from(agreementVersions)
    .where(
      and(
        eq(agreementVersions.practiceId, practiceId),
        eq(agreementVersions.isCurrent, true)
      )
    )
    .limit(1)

  if (!row) return null
  return {
    ...row,
    bodyJson: asBlocks(row.bodyJson),
  }
}

export async function loadLatestAcceptance(
  clientId: string,
  practiceId: string
): Promise<LatestAcceptance | null> {
  const [row] = await db
    .select({
      agreementAcceptanceId: agreementAcceptances.agreementAcceptanceId,
      agreementVersionId: agreementAcceptances.agreementVersionId,
      versionNumber: agreementVersions.versionNumber,
      acceptedAt: agreementAcceptances.acceptedAt,
      acceptedName: agreementAcceptances.acceptedName,
      bodySha256: agreementAcceptances.bodySha256,
      pdfStoragePath: agreementAcceptances.pdfStoragePath,
      pdfSha256: agreementAcceptances.pdfSha256,
      isDraft: agreementVersions.isDraft,
    })
    .from(agreementAcceptances)
    .innerJoin(
      agreementVersions,
      eq(
        agreementAcceptances.agreementVersionId,
        agreementVersions.agreementVersionId
      )
    )
    .where(
      and(
        eq(agreementAcceptances.clientId, clientId),
        eq(agreementAcceptances.practiceId, practiceId)
      )
    )
    .orderBy(desc(agreementAcceptances.acceptedAt))
    .limit(1)

  return row ?? null
}

/** True when a current version exists and the client has not accepted it. */
export async function clientNeedsAgreement(
  clientId: string,
  practiceId: string
): Promise<boolean> {
  const current = await loadCurrentAgreementVersion(practiceId)
  if (!current) return false

  const [accepted] = await db
    .select({
      agreementAcceptanceId: agreementAcceptances.agreementAcceptanceId,
    })
    .from(agreementAcceptances)
    .where(
      and(
        eq(agreementAcceptances.clientId, clientId),
        eq(agreementAcceptances.practiceId, practiceId),
        eq(
          agreementAcceptances.agreementVersionId,
          current.agreementVersionId
        )
      )
    )
    .limit(1)

  return !accepted
}
