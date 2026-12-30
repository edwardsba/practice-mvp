import "server-only"

import { NextResponse } from "next/server"

import { getPractitionerContext, type PractitionerContext } from "@/lib/auth"
import { documentPdf } from "@/lib/documents/documents"
import { isDocumentKind, type DocumentSend, type SentDocumentKind } from "@/lib/documents/kinds"
import { DOCUMENT_RULES, type EmailSender } from "@/lib/documents/rules"
import { findVersion, isVersionedKind } from "@/lib/documents/versions"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import { sendClientEmail } from "@/lib/email/send-email"
import { buildResolvedPlainEmailBodies } from "@/lib/email/templates"
import { logError } from "@/lib/log-error"
import { clientEmailChanged, couldNot } from "@/lib/ui/message-words"
import { messageForUser } from "@/lib/ui/user-message"

type Signed = Pick<PractitionerContext, "practiceId" | "practitionerProfileId">

async function senderFor(context: Signed): Promise<EmailSender | null> {
  const names = await getQuestionnaireEmailContext(context.practiceId, context.practitionerProfileId)
  return names && { ...names, practiceId: context.practiceId }
}

/** What the send panel starts with: who the document goes to, and its email's words. */
export async function loadDocumentSend(
  document: SentDocumentKind,
  id: string,
  context: Signed
): Promise<DocumentSend | null> {
  const email = DOCUMENT_RULES[document].email
  const [version, sender] = await Promise.all([
    findVersion(document, id, context.practiceId),
    senderFor(context),
  ])
  if (!email || !version || !sender) return null
  const loaded = await email.load(version, sender)
  return { ...loaded, kind: email.type, document, id, blocked: loaded.to ? null : email.noAddress }
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "")
const refuse = (error: string, status: number) => NextResponse.json({ error }, { status })

/** The one request that emails a document, whichever kind it is (DP-11). */
export async function sendDocumentEmail(
  request: Request,
  kind: string,
  id: string
): Promise<NextResponse> {
  const context = await getPractitionerContext()
  if (!context) return refuse("Unauthorized.", 401)

  const email = isDocumentKind(kind) && isVersionedKind(kind) ? DOCUMENT_RULES[kind].email : undefined
  if (!email || !isDocumentKind(kind) || !isVersionedKind(kind)) return refuse("Not found.", 404)

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return refuse("Invalid request body.", 400)
  }
  const to = text(body.to)
  const subject = text(body.subject)
  const message = text(body.message)
  if (!to || !subject || !message) return refuse("to, subject, and message are required.", 400)

  try {
    const sender = await senderFor(context)
    if (!sender) return refuse("Practice or practitioner not found.", 404)
    const version = await findVersion(kind, id, context.practiceId)
    if (!version) return refuse("Not found.", 404)

    const { to: theirs, templateVariables } = await email.load(version, sender)
    // Only ever the stored PDF of a finalised document. A draft is refused here.
    const { pdf, filename, clientId } = await documentPdf(kind, id, context.practiceId)
    if (email.onlyTo && to !== theirs) return refuse(clientEmailChanged(), 409)
    const result = await sendClientEmail({
      practiceId: context.practiceId,
      practitionerProfileId: context.practitionerProfileId,
      userId: context.userId,
      clientId,
      type: email.type,
      about: { ...email.emailed, entityId: id },
      to,
      ...buildResolvedPlainEmailBodies(message, subject, templateVariables),
      attachment: { filename, content: pdf },
    })
    return NextResponse.json(result)
  } catch (error) {
    logError("Failed to send a document by email", error)
    return NextResponse.json(
      { sent: false, error: messageForUser(error, couldNot("send", "the email")) },
      { status: 500 }
    )
  }
}
