import { randomBytes } from "crypto"
import { and, eq, inArray } from "drizzle-orm"

import { recordAudit } from "@/lib/audit/record"
import { couldNot, choose } from "@/lib/ui/message-words"
import {
  appointments,
  assessmentAccessLinks,
  assessmentDefinitions,
  assessmentInstances,
  batteryInstances,
  clients,
} from "@/db/schema"
import { createBtpInstanceElements } from "@/lib/assessments/btp"
import { resolveBatteryChainCodes } from "@/lib/assessments/resolve-battery-chain"
import { hashAssessmentToken } from "@/lib/assessments/token"
import { db } from "@/lib/db"
import { isUuid } from "@/lib/is-uuid"
import { buildTemplateVariablesFromLinkResponse } from "@/lib/email/link-response"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"

const BATTERY_CODE = "PRE_SESSION"
const LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000

export type CreateBatteryInstanceParams = {
  clientId: string
  practiceId: string
  practitionerProfileId: string
  assessmentCodes: string[]
  userId?: string | null
  appointmentId?: string | null
}

export type CreateBatteryInstanceResult =
  | {
      ok: true
      link: string
      expiresAt: Date
      assessmentAccessLinkId: string
      clientEmail: string | null
      templateVariables: ReturnType<typeof buildTemplateVariablesFromLinkResponse>
    }
  | { ok: false; error: string }

export async function createBatteryInstance(
  params: CreateBatteryInstanceParams
): Promise<CreateBatteryInstanceResult> {
  const clientId = params.clientId.trim()
  const practiceId = params.practiceId.trim()
  const practitionerProfileId = params.practitionerProfileId.trim()

  if (!clientId || !practitionerProfileId) {
    return { ok: false, error: "client_id and practitioner_profile_id are required." }
  }

  const resolved = await resolveBatteryChainCodes(
    clientId,
    practiceId,
    params.assessmentCodes
  )
  if (!resolved.ok) {
    return { ok: false, error: resolved.error }
  }

  const { codes: requestedCodes, smartGoals } = resolved

  if (requestedCodes.length === 0) {
    return { ok: false, error: choose("at least one assessment") }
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
    return { ok: false, error: "Client not found." }
  }

  // Its results show on that appointment's session note, so it must be this client's.
  if (params.appointmentId) {
    const [appointment] = isUuid(params.appointmentId)
      ? await db
          .select({ id: appointments.appointmentId })
          .from(appointments)
          .where(
            and(
              eq(appointments.appointmentId, params.appointmentId),
              eq(appointments.clientId, clientId),
              eq(appointments.practiceId, practiceId)
            )
          )
          .limit(1)
      : []
    if (!appointment) return { ok: false, error: "Appointment not found." }
  }

  const emailContext = await getQuestionnaireEmailContext(
    practiceId,
    practitionerProfileId
  )
  if (!emailContext) {
    return { ok: false, error: "Practice or practitioner not found." }
  }

  const definitions = await db
    .select({
      assessmentDefinitionId: assessmentDefinitions.assessmentDefinitionId,
      assessmentCode: assessmentDefinitions.assessmentCode,
    })
    .from(assessmentDefinitions)
    .where(
      and(
        eq(assessmentDefinitions.isActive, true),
        inArray(assessmentDefinitions.assessmentCode, requestedCodes)
      )
    )

  const definitionByCode = new Map(
    definitions.map((row) => [row.assessmentCode, row])
  )

  for (const code of requestedCodes) {
    if (!definitionByCode.has(code)) {
      return { ok: false, error: `${code} assessment definition is not available.` }
    }
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "")
  if (!appUrl) {
    return { ok: false, error: "Application URL is not configured." }
  }

  const expiresAt = new Date(Date.now() + LINK_TTL_MS)
  const chain = requestedCodes.map((code, index) => {
    // Later steps still get a random token so token_hash stays unique;
    // only the hash is kept. The raw value is discarded after hashing.
    const rawToken = randomBytes(32).toString("hex")
    const tokenHash = hashAssessmentToken(rawToken)
    return {
      code,
      rawToken: index === 0 ? rawToken : "",
      tokenHash,
      instanceId: "",
      accessLinkId: "",
    }
  })

  let firstAccessLinkId: string

  try {
    await db.transaction(async (tx) => {
      for (let index = 0; index < chain.length; index++) {
        const item = chain[index]
        const definition = definitionByCode.get(item.code)!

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

        item.instanceId = instance.assessmentInstanceId

        if (item.code.toUpperCase() === "BTP") {
          await createBtpInstanceElements(
            instance.assessmentInstanceId,
            smartGoals,
            definition.assessmentDefinitionId,
            tx
          )
        }

        const [link] = await tx
          .insert(assessmentAccessLinks)
          .values({
            assessmentInstanceId: instance.assessmentInstanceId,
            practiceId,
            clientId,
            tokenHash: item.tokenHash,
            expiresAt,
            accessStatus: "active",
          })
          .returning({
            assessmentAccessLinkId: assessmentAccessLinks.assessmentAccessLinkId,
          })

        item.accessLinkId = link.assessmentAccessLinkId
      }

      for (let index = 0; index < chain.length - 1; index++) {
        const item = chain[index]
        const nextItem = chain[index + 1]
        await tx
          .update(assessmentAccessLinks)
          .set({
            nextAccessLinkId: nextItem.accessLinkId,
            updatedAt: new Date(),
          })
          .where(
            eq(
              assessmentAccessLinks.assessmentAccessLinkId,
              item.accessLinkId
            )
          )
      }

      firstAccessLinkId = chain[0].accessLinkId

      const phq9 = chain.find((item) => item.code.toUpperCase() === "PHQ9")
      const gad7 = chain.find((item) => item.code.toUpperCase() === "GAD7")
      const btp = chain.find((item) => item.code.toUpperCase() === "BTP")
      const assist = chain.find((item) => item.code.toUpperCase() === "ASSIST")

      const firstItem = chain[0]
      const lastItem = chain[chain.length - 1]

      if (phq9 && gad7) {
        const [battery] = await tx
          .insert(batteryInstances)
          .values({
            practiceId,
            clientId,
            practitionerProfileId,
            batteryCode: BATTERY_CODE,
            phq9InstanceId: phq9.instanceId,
            gad7InstanceId: gad7.instanceId,
            phq9LinkId: phq9.accessLinkId,
            gad7LinkId: gad7.accessLinkId,
            btpInstanceId: btp?.instanceId ?? null,
            btpLinkId: btp?.accessLinkId ?? null,
            assistInstanceId: assist?.instanceId ?? null,
            assistLinkId: assist?.accessLinkId ?? null,
            firstLinkId: firstItem.accessLinkId,
            lastLinkId: lastItem.accessLinkId,
            status: "assigned",
          })
          .returning({ batteryInstanceId: batteryInstances.batteryInstanceId })

        await recordAudit(tx, {
          practiceId,
          userId: params.userId ?? null,
          clientId,
          eventType: "battery.created",
          entityType: "battery_instance",
          entityId: battery.batteryInstanceId,
        })
      } else {
        await recordAudit(tx, {
          practiceId,
          userId: params.userId ?? null,
          clientId,
          eventType: "battery.created",
          entityType: "assessment_access_link",
          entityId: firstAccessLinkId!,
        })
      }
    })
  } catch {
    return {
      ok: false,
      error: couldNot("create", "the questionnaire link"),
    }
  }

  const first = chain[0]
  const linkUrl = `${appUrl}/q/${first.rawToken}`

  return {
    ok: true,
    link: linkUrl,
    expiresAt,
    assessmentAccessLinkId: firstAccessLinkId!,
    clientEmail: client.email?.trim() || null,
    templateVariables: buildTemplateVariablesFromLinkResponse({
      clientFirstName: client.firstName,
        clientPreferredName: client.preferredName,
      practiceName: emailContext.practiceName,
      practitionerName: emailContext.practitionerName,
      expiresAt,
    }),
  }
}
