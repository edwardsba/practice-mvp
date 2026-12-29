"use server"

import { revalidatePath } from "next/cache"
import { redirect, RedirectType } from "next/navigation"

import { requirePractitionerContext } from "@/lib/auth"
import { finaliseVersion, previewPdf } from "@/lib/documents/documents"
import { DOCUMENT_NAMES, documentHref, type DocumentKind } from "@/lib/documents/kinds"
import type { VersionedKind } from "@/lib/documents/versions"
import { startNewVersion } from "@/lib/documents/start-version"
import { logError } from "@/lib/log-error"
import { pdfToPreview } from "@/lib/pdf/send-pdf"
import { previewHref } from "@/lib/ui/after-save"
import { couldNot } from "@/lib/ui/message-words"
import { messageForUser, UserMessage } from "@/lib/ui/user-message"

/** The PDF the preview shows. Looking isn't a download; opening the page is what's recorded. */
export async function previewDocument(
  kind: DocumentKind,
  id: string
): Promise<{ pdfBase64: string } | { error: string }> {
  const context = await requirePractitionerContext()
  try {
    return { pdfBase64: pdfToPreview(await previewPdf(kind, id, context.practiceId)) }
  } catch (error) {
    if (!(error instanceof UserMessage)) logError("Failed to preview a document", error)
    return { error: messageForUser(error, couldNot("open", "the preview")) }
  }
}

/** Finalises a draft, then opens its page with the finalised PDF in the preview. */
export async function finaliseDocument(
  kind: VersionedKind,
  id: string,
  _prevState: { error?: string }
): Promise<{ error?: string }> {
  const context = await requirePractitionerContext()
  let clientId: string
  try {
    ;({ clientId } = await finaliseVersion(context, kind, id))
  } catch (error) {
    if (!(error instanceof UserMessage)) logError("Failed to finalise a document", error)
    return { error: messageForUser(error, couldNot("finalise", `the ${DOCUMENT_NAMES[kind]}`)) }
  }
  const href = documentHref(kind, clientId, id)
  revalidatePath(`/clients/${clientId}`, "layout")
  revalidatePath("/session-notes", "layout")
  redirect(previewHref(href), RedirectType.replace)
}

/**
 * Edit on a finalised document that is written on the page it is read on: opens
 * the draft in progress, or starts one. The finalised version stays in use.
 */
export async function editAsNewVersion(kind: "session_note" | "sage_sr_report", id: string) {
  const context = await requirePractitionerContext()
  const draft = await startNewVersion(context, kind, id)
  revalidatePath(`/clients/${draft.clientId}`, "layout")
  redirect(documentHref(kind, draft.clientId, draft.id))
}
