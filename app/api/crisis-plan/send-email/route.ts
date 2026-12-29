import { and, eq } from "drizzle-orm"
import { NextResponse } from "next/server"

import { crisisPlans } from "@/db/schema"
import { recordEvent } from "@/lib/audit/record-opened"
import { getPractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import { couldNot } from "@/lib/ui/message-words"
import {
  resolveCrisisPlanEmail,
  type CrisisPlanEmailVariables,
} from "@/lib/email/crisis-plan-templates"
import { sendCrisisPlanEmail } from "@/lib/email/send-crisis-plan-email"
import { buildCrisisPlanFilename } from "@/lib/crisis-plan/filename"
import { getOrGenerateCrisisPlanPdfBuffer } from "@/lib/crisis-plan/get-pdf-buffer"
import {
  loadEmergencyContacts,
  verifyClientInPractice,
} from "@/lib/crisis-plans/load"
import { rowToCrisisPlan } from "@/lib/crisis-plans/serialize"
import { clientNameToGreet } from "@/lib/clients/client-name"
import { logError } from "@/lib/log-error"
import { messageForUser } from "@/lib/ui/user-message"
import { clientNameOnRecord } from "@/lib/clients/client-name"

type SendCrisisPlanEmailBody = {
  to?: string
  subject?: string
  message?: string
  crisisPlanId?: string
}

export async function POST(request: Request) {
  const context = await getPractitionerContext()
  if (!context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
  }

  let body: SendCrisisPlanEmailBody
  try {
    body = (await request.json()) as SendCrisisPlanEmailBody
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  }

  const to = body.to?.trim()
  const subject = body.subject?.trim()
  const message = body.message?.trim()
  const crisisPlanId = body.crisisPlanId?.trim()

  if (!to || !subject || !message || !crisisPlanId) {
    return NextResponse.json(
      { error: "to, subject, message, and crisisPlanId are required." },
      { status: 400 }
    )
  }

  const [row] = await db
    .select()
    .from(crisisPlans)
    .where(
      and(
        eq(crisisPlans.crisisPlanId, crisisPlanId),
        eq(crisisPlans.practiceId, context.practiceId)
      )
    )
    .limit(1)

  if (!row) {
    return NextResponse.json({ error: "Crisis plan not found." }, { status: 404 })
  }

  const plan = rowToCrisisPlan(row)
  const client = await verifyClientInPractice(plan.clientId, context.practiceId)
  if (!client) {
    return NextResponse.json({ error: "Client not found." }, { status: 404 })
  }

  const emailContext = await getQuestionnaireEmailContext(
    context.practiceId,
    context.practitionerProfileId
  )
  if (!emailContext) {
    return NextResponse.json(
      { error: "Practice or practitioner not found." },
      { status: 404 }
    )
  }

  const variables: CrisisPlanEmailVariables = {
    client_first_name: clientNameToGreet({
      firstName: client.firstName,
      preferredName: client.preferredName,
    }),
    practice_name: emailContext.practiceName,
    practitioner_name: emailContext.practitionerName,
  }

  const contacts = await loadEmergencyContacts(plan.clientId, context.practiceId)
  const clientName = `${clientNameOnRecord({ firstName: client.firstName, lastName: client.lastName  })}`

  try {
    const pdfBuffer = await getOrGenerateCrisisPlanPdfBuffer(
      row.pdfStoragePath,
      plan,
      contacts,
      clientName
    )

    const { subject: resolvedSubject, htmlBody, textBody } =
      resolveCrisisPlanEmail(subject, message, variables)

    const result = await sendCrisisPlanEmail({
      to,
      subject: resolvedSubject,
      htmlBody,
      textBody,
      pdfBuffer,
      filename: buildCrisisPlanFilename(
        plan.versionNumber,
        client.lastName,
        client.firstName
      ),
    })

    if (!result.sent) {
      return NextResponse.json({ sent: false, error: result.error })
    }

    await recordEvent({
      practiceId: context.practiceId,
      userId: context.userId,
      clientId: plan.clientId,
      eventType: "crisis_plan.emailed",
      entityType: "crisis_plan",
      entityId: crisisPlanId,
    })

    return NextResponse.json({ sent: true })
  } catch (error) {
    logError("Failed to send crisis plan email", error)
    return NextResponse.json(
      {
        sent: false,
        error:
          messageForUser(error, couldNot("send", "the email")),
      },
      { status: 500 }
    )
  }
}
