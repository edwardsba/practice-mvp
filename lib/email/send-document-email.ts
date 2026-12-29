import "server-only"

import { NextResponse } from "next/server"

import type { AuditEventKind } from "@/lib/audit/events"
import { getPractitionerContext, type PractitionerContext } from "@/lib/auth"
import type { EmailType } from "@/lib/email/email-types"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import { sendClientEmail } from "@/lib/email/send-email"
import { buildResolvedPlainEmailBodies } from "@/lib/email/templates"
import { logError } from "@/lib/log-error"
import { couldNot } from "@/lib/ui/message-words"
import { messageForUser } from "@/lib/ui/user-message"

type Sender = PractitionerContext & { practiceName: string; practitionerName: string }

/** What a document adds to the email it goes with. */
export type DocumentToSend = {
  clientId: string
  type: Extract<EmailType, "report" | "treatment_plan" | "crisis_plan">
  about: Extract<AuditEventKind, { eventType: `${string}.emailed` }> & { entityId: string }
  variables: Record<string, string>
  filename: string
  /** The stored PDF of a finalised document (DP-11). */
  pdf: Buffer
}

type Refused = { error: string; status: number }

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "")

/** One request for every document emailed as a PDF. The route only finds the document. */
export async function sendDocumentEmail(
  request: Request,
  find: (sender: Sender, body: Record<string, unknown>) => Promise<DocumentToSend | Refused>
): Promise<NextResponse> {
  const context = await getPractitionerContext()
  if (!context) return NextResponse.json({ error: "Unauthorized." }, { status: 401 })

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  }

  const to = text(body.to)
  const subject = text(body.subject)
  const message = text(body.message)
  if (!to || !subject || !message) {
    return NextResponse.json({ error: "to, subject, and message are required." }, { status: 400 })
  }

  try {
    const names = await getQuestionnaireEmailContext(
      context.practiceId,
      context.practitionerProfileId
    )
    if (!names) {
      return NextResponse.json({ error: "Practice or practitioner not found." }, { status: 404 })
    }

    const found = await find({ ...context, ...names }, body)
    if ("error" in found) {
      return NextResponse.json({ error: found.error }, { status: found.status })
    }

    const result = await sendClientEmail({
      practiceId: context.practiceId,
      practitionerProfileId: context.practitionerProfileId,
      userId: context.userId,
      clientId: found.clientId,
      type: found.type,
      about: found.about,
      to,
      ...buildResolvedPlainEmailBodies(message, subject, found.variables),
      attachment: { filename: found.filename, content: found.pdf },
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
