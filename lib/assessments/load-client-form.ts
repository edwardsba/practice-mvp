import { and, eq } from "drizzle-orm"

import {
  assessmentAccessLinks,
  assessmentDefinitions,
  assessmentInstances,
  claimTypes,
  claims,
  clientBackgrounds,
  clientEmergencyContacts,
  clients,
  practices,
} from "@/db/schema"
import { recordAudit } from "@/lib/audit/record"
import { loadCurrentAgreementVersion } from "@/lib/agreement/load"
import type { AgreementBlock } from "@/lib/agreement/types"
import { buildIntakePrefill } from "@/lib/assessments/intake-prefill"
import { loadMedicalContactsForClient } from "@/lib/medical-contacts/load"
import { asc } from "drizzle-orm"
import { clientFacingNameOf } from "@/lib/assessments/assessment-names"
import {
  loadBatteryNavContext,
  type BatteryNavContext,
} from "@/lib/assessments/battery-nav"
import { loadFormDefinitionByCode } from "@/lib/assessments/load-form-definition"
import type { ClientFormLayout } from "@/lib/assessments/client-layout"
import { definitionUsesSharedClientForm } from "@/lib/assessments/needs-shared-client-form"
import {
  INTAKE_ASSESSMENT_CODE,
  INTAKE_ELEMENTS,
} from "@/lib/assessments/definitions/intake"
import type { FormAnswers, FormElement } from "@/lib/assessments/form-rules"
import { db } from "@/lib/db"

export const AGREEMENT_ASSESSMENT_CODE = "AGREEMENT"

export type ClientFormAgreement = {
  versionId: string
  versionNumber: number
  isDraft: boolean
  blocks: AgreementBlock[]
}

export type ClientFormQuestionnaire = {
  practiceName: string
  /** Client-facing name (AT-2). */
  assessmentName: string
  /** AT-5 instructions; empty when none. */
  introText: string
  assessmentCode: string
  clientLayout: ClientFormLayout
  clientId: string
  instanceId: string
  elements: FormElement[]
  /** Intake pre-fill from the client's own record. Empty for other forms. */
  initialAnswers?: FormAnswers
  /** Medicare / NDIS on-file display, and the pre-filled date of birth. */
  intakeOnFile?: {
    medicareLabel: string | null
    ndisLabel: string | null
    dateOfBirth: string | null
  }
  /** Current agreement text for AGREEMENT forms (CP-12). */
  agreement?: ClientFormAgreement
  /** Multi-step link position (same as questionnaire loader). */
  batteryNav: BatteryNavContext
  /** Client date of birth, only when a history list needs it for age entry. */
  clientDateOfBirth?: string | null
}

function isLinkUsable(accessStatus: string, expiresAt: Date) {
  if (expiresAt.getTime() <= Date.now()) {
    return false
  }
  return accessStatus === "active"
}

/**
 * Load the shared form definition for a client access link.
 * Same link checks as the client questionnaire loader (active / not expired / opened_at).
 * Returns ok:false when the link is unusable or the definition is radio-only
 * (those stay on the legacy questionnaire path).
 */
export async function loadClientFormForToken(
  accessLinkId: string,
  scope?: { practiceId: string; clientId: string }
): Promise<{ ok: true; data: ClientFormQuestionnaire } | { ok: false }> {
  const [accessLink] = await db
    .select()
    .from(assessmentAccessLinks)
    .where(eq(assessmentAccessLinks.assessmentAccessLinkId, accessLinkId))
    .limit(1)

  if (
    !accessLink ||
    !isLinkUsable(accessLink.accessStatus, accessLink.expiresAt)
  ) {
    return { ok: false }
  }

  if (
    scope &&
    (accessLink.practiceId !== scope.practiceId ||
      accessLink.clientId !== scope.clientId)
  ) {
    return { ok: false }
  }

  if (!accessLink.openedAt) {
    await db.transaction(async (tx) => {
      await tx
        .update(assessmentAccessLinks)
        .set({
          openedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(
          eq(
            assessmentAccessLinks.assessmentAccessLinkId,
            accessLink.assessmentAccessLinkId
          )
        )

      await recordAudit(tx, {
        practiceId: accessLink.practiceId,
        userId: null,
        clientId: accessLink.clientId,
        eventType: "assessment_link.opened",
        entityType: "assessment_access_link",
        entityId: accessLink.assessmentAccessLinkId,
      })
    })
  }

  const [instance] = await db
    .select({
      assessmentInstanceId: assessmentInstances.assessmentInstanceId,
      assessmentDefinitionId: assessmentInstances.assessmentDefinitionId,
      clientId: assessmentInstances.clientId,
    })
    .from(assessmentInstances)
    .where(
      eq(assessmentInstances.assessmentInstanceId, accessLink.assessmentInstanceId)
    )
    .limit(1)

  if (!instance) {
    return { ok: false }
  }

  const [definitionMeta] = await db
    .select({
      assessmentCode: assessmentDefinitions.assessmentCode,
      nickname: assessmentDefinitions.nickname,
      formalName: assessmentDefinitions.formalName,
      clientFacingName: assessmentDefinitions.clientFacingName,
      clientCompletable: assessmentDefinitions.clientCompletable,
    })
    .from(assessmentDefinitions)
    .where(
      eq(
        assessmentDefinitions.assessmentDefinitionId,
        instance.assessmentDefinitionId
      )
    )
    .limit(1)

  if (!definitionMeta) {
    return { ok: false }
  }

  const loaded = await loadFormDefinitionByCode(definitionMeta.assessmentCode)
  if (!loaded || !definitionUsesSharedClientForm(loaded.elements)) {
    return { ok: false }
  }

  const [practice] = await db
    .select({ practiceName: practices.practiceName })
    .from(practices)
    .where(eq(practices.practiceId, accessLink.practiceId))
    .limit(1)

  if (!practice) {
    return { ok: false }
  }

  const batteryNav = await loadBatteryNavContext(accessLink.assessmentAccessLinkId)

  let agreement: ClientFormAgreement | undefined
  if (definitionMeta.assessmentCode === AGREEMENT_ASSESSMENT_CODE) {
    const current = await loadCurrentAgreementVersion(accessLink.practiceId)
    if (!current) {
      return { ok: false }
    }
    agreement = {
      versionId: current.agreementVersionId,
      versionNumber: current.versionNumber,
      isDraft: current.isDraft,
      blocks: current.bodyJson,
    }
  }

  let initialAnswers: FormAnswers | undefined
  let intakeOnFile: ClientFormQuestionnaire["intakeOnFile"]
  if (definitionMeta.assessmentCode === INTAKE_ASSESSMENT_CODE) {
    const [client] = await db
      .select({
        firstName: clients.firstName,
        lastName: clients.lastName, preferredName: clients.preferredName,
        dateOfBirth: clients.dateOfBirth,
        phone: clients.phone,
        email: clients.email,
        address: clients.address,
        reminderOptOut: clients.reminderOptOut,
        preSessionOptOut: clients.preSessionOptOut,
      })
      .from(clients)
      .where(
        and(
          eq(clients.clientId, instance.clientId),
          eq(clients.practiceId, accessLink.practiceId)
        )
      )
      .limit(1)
    if (client) {
      const claimRows = await db
        .select({
          code: claimTypes.code,
          medicareCardNumber: claims.medicareCardNumber,
          medicareIrn: claims.medicareIrn,
          medicareExpiry: claims.medicareExpiry,
          insuranceReferenceNumber: claims.insuranceReferenceNumber,
          planManagement: claims.planManagement,
        })
        .from(claims)
        .innerJoin(claimTypes, eq(claims.claimTypeId, claimTypes.claimTypeId))
        .where(
          and(
            eq(claims.clientId, instance.clientId),
            eq(claims.practiceId, accessLink.practiceId),
            eq(claims.isActive, true)
          )
        )
      const medicareRow = claimRows.find((row) => row.code === "medicare") ?? null
      const ndisRow = claimRows.find((row) => row.code === "ndis") ?? null
      const emergencyContacts = await db
        .select({
          contactId: clientEmergencyContacts.contactId,
          name: clientEmergencyContacts.name,
          role: clientEmergencyContacts.role,
          phone: clientEmergencyContacts.phone,
        })
        .from(clientEmergencyContacts)
        .where(
          and(
            eq(clientEmergencyContacts.clientId, instance.clientId),
            eq(clientEmergencyContacts.practiceId, accessLink.practiceId)
          )
        )
        .orderBy(asc(clientEmergencyContacts.displayOrder))
      const medical = await loadMedicalContactsForClient(
        instance.clientId,
        accessLink.practiceId
      )
      const main = medical.find((row) => row.isMain) ?? null
      const [background] = await db
        .select({ medicationJson: clientBackgrounds.medicationJson })
        .from(clientBackgrounds)
        .where(
          and(
            eq(clientBackgrounds.clientId, instance.clientId),
            eq(clientBackgrounds.practiceId, accessLink.practiceId)
          )
        )
        .limit(1)
      const medication =
        background?.medicationJson &&
        typeof background.medicationJson === "object" &&
        !Array.isArray(background.medicationJson)
          ? (background.medicationJson as Record<string, unknown>).takingMedication
          : null
      const takingMedication =
        medication === "yes" || medication === "no" || medication === true || medication === false
          ? medication
          : null
      const prefill = buildIntakePrefill({
        firstName: client.firstName,
        lastName: client.lastName,
        preferredName: client.preferredName,
        dateOfBirth: client.dateOfBirth,
        phone: client.phone,
        email: client.email,
        address: client.address,
        reminderOptOut: client.reminderOptOut,
        preSessionOptOut: client.preSessionOptOut,
        medicare: medicareRow
          ? {
              cardNumber: medicareRow.medicareCardNumber,
              irn: medicareRow.medicareIrn,
              expiry: medicareRow.medicareExpiry,
            }
          : null,
        ndis: ndisRow
          ? {
              number: ndisRow.insuranceReferenceNumber,
              planManagement: ndisRow.planManagement,
            }
          : null,
        emergencyContacts,
        mainMedicalContact: main
          ? {
              firstName: main.professional.firstName,
              lastName: main.professional.lastName,
              organisation: main.organisationName ?? null,
            }
          : null,
        otherMedicalContacts: medical
          .filter((row) => row.medicalContactId !== main?.medicalContactId)
          .map((row) => ({
            firstName: row.professional.firstName,
            lastName: row.professional.lastName,
            profession: row.professional.professionName,
            organisation: row.organisationName ?? null,
          })),
        takingMedication,
      })
      initialAnswers = prefill.answers
      intakeOnFile = {
        medicareLabel: prefill.medicareOnFile,
        ndisLabel: prefill.ndisOnFile,
        dateOfBirth: prefill.prefilledDateOfBirth,
      }
    }
  }

  let clientDateOfBirth: string | null = null
  if (loaded.elements.some((element) => element.elementType === "history_list")) {
    const [client] = await db
      .select({ dateOfBirth: clients.dateOfBirth })
      .from(clients)
      .where(
        and(
          eq(clients.clientId, instance.clientId),
          eq(clients.practiceId, accessLink.practiceId),
          eq(clients.isActive, true)
        )
      )
      .limit(1)
    clientDateOfBirth = client?.dateOfBirth ?? null
  }

  return {
    ok: true,
    data: {
      practiceName: practice.practiceName,
      assessmentName: clientFacingNameOf(definitionMeta),
      introText: loaded.instructions?.trim() ?? "",
      assessmentCode: definitionMeta.assessmentCode,
      clientLayout: loaded.clientLayout,
      clientId: instance.clientId,
      instanceId: instance.assessmentInstanceId,
      elements:
        definitionMeta.assessmentCode === INTAKE_ASSESSMENT_CODE
          ? loaded.elements.map((element) => {
              const source = INTAKE_ELEMENTS.find(
                (item) => item.elementKey === element.elementKey
              )
              const requiredForAdd = source?.listConfig?.requiredForAdd
              if (!requiredForAdd || !element.listConfig) return element
              return {
                ...element,
                listConfig: { ...element.listConfig, requiredForAdd },
              }
            })
          : loaded.elements,
      initialAnswers,
      intakeOnFile,
      agreement,
      batteryNav,
      clientDateOfBirth,
    },
  }
}

/**
 * Whether the assessment code should use the shared client form (not the legacy
 * radio questionnaire). Uses the live definition when available.
 */
export async function assessmentUsesSharedClientForm(
  assessmentCode: string
): Promise<boolean> {
  const loaded = await loadFormDefinitionByCode(assessmentCode)
  if (!loaded) return false
  return definitionUsesSharedClientForm(loaded.elements)
}
