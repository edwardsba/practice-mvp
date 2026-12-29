import { and, eq } from "drizzle-orm"
import { NextResponse } from "next/server"

import { couldNot, choose } from "@/lib/ui/message-words"
import {
  assessmentAccessLinks,
  clients,
} from "@/db/schema"
import { getPractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { isEmailType } from "@/lib/email/email-types"
import { sendClientEmail } from "@/lib/email/send-email"
import {
  BACKGROUND_QUESTIONNAIRE_TEMPLATE_KEY,
  WELCOME_TEMPLATE_KEY,
} from "@/lib/email/templates"

// Template types whose send flow is backed by an assessment_access_links row
// (a single assessment, the background questionnaire, a full battery, or the
// welcome Intake link) rather than a plain client-scoped message. These get
// the access-link communications record + audit event.
const ASSESSMENT_LINK_TEMPLATE_TYPES = [
  "send_assessment",
  "diagnostic_battery",
  BACKGROUND_QUESTIONNAIRE_TEMPLATE_KEY,
  WELCOME_TEMPLATE_KEY,
]

type SendEmailBody = {
  to?: string
  cc?: string
  bcc?: string
  subject?: string
  htmlBody?: string
  textBody?: string
  templateType?: string
  assessmentAccessLinkId?: string
  clientId?: string
}

export async function POST(request: Request) {
  const context = await getPractitionerContext()
  if (!context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
  }

  let body: SendEmailBody
  try {
    body = (await request.json()) as SendEmailBody
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  }

  const to = body.to?.trim()
  const cc = body.cc?.trim()
  const bcc = body.bcc?.trim()
  const subject = body.subject?.trim()
  const htmlBody = body.htmlBody?.trim()
  const textBody = body.textBody?.trim()
  const assessmentAccessLinkId = body.assessmentAccessLinkId?.trim()
  const clientIdParam = body.clientId?.trim()
  const templateType =
    body.templateType?.trim() ||
    (assessmentAccessLinkId ? "send_assessment" : "")

  if (!to || !subject || !htmlBody || !textBody) {
    return NextResponse.json(
      { error: "to, subject, htmlBody, and textBody are required." },
      { status: 400 }
    )
  }

  if (
    ASSESSMENT_LINK_TEMPLATE_TYPES.includes(templateType) &&
    !assessmentAccessLinkId
  ) {
    return NextResponse.json(
      {
        error: couldNot("send", "the email", "The assessment link wasn’t found."),
      },
      { status: 400 }
    )
  }

  if (!ASSESSMENT_LINK_TEMPLATE_TYPES.includes(templateType) && !clientIdParam) {
    return NextResponse.json(
      { error: choose("a client") },
      { status: 400 }
    )
  }

  let resolvedClientId: string | null = null
  let resolvedAssessmentAccessLinkId: string | null = null

  if (ASSESSMENT_LINK_TEMPLATE_TYPES.includes(templateType)) {
    const [accessLink] = await db
      .select({
        assessmentAccessLinkId: assessmentAccessLinks.assessmentAccessLinkId,
        practiceId: assessmentAccessLinks.practiceId,
        clientId: assessmentAccessLinks.clientId,
      })
      .from(assessmentAccessLinks)
      .where(
        and(
          eq(
            assessmentAccessLinks.assessmentAccessLinkId,
            assessmentAccessLinkId!
          ),
          eq(assessmentAccessLinks.practiceId, context.practiceId)
        )
      )
      .limit(1)

    if (!accessLink) {
      return NextResponse.json(
        { error: "Assessment link not found." },
        { status: 404 }
      )
    }

    resolvedClientId = accessLink.clientId
    resolvedAssessmentAccessLinkId = accessLink.assessmentAccessLinkId
  } else {
    const [clientRecord] = await db
      .select({ clientId: clients.clientId })
      .from(clients)
      .where(
        and(
          eq(clients.clientId, clientIdParam!),
          eq(clients.practiceId, context.practiceId),
          eq(clients.isActive, true)
        )
      )
      .limit(1)

    if (!clientRecord) {
      return NextResponse.json({ error: "Client not found." }, { status: 404 })
    }

    resolvedClientId = clientRecord.clientId
  }

  const result = await sendClientEmail({
    practiceId: context.practiceId,
    practitionerProfileId: context.practitionerProfileId,
    userId: context.userId,
    clientId: resolvedClientId,
    type: isEmailType(templateType) ? templateType : "generic",
    to,
    cc,
    bcc,
    subject,
    htmlBody,
    textBody,
    assessmentAccessLinkId: resolvedAssessmentAccessLinkId,
    ...(resolvedAssessmentAccessLinkId
      ? {
          about: {
            eventType: "email.sent",
            entityType: "assessment_access_link",
            entityId: resolvedAssessmentAccessLinkId,
          },
        }
      : {}),
  })

  return NextResponse.json(result)
}
