import { FROM_ADDRESS, getResendClient } from "@/lib/email/resend"
import { logError } from "@/lib/log-error"
import { messageForUser } from "@/lib/ui/user-message"

export type SendReportEmailResult =
  | { sent: true }
  | { sent: false; error: string }

export async function sendReportEmail({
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
}): Promise<SendReportEmailResult> {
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
      attachments: [{ filename, content: pdfBuffer }],
    })

    if (error) {
      logError("Failed to send report email", error)
      return { sent: false, error: messageForUser(error, "Send failed") }
    }

    return { sent: true }
  } catch (err) {
    logError("Failed to send report email", err)
    return {
      sent: false,
      error: messageForUser(err, "Send failed"),
    }
  }
}
