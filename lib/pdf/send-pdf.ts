import "server-only"

import { NextResponse } from "next/server"

import type { AuditDownloadKind } from "@/lib/audit/events"
import { recordDownload, type SignedIn } from "@/lib/audit/record-opened"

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

/** A PDF drawn on the page before it's saved. Not a download: opening the record is what's recorded. */
export function pdfToPreview(pdf: Buffer): string {
  return pdf.toString("base64")
}
