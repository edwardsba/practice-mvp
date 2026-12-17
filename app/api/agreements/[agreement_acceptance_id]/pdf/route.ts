import { createHash } from "node:crypto"

import { NextResponse } from "next/server"

import { agreementPdfFilename } from "@/lib/agreement/format"
import {
  AgreementAcceptanceNotFoundError,
  agreementPdfDownloadErrorResponse,
  isAgreementAcceptanceId,
} from "@/lib/agreement/pdf-download-error"
import { ensureAgreementPdfStored } from "@/lib/agreement/store-agreement-pdf"
import { requirePractitionerContext } from "@/lib/auth"
import { auditEvents } from "@/db/schema"
import { db } from "@/lib/db"

type RouteParams = {
  params: Promise<{ agreement_acceptance_id: string }>
}

function sha256Hex(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex")
}

export async function GET(_request: Request, { params }: RouteParams) {
  const context = await requirePractitionerContext()
  const { agreement_acceptance_id: agreementAcceptanceId } = await params

  if (!isAgreementAcceptanceId(agreementAcceptanceId)) {
    const { status, error } = agreementPdfDownloadErrorResponse({
      kind: "not_found",
    })
    return NextResponse.json({ error }, { status })
  }

  let stored
  try {
    stored = await ensureAgreementPdfStored(
      agreementAcceptanceId,
      context.practiceId
    )
  } catch (error) {
    const failure =
      error instanceof AgreementAcceptanceNotFoundError
        ? ({ kind: "not_found" } as const)
        : ({ kind: "pdf_failed" } as const)
    const { status, error: message } =
      agreementPdfDownloadErrorResponse(failure)
    return NextResponse.json({ error: message }, { status })
  }

  const digest = sha256Hex(stored.buffer)
  if (digest !== stored.pdfSha256) {
    return NextResponse.json(
      { error: "This PDF doesn't match its record." },
      { status: 500 }
    )
  }

  await db.insert(auditEvents).values({
    practiceId: context.practiceId,
    userId: context.userId,
    clientId: stored.clientId,
    eventType: "agreement.pdf_downloaded",
    entityType: "agreement_acceptance",
    entityId: agreementAcceptanceId,
  })

  const filename = agreementPdfFilename(
    stored.versionNumber,
    stored.acceptedAt
  )

  return new NextResponse(new Uint8Array(stored.buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  })
}
