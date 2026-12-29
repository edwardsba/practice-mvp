import { randomBytes } from "crypto"
import { and, eq } from "drizzle-orm"

import { recordAudit } from "@/lib/audit/record"
import { couldNot } from "@/lib/ui/message-words"
import {
  appointments,
  assessmentAccessLinks,
  assessmentDefinitions,
  assessmentInstances,
  clients,
} from "@/db/schema"
import { loadCurrentAgreementVersion } from "@/lib/agreement/load"
import { canCreateClientAssessmentLink } from "@/lib/assessments/sendable-assessments"
import { hashAssessmentToken } from "@/lib/assessments/token"
import { db } from "@/lib/db"
import { buildTemplateVariablesFromLinkResponse } from "@/lib/email/link-response"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import type { QuestionnaireEmailTemplateVariables } from "@/lib/email/templates"

export type CreateAssessmentLinkParams = {
  clientId: string
  practiceId: string
  practitionerProfileId: string
  assessmentCode: string
  userId: string | null
  appointmentId?: string | null
}

export type CreateAssessmentLinkResult =
  | {
      ok: true
      link: string
      expiresAt: Date
      assessmentAccessLinkId: string
      clientEmail: string | null
      templateVariables: QuestionnaireEmailTemplateVariables
    }
  | { ok: false; error: string; status: number }

export async function createAssessmentLink(
  params: CreateAssessmentLinkParams
): Promise<CreateAssessmentLinkResult> {
  const { clientId, practiceId, practitionerProfileId, assessmentCode, userId } =
    params

  if (assessmentCode.toUpperCase() === "INTAKE") {
    return {
      ok: false,
      error:
        "The Intake can't be sent on its own. Use a multi-step send so the Agreement can follow when needed.",
      status: 400,
    }
  }

  if (assessmentCode.toUpperCase() === "AGREEMENT") {
    const current = await loadCurrentAgreementVersion(practiceId)
    if (!current) {
      return {
        ok: false,
        error: "There's no current agreement to send.",
        status: 400,
      }
    }
  }

  const [client] = await db
    .select({
      clientId: clients.clientId,
      email: clients.email,
      firstName: clients.firstName, preferredName: clients.preferredName,
    })
    .from(clients)
    .where(
      and(
        eq(clients.clientId, clientId),
        eq(clients.practiceId, practiceId),
        eq(clients.isActive, true)
      )
    )
    .limit(1)

  if (!client) {
    return { ok: false, error: "Client not found.", status: 404 }
  }

  const emailContext = await getQuestionnaireEmailContext(
    practiceId,
    practitionerProfileId
  )
  if (!emailContext) {
    return {
      ok: false,
      error: "Practice or practitioner not found.",
      status: 404,
    }
  }

  let appointmentInfo: {
    appointmentDate: string
    appointmentTime: string
  } | null = null

  if (params.appointmentId) {
    const [appointmentRow] = await db
      .select({
        appointmentDate: appointments.appointmentDate,
        appointmentTime: appointments.appointmentTime,
      })
      .from(appointments)
      .where(
        and(
          eq(appointments.appointmentId, params.appointmentId),
          eq(appointments.practiceId, practiceId)
        )
      )
      .limit(1)
    appointmentInfo = appointmentRow ?? null
  }

  const [definition] = await db
    .select({
      assessmentDefinitionId: assessmentDefinitions.assessmentDefinitionId,
      isActive: assessmentDefinitions.isActive,
      clientCompletable: assessmentDefinitions.clientCompletable,
    })
    .from(assessmentDefinitions)
    .where(eq(assessmentDefinitions.assessmentCode, assessmentCode))
    .limit(1)

  const sendableCheck = canCreateClientAssessmentLink(definition ?? null)
  if (!sendableCheck.ok || !definition) {
    const status =
      sendableCheck.ok === false &&
      sendableCheck.error === "This assessment can't be sent to a client."
        ? 400
        : 404
    return {
      ok: false,
      error: sendableCheck.ok ? "Assessment definition not found." : sendableCheck.error,
      status,
    }
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "")
  if (!appUrl) {
    return {
      ok: false,
      error: "Application URL is not configured.",
      status: 500,
    }
  }

  const rawToken = randomBytes(32).toString("hex")
  const tokenHash = hashAssessmentToken(rawToken)
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)

  let accessLinkId: string

  try {
    await db.transaction(async (tx) => {
      const [instance] = await tx
        .insert(assessmentInstances)
        .values({
          assessmentDefinitionId: definition.assessmentDefinitionId,
          clientId,
          practiceId,
          practitionerProfileId,
          appointmentId: params.appointmentId ?? null,
          status: "assigned",
        })
        .returning({
          assessmentInstanceId: assessmentInstances.assessmentInstanceId,
        })

      const [link] = await tx
        .insert(assessmentAccessLinks)
        .values({
          assessmentInstanceId: instance.assessmentInstanceId,
          practiceId,
          clientId,
          tokenHash,
          expiresAt,
          accessStatus: "active",
        })
        .returning({
          assessmentAccessLinkId: assessmentAccessLinks.assessmentAccessLinkId,
        })

      accessLinkId = link.assessmentAccessLinkId

      await recordAudit(tx, {
        practiceId,
        userId,
        clientId,
        eventType: "assessment_link.created",
        entityType: "assessment_access_link",
        entityId: link.assessmentAccessLinkId,
      })
    })
  } catch {
    return {
      ok: false,
      error: couldNot("create", "the assessment link"),
      status: 500,
    }
  }

  const linkUrl = `${appUrl}/q/${rawToken}`

  return {
    ok: true,
    link: linkUrl,
    expiresAt,
    assessmentAccessLinkId: accessLinkId!,
    clientEmail: client.email?.trim() || null,
    templateVariables: buildTemplateVariablesFromLinkResponse({
      clientFirstName: client.firstName,
        clientPreferredName: client.preferredName,
      practiceName: emailContext.practiceName,
      practitionerName: emailContext.practitionerName,
      expiresAt,
      appointmentDate: appointmentInfo?.appointmentDate ?? null,
      appointmentTime: appointmentInfo?.appointmentTime ?? null,
    }),
  }
}
