import "server-only"

import { randomUUID } from "node:crypto"

import type { DocumentKind } from "@/lib/documents/kinds"
import { logError } from "@/lib/log-error"
import { createAdminClient } from "@/lib/supabase/admin"
import { couldNot } from "@/lib/ui/message-words"
import { InternalError, UserMessage } from "@/lib/ui/user-message"

/**
 * The only place a document's PDF is stored or read (DP-11). Each PDF gets a name
 * of its own and is never written over, so what was finalised can't change.
 * Nothing here removes one.
 */
const BUCKETS: Record<DocumentKind, string> = {
  crisis_plan: "crisis-plans",
  treatment_plan: "treatment-plan-pdfs",
  report: "report-pdfs",
  sage_sr_report: "report-pdfs",
  session_note: "session-note-pdfs",
  agreement: "agreement-pdfs",
}

export async function storePdf(
  kind: DocumentKind,
  about: { clientId: string; id: string },
  pdf: Buffer
): Promise<string> {
  const path = `${about.clientId}/${about.id}/${randomUUID()}.pdf`
  const { error } = await createAdminClient()
    .storage.from(BUCKETS[kind])
    .upload(path, pdf, { contentType: "application/pdf", upsert: false })
  if (error) {
    logError(`Failed to store a PDF (${kind})`, error)
    throw new UserMessage(couldNot("store", "the PDF"))
  }
  return path
}

/** The stored PDF, or an error. A missing file is never quietly made again. */
export async function readPdf(kind: DocumentKind, path: string): Promise<Buffer> {
  const { data, error } = await createAdminClient().storage.from(BUCKETS[kind]).download(path)
  if (error || !data) {
    logError(`Failed to read a stored PDF (${kind})`, error ?? new InternalError("No file"))
    throw new UserMessage(couldNot("open", "the stored PDF"))
  }
  return Buffer.from(await data.arrayBuffer())
}
