import { createHash } from "node:crypto"

import { and, eq, isNull } from "drizzle-orm"

import { couldNot } from "@/lib/ui/message-words"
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
import { createAdminClient } from "@/lib/supabase/admin"
import { InternalError, UserMessage } from "@/lib/ui/user-message"

const BUCKET = "agreement-pdfs"

function sha256Hex(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex")
}

function asBlocks(value: unknown): AgreementBlock[] {
  return Array.isArray(value) ? (value as AgreementBlock[]) : []
}

export type StoredAgreementPdf = {
  pdfStoragePath: string
  pdfSha256: string
  buffer: Buffer
  versionNumber: number
  acceptedAt: Date
  clientId: string
}

/**
 * Build the PDF from the stored acceptance and version, upload once, and
 * persist path + fingerprint. Races: first saved wins.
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

  const storagePath = `${row.clientId}/${row.agreementAcceptanceId}.pdf`
  const supabase = createAdminClient()

  if (row.pdfStoragePath && row.pdfSha256) {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .download(row.pdfStoragePath)
    if (error || !data) {
      throw new UserMessage(couldNot("download", "the agreement"))
    }
    const buffer = Buffer.from(await data.arrayBuffer())
    return {
      pdfStoragePath: row.pdfStoragePath,
      pdfSha256: row.pdfSha256,
      buffer,
      versionNumber: row.versionNumber,
      acceptedAt: row.acceptedAt,
      clientId: row.clientId,
    }
  }

  // File may already exist from a raced upload with no DB path yet.
  const existing = await supabase.storage.from(BUCKET).download(storagePath)
  if (!existing.error && existing.data) {
    const buffer = Buffer.from(await existing.data.arrayBuffer())
    const digest = sha256Hex(buffer)
    await db
      .update(agreementAcceptances)
      .set({
        pdfStoragePath: storagePath,
        pdfSha256: digest,
      })
      .where(
        and(
          eq(
            agreementAcceptances.agreementAcceptanceId,
            agreementAcceptanceId
          ),
          eq(agreementAcceptances.practiceId, practiceId),
          isNull(agreementAcceptances.pdfStoragePath)
        )
      )
    const [saved] = await db
      .select({
        pdfStoragePath: agreementAcceptances.pdfStoragePath,
        pdfSha256: agreementAcceptances.pdfSha256,
      })
      .from(agreementAcceptances)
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
    return {
      pdfStoragePath: saved?.pdfStoragePath ?? storagePath,
      pdfSha256: saved?.pdfSha256 ?? digest,
      buffer,
      versionNumber: row.versionNumber,
      acceptedAt: row.acceptedAt,
      clientId: row.clientId,
    }
  }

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
  const digest = sha256Hex(buffer)

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, buffer, {
      contentType: "application/pdf",
      upsert: false,
    })

  if (uploadError) {
    // Another request may have won the race — try to adopt that file.
    const raced = await supabase.storage.from(BUCKET).download(storagePath)
    if (raced.error || !raced.data) {
      throw new InternalError("Agreement PDF upload failed")
    }
    const racedBuffer = Buffer.from(await raced.data.arrayBuffer())
    const racedDigest = sha256Hex(racedBuffer)
    await db
      .update(agreementAcceptances)
      .set({
        pdfStoragePath: storagePath,
        pdfSha256: racedDigest,
      })
      .where(
        and(
          eq(
            agreementAcceptances.agreementAcceptanceId,
            agreementAcceptanceId
          ),
          eq(agreementAcceptances.practiceId, practiceId),
          isNull(agreementAcceptances.pdfStoragePath)
        )
      )
    const [saved] = await db
      .select({
        pdfStoragePath: agreementAcceptances.pdfStoragePath,
        pdfSha256: agreementAcceptances.pdfSha256,
      })
      .from(agreementAcceptances)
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
    return {
      pdfStoragePath: saved?.pdfStoragePath ?? storagePath,
      pdfSha256: saved?.pdfSha256 ?? racedDigest,
      buffer: racedBuffer,
      versionNumber: row.versionNumber,
      acceptedAt: row.acceptedAt,
      clientId: row.clientId,
    }
  }

  await db
    .update(agreementAcceptances)
    .set({
      pdfStoragePath: storagePath,
      pdfSha256: digest,
    })
    .where(
      and(
        eq(
          agreementAcceptances.agreementAcceptanceId,
          agreementAcceptanceId
        ),
        eq(agreementAcceptances.practiceId, practiceId),
        isNull(agreementAcceptances.pdfStoragePath)
      )
    )

  const [saved] = await db
    .select({
      pdfStoragePath: agreementAcceptances.pdfStoragePath,
      pdfSha256: agreementAcceptances.pdfSha256,
    })
    .from(agreementAcceptances)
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

  return {
    pdfStoragePath: saved?.pdfStoragePath ?? storagePath,
    pdfSha256: saved?.pdfSha256 ?? digest,
    buffer,
    versionNumber: row.versionNumber,
    acceptedAt: row.acceptedAt,
    clientId: row.clientId,
  }
}
