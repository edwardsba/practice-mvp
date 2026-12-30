import { createHash } from "node:crypto"

import { and, eq, isNull } from "drizzle-orm"

import {
  agreementAcceptances,
  agreementVersions,
  clients,
  practices,
} from "@/db/schema"
import { generateAgreementPdf } from "@/lib/agreement/generate-agreement-pdf"
import { AgreementAcceptanceNotFoundError } from "@/lib/agreement/pdf-download-error"
import type { AgreementBlock } from "@/lib/agreement/types"
import { clientNameOnRecord } from "@/lib/clients/client-name"
import { db } from "@/lib/db"
import { readPdf, storePdf } from "@/lib/documents/pdf-store"
import { InternalError } from "@/lib/ui/user-message"

function sha256Hex(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex")
}

function asBlocks(value: unknown): AgreementBlock[] {
  return Array.isArray(value) ? (value as AgreementBlock[]) : []
}

export type StoredAgreementPdf = {
  pdfSha256: string
  buffer: Buffer
  versionNumber: number
  acceptedAt: Date
  clientId: string
}

/**
 * The one PDF of an acceptance, made from the stored version the first time it is
 * needed and kept in the same store as every other document's (DP-11).
 */
export async function ensureAgreementPdfStored(
  agreementAcceptanceId: string,
  practiceId: string
): Promise<StoredAgreementPdf> {
  const [row] = await db
    .select({
      agreementAcceptanceId: agreementAcceptances.agreementAcceptanceId,
      clientId: agreementAcceptances.clientId,
      acceptedName: agreementAcceptances.acceptedName,
      acceptedAt: agreementAcceptances.acceptedAt,
      bodySha256: agreementAcceptances.bodySha256,
      pdfStoragePath: agreementAcceptances.pdfStoragePath,
      pdfSha256: agreementAcceptances.pdfSha256,
      versionNumber: agreementVersions.versionNumber,
      title: agreementVersions.title,
      bodyJson: agreementVersions.bodyJson,
      isDraft: agreementVersions.isDraft,
      practiceName: practices.practiceName,
      clientFirstName: clients.firstName,
      clientLastName: clients.lastName,
    })
    .from(agreementAcceptances)
    .innerJoin(
      agreementVersions,
      eq(
        agreementAcceptances.agreementVersionId,
        agreementVersions.agreementVersionId
      )
    )
    .innerJoin(
      practices,
      eq(agreementAcceptances.practiceId, practices.practiceId)
    )
    .innerJoin(clients, eq(agreementAcceptances.clientId, clients.clientId))
    .where(
      and(
        eq(
          agreementAcceptances.agreementAcceptanceId,
          agreementAcceptanceId
        ),
        eq(agreementAcceptances.practiceId, practiceId)
      )
    )
    .limit(1)

  if (!row) {
    throw new AgreementAcceptanceNotFoundError()
  }

  const { versionNumber, acceptedAt, clientId } = row
  const facts = { versionNumber, acceptedAt, clientId }
  if (row.pdfStoragePath && row.pdfSha256) {
    return {
      ...facts,
      pdfSha256: row.pdfSha256,
      buffer: await readPdf("agreement", row.pdfStoragePath),
    }
  }

  if (row.pdfStoragePath) throw new InternalError("An agreement PDF has no fingerprint")

  const buffer = await generateAgreementPdf({
    practiceName: row.practiceName,
    clientName: clientNameOnRecord({ firstName: row.clientFirstName, lastName: row.clientLastName }),
    title: row.title,
    versionNumber: row.versionNumber,
    isDraft: row.isDraft,
    blocks: asBlocks(row.bodyJson),
    acceptance: {
      acceptedName: row.acceptedName,
      acceptedAt: row.acceptedAt,
      acceptanceId: row.agreementAcceptanceId,
      bodySha256: row.bodySha256,
    },
  })
  const acceptance = and(
    eq(agreementAcceptances.agreementAcceptanceId, agreementAcceptanceId),
    eq(agreementAcceptances.practiceId, practiceId)
  )
  // Its name and fingerprint are saved together. Two requests at once keep one PDF: the first to save.
  const made = {
    pdfStoragePath: await storePdf("agreement", { clientId, id: agreementAcceptanceId }, buffer),
    pdfSha256: sha256Hex(buffer),
  }
  const [saved] = await db
    .update(agreementAcceptances)
    .set(made)
    .where(and(acceptance, isNull(agreementAcceptances.pdfStoragePath)))
    .returning({ path: agreementAcceptances.pdfStoragePath })
  if (saved) return { ...facts, pdfSha256: made.pdfSha256, buffer }
  return ensureAgreementPdfStored(agreementAcceptanceId, practiceId)
}
