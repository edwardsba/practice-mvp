import { FROM_ADDRESS, getResendClient } from "@/lib/email/resend"
import { logError } from "@/lib/log-error"
import { messageForUser } from "@/lib/ui/user-message"

export type SendTreatmentPlanEmailResult =
  | { sent: true }
  | { sent: false; error: string }

export async function sendTreatmentPlanEmail({
  to,
  subject,
  htmlBody,
  textBody,
  pdfBuffer,
  filename,
}: {
  to: string
  subject: string
  htmlBody: string
  textBody: string
  pdfBuffer: Buffer
  filename: string
}): Promise<SendTreatmentPlanEmailResult> {
  const email = to.trim()
  if (!email) {
    return { sent: false, error: "No recipient email address." }
  }

  try {
    const resend = getResendClient()
    const { error } = await resend.emails.send({
      from: FROM_ADDRESS,
      to: email,
      subject,
      html: htmlBody,
      text: textBody,
      attachments: [
        {
          filename,
          content: pdfBuffer,
        },
      ],
    })

    if (error) {
      logError("Failed to send treatment plan email", error)
      return { sent: false, error: messageForUser(error, "Send failed") }
    }

    return { sent: true }
  } catch (err) {
    logError("Failed to send treatment plan email", err)
    return {
      sent: false,
      error: messageForUser(err, "Send failed"),
    }
  }
}
