import "server-only"

import { NextResponse } from "next/server"

import type { AuditDownloadKind } from "@/lib/audit/events"
import { recordDownload, type SignedIn } from "@/lib/audit/record-opened"
import { logError } from "@/lib/log-error"
import { savedButPdfFailed } from "@/lib/ui/message-words"

/**
 * The only way a client's PDF leaves the server (PV-12). A download is
 * recorded first, so one that can't be recorded isn't sent.
 */
type Download = AuditDownloadKind & { clientId: string; entityId: string }

/** A PDF route's answer. */
export async function sendPdf(
  context: SignedIn,
  download: Download,
  pdf: Buffer,
  filename: string
): Promise<NextResponse> {
  await recordDownload(context, download)
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  })
}

/**
 * A PDF a form saves and downloads in one step. The record is already saved, so
 * a download that can't be recorded says so and leaves Download PDF to try again.
 */
export async function pdfToDownload(
  context: SignedIn,
  download: Download,
  pdf: Buffer,
  filename: string,
  saved: { thing: string; place: string }
): Promise<{ pdfBase64: string; filename: string } | { error: string }> {
  try {
    await recordDownload(context, download)
  } catch (error) {
    logError("Failed to record a PDF download", error)
    return { error: savedButPdfFailed(saved.thing, saved.place) }
  }
  return { pdfBase64: pdf.toString("base64"), filename }
}

/** A PDF drawn on the page before it's saved. Not a download: opening the record is what's recorded. */
export function pdfToPreview(pdf: Buffer): string {
  return pdf.toString("base64")
}
