import "server-only"

import { eq } from "drizzle-orm"

import { appointments, communications } from "@/db/schema"
import type { AuditEventKind } from "@/lib/audit/events"
import { recordAudit } from "@/lib/audit/record"
import { withoutClientLinks, type EmailType } from "@/lib/email/email-types"
import { FROM_ADDRESS, getResendClient } from "@/lib/email/resend"
import { logError } from "@/lib/log-error"
import { saveTogether, type SaveTx } from "@/lib/save-together"
import { messageForUser } from "@/lib/ui/user-message"

export type SendEmailResult = { sent: true } | { sent: false; error: string }

export type ClientEmail = {
  practiceId: string
  clientId: string
  practitionerProfileId: string
  /** Who pressed Send. Null when the app sent it. */
  userId: string | null
  type: EmailType
  to: string
  cc?: string | null
  bcc?: string | null
  subject: string
  htmlBody: string
  textBody: string
  assessmentAccessLinkId?: string | null
  attachment?: { filename: string; content: Buffer }
  /** What the audit log says was sent. Left out: the email itself. */
  about?: AuditEventKind & { entityId: string }
  /** An appointment remembers when this email went, so it goes once. */
  appointment?: {
    appointmentId: string
    sentColumn: "reminderSentAt" | "preSessionBatterySentAt" | "postSessionSentAt"
  }
}

/** Sends it. Nothing else in the app talks to the mail service. */
async function deliver(email: ClientEmail, to: string): Promise<SendEmailResult> {
  if (!to) return { sent: false, error: "No recipient email address." }
  const cc = email.cc?.trim()
  const bcc = email.bcc?.trim()
  try {
    const { error } = await getResendClient().emails.send({
      from: FROM_ADDRESS,
      to,
      ...(cc ? { cc } : {}),
      ...(bcc ? { bcc } : {}),
      subject: email.subject,
      html: email.htmlBody,
      text: email.textBody,
      ...(email.attachment ? { attachments: [email.attachment] } : {}),
    })
    if (!error) return { sent: true }
    logError(`Failed to send email (${email.type})`, error)
    return { sent: false, error: messageForUser(error, "Send failed") }
  } catch (error) {
    logError(`Failed to send email (${email.type})`, error)
    return { sent: false, error: messageForUser(error, "Send failed") }
  }
}

async function stampAppointment(tx: SaveTx, email: ClientEmail): Promise<void> {
  if (!email.appointment) return
  const now = new Date()
  await tx
    .update(appointments)
    .set({ [email.appointment.sentColumn]: now, updatedAt: now })
    .where(eq(appointments.appointmentId, email.appointment.appointmentId))
}

/** The copy, the appointment's stamp and the log entry, saved together. */
async function keep(
  tx: SaveTx,
  email: ClientEmail,
  to: string,
  result: SendEmailResult,
  withCopy: boolean
): Promise<void> {
  const now = new Date()
  const eventType = result.sent ? "email.sent" : "email.failed"
  let about = result.sent ? email.about : undefined

  if (withCopy) {
    const [kept] = await tx
      .insert(communications)
      .values({
        practiceId: email.practiceId,
        clientId: email.clientId,
        practitionerProfileId: email.practitionerProfileId,
        templateType: email.type,
        toEmail: to,
        ccEmail: email.cc?.trim() || null,
        bccEmail: email.bcc?.trim() || null,
        subject: withoutClientLinks(email.subject),
        messageText: withoutClientLinks(email.textBody),
        assessmentAccessLinkId: email.assessmentAccessLinkId ?? null,
        documentType: email.about?.entityType ?? null,
        documentId: email.about?.entityId ?? null,
        sentAt: now,
        status: result.sent ? "sent" : "failed",
        errorMessage: result.sent ? null : result.error,
      })
      .returning({ communicationId: communications.communicationId })
    about ??= {
      eventType,
      entityType: "communication",
      entityId: kept!.communicationId,
    }
  }
  const entry: NonNullable<ClientEmail["about"]> = about ?? {
    eventType,
    entityType: "client",
    entityId: email.clientId,
  }

  if (result.sent) await stampAppointment(tx, email)
  await recordAudit(tx, {
    ...entry,
    practiceId: email.practiceId,
    userId: email.userId,
    clientId: email.clientId,
  })
}

/**
 * The only way the app sends an email (PN-8). Sent or failed, it is kept on the
 * client's Communications page and in the audit log, saved together.
 */
export async function sendClientEmail(email: ClientEmail): Promise<SendEmailResult> {
  const to = email.to.trim()
  const result = await deliver(email, to)

  // The email has already gone or failed, so the answer never changes from here:
  // saying it failed would send it twice. Each try keeps less, and the last one
  // only makes sure the app doesn't send the same email again.
  const tries: Array<(tx: SaveTx) => Promise<void>> = [
    (tx) => keep(tx, email, to, result, true),
    (tx) => keep(tx, email, to, result, false),
    ...(result.sent ? [(tx: SaveTx) => stampAppointment(tx, email)] : []),
  ]
  for (const attempt of tries) {
    try {
      await saveTogether(attempt)
      return result
    } catch (error) {
      logError(`Failed to keep a copy of an email (${email.type})`, error)
    }
  }
  return result
}
