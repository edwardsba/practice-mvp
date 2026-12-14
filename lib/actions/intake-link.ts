"use server"

import { and, desc, eq, inArray } from "drizzle-orm"
import { revalidatePath } from "next/cache"

import {
  assessmentDefinitions,
  assessmentElements,
  assessmentInstances,
  assessmentResponses,
  auditEvents,
  claimTypes,
  claims,
  clientBackgroundInterviews,
  clientBackgrounds,
  clientMedicalContacts,
  clients,
  professionalOrganisationLinks,
  professionalOrganisations,
  professionals,
} from "@/db/schema"
import { INTAKE_ASSESSMENT_CODE } from "@/lib/assessments/definitions/intake"
import type { FormAnswers } from "@/lib/assessments/form-rules"
import { requirePractitionerContext } from "@/lib/auth"
import {
  clearClientDecision,
  sanitizeInterviewAnswers,
  setClientDecision,
} from "@/lib/client-background/interview-answers"
import {
  intakeLinkItems,
  type IntakeHeldDetails,
  type IntakeLinkItem,
} from "@/lib/client-background/intake-link-items"
import { loadMedicalContactsForClient } from "@/lib/medical-contacts/load"
import {
  ORGANISATION_BEST_MATCH_THRESHOLD,
  PROFESSIONAL_BEST_MATCH_THRESHOLD,
  rankByScore,
  scoreOrganisationMatch,
  scoreProfessionalMatch,
  splitTypedPersonName,
} from "@/lib/client-background/intake-link-match"
import { sanitizeMedicationSupervision } from "@/lib/client-background/medication"
import { db } from "@/lib/db"
import {
  upsertProfessional,
  upsertProfessionalOrganisation,
} from "@/lib/actions/contacts"

export type IntakeLinkCandidate = {
  id: string
  label: string
  score: number
  bestMatch: boolean
}

async function assertClient(clientId: string, practiceId: string) {
  const [row] = await db
    .select({ clientId: clients.clientId })
    .from(clients)
    .where(and(eq(clients.clientId, clientId), eq(clients.practiceId, practiceId)))
    .limit(1)
  return Boolean(row)
}

async function latestIntakeAnswers(
  clientId: string,
  practiceId: string
): Promise<{ instanceId: string; answers: FormAnswers } | null> {
  const [instance] = await db
    .select({
      assessmentInstanceId: assessmentInstances.assessmentInstanceId,
    })
    .from(assessmentInstances)
    .innerJoin(
      assessmentDefinitions,
      eq(
        assessmentDefinitions.assessmentDefinitionId,
        assessmentInstances.assessmentDefinitionId
      )
    )
    .where(
      and(
        eq(assessmentInstances.clientId, clientId),
        eq(assessmentInstances.practiceId, practiceId),
        eq(assessmentDefinitions.assessmentCode, INTAKE_ASSESSMENT_CODE),
        eq(assessmentInstances.status, "submitted")
      )
    )
    .orderBy(desc(assessmentInstances.submittedAt))
    .limit(1)
  if (!instance) return null

  const rows = await db
    .select({
      elementKey: assessmentElements.elementKey,
      responseValue: assessmentResponses.responseValue,
      responseOrder: assessmentResponses.responseOrder,
    })
    .from(assessmentResponses)
    .innerJoin(
      assessmentElements,
      eq(assessmentElements.assessmentElementId, assessmentResponses.assessmentElementId)
    )
    .where(
      and(
        eq(assessmentResponses.assessmentInstanceId, instance.assessmentInstanceId),
        eq(assessmentResponses.practiceId, practiceId),
        eq(assessmentResponses.clientId, clientId)
      )
    )

  const answers: FormAnswers = {}
  const ordered = [...rows].sort(
    (a, b) => (a.responseOrder ?? 0) - (b.responseOrder ?? 0)
  )
  for (const row of ordered) {
    const list = answers[row.elementKey] ?? []
    list.push(row.responseValue)
    answers[row.elementKey] = list
  }
  return { instanceId: instance.assessmentInstanceId, answers }
}

async function interviewRow(clientId: string, practiceId: string) {
  const [row] = await db
    .select({
      clientBackgroundInterviewId: clientBackgroundInterviews.clientBackgroundInterviewId,
      answersJson: clientBackgroundInterviews.answersJson,
    })
    .from(clientBackgroundInterviews)
    .where(
      and(
        eq(clientBackgroundInterviews.clientId, clientId),
        eq(clientBackgroundInterviews.practiceId, practiceId),
        eq(clientBackgroundInterviews.status, "in_progress")
      )
    )
    .limit(1)
  return row ?? null
}

function professionalFullName(row: {
  title: string | null
  firstName: string
  lastName: string
}): string {
  return [row.title, row.firstName, row.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ")
}

async function loadHeldIntakeDetails(
  clientId: string,
  practiceId: string
): Promise<IntakeHeldDetails> {
  const contacts = await loadMedicalContactsForClient(clientId, practiceId)
  const main =
    contacts.find((row) => row.isMain) ??
    (contacts.length === 1 ? contacts[0] ?? null : null)

  const [background] = await db
    .select({ medicationJson: clientBackgrounds.medicationJson })
    .from(clientBackgrounds)
    .where(
      and(
        eq(clientBackgrounds.clientId, clientId),
        eq(clientBackgrounds.practiceId, practiceId)
      )
    )
    .limit(1)
  const supervisingIds = sanitizeMedicationSupervision(
    background?.medicationJson
  ).supervisingProfessionalIds
  const supervisingRows =
    supervisingIds.length === 0
      ? []
      : await db
          .select({
            title: professionals.title,
            firstName: professionals.firstName,
            lastName: professionals.lastName,
          })
          .from(professionals)
          .where(
            and(
              eq(professionals.practiceId, practiceId),
              inArray(professionals.professionalId, supervisingIds)
            )
          )

  const claimRows = await db
    .select({
      code: claimTypes.code,
      organisationName: professionalOrganisations.organisationName,
    })
    .from(claims)
    .innerJoin(claimTypes, eq(claims.claimTypeId, claimTypes.claimTypeId))
    .leftJoin(
      professionalOrganisations,
      eq(
        professionalOrganisations.organisationId,
        claims.insuranceOrganisationId
      )
    )
    .where(
      and(
        eq(claims.clientId, clientId),
        eq(claims.practiceId, practiceId),
        eq(claims.isActive, true)
      )
    )

  const ndis = claimRows.find((row) => row.code === "ndis")

  return {
    mainContact: main
      ? {
          name: professionalFullName(main.professional),
          organisation: main.organisationName ?? null,
        }
      : null,
    supervisingNames: supervisingRows.map((row) => professionalFullName(row)),
    medicalContactNames: contacts.map((row) =>
      professionalFullName(row.professional)
    ),
    insurerOrganisationNames: claimRows
      .filter((row) => row.code === "insurer" && row.organisationName)
      .map((row) => row.organisationName as string),
    planManagerOrganisationName: ndis?.organisationName ?? null,
  }
}

export async function loadIntakeLinkStateAction(clientId: string): Promise<{
  items: IntakeLinkItem[]
  error?: string
}> {
  const context = await requirePractitionerContext()
  if (!(await assertClient(clientId, context.practiceId))) {
    return { items: [], error: "Client was not found." }
  }
  const interview = await interviewRow(clientId, context.practiceId)
  const latest = await latestIntakeAnswers(clientId, context.practiceId)
  if (!latest) return { items: [] }
  const decisions = interview
    ? sanitizeInterviewAnswers(interview.answersJson).clientDecisions
    : {}
  const held = await loadHeldIntakeDetails(clientId, context.practiceId)
  return {
    items: intakeLinkItems(latest.instanceId, latest.answers, decisions, held),
  }
}

export async function searchIntakeLinkCandidatesAction(input: {
  clientId: string
  item: string
  query: string
}): Promise<{ candidates: IntakeLinkCandidate[]; error?: string }> {
  const context = await requirePractitionerContext()
  if (!(await assertClient(input.clientId, context.practiceId))) {
    return { candidates: [], error: "Client was not found." }
  }
  const latest = await latestIntakeAnswers(input.clientId, context.practiceId)
  if (!latest) return { candidates: [] }
  const interview = await interviewRow(input.clientId, context.practiceId)
  const items = intakeLinkItems(
    latest.instanceId,
    latest.answers,
    interview ? sanitizeInterviewAnswers(interview.answersJson).clientDecisions : {}
  )
  const target = items.find((row) => row.item === input.item)
  if (!target) return { candidates: [] }
  const query = input.query.trim().toLowerCase()

  if (target.kind === "professional") {
    const rows = await db
      .select({
        professionalId: professionals.professionalId,
        firstName: professionals.firstName,
        lastName: professionals.lastName,
        title: professionals.title,
      })
      .from(professionals)
      .where(
        and(
          eq(professionals.practiceId, context.practiceId),
          eq(professionals.isActive, true)
        )
      )
    const links = await db
      .select({
        professionalId: professionalOrganisationLinks.professionalId,
        organisationName: professionalOrganisations.organisationName,
      })
      .from(professionalOrganisationLinks)
      .innerJoin(
        professionalOrganisations,
        eq(
          professionalOrganisations.organisationId,
          professionalOrganisationLinks.organisationId
        )
      )
      .where(eq(professionalOrganisations.practiceId, context.practiceId))
    const orgByPro = new Map<string, string>()
    for (const link of links) {
      if (!orgByPro.has(link.professionalId)) {
        orgByPro.set(link.professionalId, link.organisationName)
      }
    }
    const scored = rows
      .map((row) => {
        const organisation = orgByPro.get(row.professionalId) ?? null
        const label = [
          [row.title, row.firstName, row.lastName].filter(Boolean).join(" "),
          organisation,
        ]
          .filter(Boolean)
          .join(", ")
        return {
          id: row.professionalId,
          label,
          firstName: row.firstName,
          lastName: row.lastName,
          organisation,
        }
      })
      .filter((row) => !query || row.label.toLowerCase().includes(query))
    const ranked = rankByScore(scored, (row) =>
      scoreProfessionalMatch(target.name, target.clinic, row)
    )
    return {
      candidates: ranked.map((row) => ({
        id: row.id,
        label: row.label,
        score: row.score,
        bestMatch: row.bestMatch && row.score >= PROFESSIONAL_BEST_MATCH_THRESHOLD,
      })),
    }
  }

  const orgs = await db
    .select({
      organisationId: professionalOrganisations.organisationId,
      organisationName: professionalOrganisations.organisationName,
    })
    .from(professionalOrganisations)
    .where(
      and(
        eq(professionalOrganisations.practiceId, context.practiceId),
        eq(professionalOrganisations.isActive, true)
      )
    )
  const filtered = orgs
    .filter((row) => !query || row.organisationName.toLowerCase().includes(query))
    .map((row) => ({
      id: row.organisationId,
      label: row.organisationName,
    }))
  const ranked = filtered
    .map((row) => ({
      ...row,
      score: scoreOrganisationMatch(target.name, row.label),
      bestMatch: false,
    }))
    .sort((a, b) => b.score - a.score)
  if (ranked[0] && ranked[0].score >= ORGANISATION_BEST_MATCH_THRESHOLD) {
    ranked[0].bestMatch = true
  }
  return { candidates: ranked }
}

async function recordDecision(input: {
  clientId: string
  practiceId: string
  userId: string
  fieldKey: string
  choice: "used" | "kept"
  recordId?: string | null
  eventType: "intake_item.linked" | "intake_item.dismissed"
  entityType: string
  entityId: string
}) {
  const interview = await interviewRow(input.clientId, input.practiceId)
  if (!interview) return { error: "There is no background interview in progress." }
  const answers = setClientDecision(
    sanitizeInterviewAnswers(interview.answersJson),
    input.fieldKey,
    input.choice,
    new Date().toISOString(),
    input.recordId
  )
  await db
    .update(clientBackgroundInterviews)
    .set({ answersJson: answers, updatedAt: new Date() })
    .where(
      eq(
        clientBackgroundInterviews.clientBackgroundInterviewId,
        interview.clientBackgroundInterviewId
      )
    )
  await db.insert(auditEvents).values({
    practiceId: input.practiceId,
    clientId: input.clientId,
    userId: input.userId,
    eventType: input.eventType,
    entityType: input.entityType,
    entityId: input.entityId,
    actorMetadataJson: { field: input.fieldKey.split(".").slice(2).join(".") },
  })
  revalidatePath(`/clients/${input.clientId}/background/interview`)
  revalidatePath(`/clients/${input.clientId}/background`)
  return {}
}

async function ensureMedicalContact(input: {
  clientId: string
  practiceId: string
  professionalId: string
  isMain: boolean
}): Promise<{ medicalContactId: string } | { error: string }> {
  const [professional] = await db
    .select({ professionalId: professionals.professionalId })
    .from(professionals)
    .where(
      and(
        eq(professionals.professionalId, input.professionalId),
        eq(professionals.practiceId, input.practiceId)
      )
    )
    .limit(1)
  if (!professional) return { error: "Professional was not found." }

  const [existing] = await db
    .select({
      medicalContactId: clientMedicalContacts.medicalContactId,
      isMain: clientMedicalContacts.isMain,
    })
    .from(clientMedicalContacts)
    .where(
      and(
        eq(clientMedicalContacts.clientId, input.clientId),
        eq(clientMedicalContacts.practiceId, input.practiceId),
        eq(clientMedicalContacts.professionalId, input.professionalId)
      )
    )
    .limit(1)

  if (input.isMain) {
    await db
      .update(clientMedicalContacts)
      .set({ isMain: false, updatedAt: new Date() })
      .where(
        and(
          eq(clientMedicalContacts.clientId, input.clientId),
          eq(clientMedicalContacts.practiceId, input.practiceId),
          eq(clientMedicalContacts.isMain, true)
        )
      )
  }

  if (existing) {
    if (input.isMain && !existing.isMain) {
      await db
        .update(clientMedicalContacts)
        .set({ isMain: true, updatedAt: new Date() })
        .where(eq(clientMedicalContacts.medicalContactId, existing.medicalContactId))
    }
    return { medicalContactId: existing.medicalContactId }
  }

  const [created] = await db
    .insert(clientMedicalContacts)
    .values({
      clientId: input.clientId,
      practiceId: input.practiceId,
      professionalId: input.professionalId,
      isMain: input.isMain,
    })
    .returning({ medicalContactId: clientMedicalContacts.medicalContactId })
  return { medicalContactId: created.medicalContactId }
}

async function claimTypeIdByName(practiceId: string, name: string) {
  const rows = await db
    .select({
      claimTypeId: claimTypes.claimTypeId,
      claimTypeName: claimTypes.claimTypeName,
    })
    .from(claimTypes)
    .where(and(eq(claimTypes.practiceId, practiceId), eq(claimTypes.isActive, true)))
  return (
    rows.find((row) => row.claimTypeName.trim().toLowerCase() === name.toLowerCase())
      ?.claimTypeId ?? null
  )
}

export async function dismissIntakeLinkAction(input: {
  clientId: string
  fieldKey: string
}): Promise<{ error?: string }> {
  const context = await requirePractitionerContext()
  if (!(await assertClient(input.clientId, context.practiceId))) {
    return { error: "Client was not found." }
  }
  if (!input.fieldKey.startsWith("intake.")) return { error: "Unknown item." }
  return recordDecision({
    clientId: input.clientId,
    practiceId: context.practiceId,
    userId: context.userId,
    fieldKey: input.fieldKey,
    choice: "kept",
    eventType: "intake_item.dismissed",
    entityType: "assessment_instance",
    entityId: input.fieldKey.split(".")[1] ?? input.clientId,
  })
}

export async function undoIntakeLinkAction(input: {
  clientId: string
  fieldKey: string
}): Promise<{ error?: string }> {
  const context = await requirePractitionerContext()
  if (!(await assertClient(input.clientId, context.practiceId))) {
    return { error: "Client was not found." }
  }
  const interview = await interviewRow(input.clientId, context.practiceId)
  if (!interview) return { error: "There is no background interview in progress." }
  const answers = clearClientDecision(
    sanitizeInterviewAnswers(interview.answersJson),
    input.fieldKey
  )
  await db
    .update(clientBackgroundInterviews)
    .set({ answersJson: answers, updatedAt: new Date() })
    .where(
      eq(
        clientBackgroundInterviews.clientBackgroundInterviewId,
        interview.clientBackgroundInterviewId
      )
    )
  revalidatePath(`/clients/${input.clientId}/background/interview`)
  return {}
}

export async function linkIntakeItemAction(input: {
  clientId: string
  item: string
  fieldKey: string
  targetId?: string
  createNew?: boolean
  newName?: string
  newClinic?: string
  insurerKind?: "WorkCover" | "Private"
  makeMain?: boolean
}): Promise<{ error?: string; needsMainConfirm?: boolean; mainName?: string }> {
  const context = await requirePractitionerContext()
  if (!(await assertClient(input.clientId, context.practiceId))) {
    return { error: "Client was not found." }
  }
  const latest = await latestIntakeAnswers(input.clientId, context.practiceId)
  if (!latest) return { error: "No intake answers were found." }
  const items = intakeLinkItems(latest.instanceId, latest.answers, {})
  const target = items.find((row) => row.item === input.item)
  if (!target) return { error: "Unknown item." }

  let recordId: string | null = null
  let entityType = "client_medical_contact"

  if (target.kind === "professional") {
    let professionalId = input.targetId ?? null
    if (input.createNew) {
      const split = splitTypedPersonName(input.newName?.trim() || target.name)
      const links: { organisationId: string }[] = []
      const clinic = (input.newClinic ?? target.clinic).trim()
      if (clinic) {
        const [existingOrg] = await db
          .select({ organisationId: professionalOrganisations.organisationId })
          .from(professionalOrganisations)
          .where(
            and(
              eq(professionalOrganisations.practiceId, context.practiceId),
              eq(professionalOrganisations.organisationName, clinic)
            )
          )
          .limit(1)
        let organisationId: string | undefined = existingOrg?.organisationId
        if (!organisationId) {
          const created = await upsertProfessionalOrganisation(context.practiceId, {
            organisationName: clinic,
          })
          if ("error" in created && created.error) return { error: created.error }
          organisationId =
            "organisationId" in created
              ? created.organisationId ?? undefined
              : undefined
        }
        if (organisationId) links.push({ organisationId })
      }
      const saved = await upsertProfessional(context.practiceId, {
        firstName: split.firstName,
        lastName: split.lastName,
        title: split.title,
        organisationLinks: links,
      })
      if ("error" in saved && saved.error) return { error: saved.error }
      professionalId =
        "professionalId" in saved ? saved.professionalId ?? null : null
    }
    if (!professionalId) return { error: "Choose a professional." }

    if (target.item === "gp") {
      const mains = await db
        .select({
          professionalId: clientMedicalContacts.professionalId,
          isMain: clientMedicalContacts.isMain,
        })
        .from(clientMedicalContacts)
        .where(
          and(
            eq(clientMedicalContacts.clientId, input.clientId),
            eq(clientMedicalContacts.practiceId, context.practiceId),
            eq(clientMedicalContacts.isMain, true)
          )
        )
      const otherMain = mains.find((row) => row.professionalId !== professionalId)
      if (otherMain && input.makeMain !== true) {
        const [pro] = await db
          .select({
            firstName: professionals.firstName,
            lastName: professionals.lastName,
            title: professionals.title,
          })
          .from(professionals)
          .where(eq(professionals.professionalId, professionalId))
          .limit(1)
        const mainName = [pro?.title, pro?.firstName, pro?.lastName]
          .filter(Boolean)
          .join(" ")
        return { needsMainConfirm: true, mainName: mainName || target.name }
      }
    }

    const linked = await ensureMedicalContact({
      clientId: input.clientId,
      practiceId: context.practiceId,
      professionalId,
      isMain: target.item === "gp",
    })
    if ("error" in linked) return { error: linked.error }
    recordId = linked.medicalContactId

    if (target.item.startsWith("prescriber.")) {
      const [background] = await db
        .select({
          clientBackgroundId: clientBackgrounds.clientBackgroundId,
          medicationJson: clientBackgrounds.medicationJson,
        })
        .from(clientBackgrounds)
        .where(
          and(
            eq(clientBackgrounds.clientId, input.clientId),
            eq(clientBackgrounds.practiceId, context.practiceId)
          )
        )
        .limit(1)
      const current = sanitizeMedicationSupervision(background?.medicationJson)
      const ids = current.supervisingProfessionalIds.includes(professionalId)
        ? current.supervisingProfessionalIds
        : [...current.supervisingProfessionalIds, professionalId]
      const nextJson = {
        takingMedication: current.takingMedication ?? "yes",
        supervisingProfessionalIds: ids,
      }
      if (background) {
        await db
          .update(clientBackgrounds)
          .set({ medicationJson: nextJson, updatedAt: new Date() })
          .where(eq(clientBackgrounds.clientBackgroundId, background.clientBackgroundId))
      } else {
        await db.insert(clientBackgrounds).values({
          clientId: input.clientId,
          practiceId: context.practiceId,
          medicationJson: nextJson,
        })
      }
    }
  } else {
    let organisationId = input.targetId ?? null
    if (input.createNew) {
      const name = (input.newName?.trim() || target.name).trim()
      const created = await upsertProfessionalOrganisation(context.practiceId, {
        organisationName: name,
      })
      if ("error" in created && created.error) return { error: created.error }
      organisationId =
        "organisationId" in created ? created.organisationId ?? null : null
    }
    if (!organisationId) return { error: "Choose an organisation." }
    const [org] = await db
      .select({ organisationId: professionalOrganisations.organisationId })
      .from(professionalOrganisations)
      .where(
        and(
          eq(professionalOrganisations.organisationId, organisationId),
          eq(professionalOrganisations.practiceId, context.practiceId)
        )
      )
      .limit(1)
    if (!org) return { error: "Organisation was not found." }

    if (target.item === "plan_manager") {
      const rows = await db
        .select({
          claimId: claims.claimId,
          planManagement: claims.planManagement,
          code: claimTypes.code,
        })
        .from(claims)
        .innerJoin(claimTypes, eq(claims.claimTypeId, claimTypes.claimTypeId))
        .where(
          and(
            eq(claims.clientId, input.clientId),
            eq(claims.practiceId, context.practiceId),
            eq(claims.isActive, true)
          )
        )
      const ndis = rows.find((row) => row.code === "ndis")
      if (!ndis || ndis.planManagement !== "plan_managed") {
        return { error: "The NDIS claim is not plan managed." }
      }
      await db
        .update(claims)
        .set({
          insuranceOrganisationId: organisationId,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(claims.claimId, ndis.claimId),
            eq(claims.practiceId, context.practiceId)
          )
        )
      recordId = ndis.claimId
      entityType = "claim"
    } else {
      const typeName =
        target.item === "health_fund"
          ? "Private health insurance"
          : input.insurerKind === "Private"
            ? "Private"
            : "WorkCover"
      if (target.item === "insurer" && input.insurerKind !== "Private" && input.insurerKind !== "WorkCover") {
        return { error: "Choose WorkCover or Private." }
      }
      const claimTypeId = await claimTypeIdByName(context.practiceId, typeName)
      if (!claimTypeId) return { error: "That claim type is not set up." }
      const [created] = await db
        .insert(claims)
        .values({
          practiceId: context.practiceId,
          clientId: input.clientId,
          claimTypeId,
          insuranceOrganisationId: organisationId,
          insuranceReferenceNumber:
            target.item === "insurer" ? target.claimNumber || null : null,
        })
        .returning({ claimId: claims.claimId })
      recordId = created.claimId
      entityType = "claim"
    }
  }

  return recordDecision({
    clientId: input.clientId,
    practiceId: context.practiceId,
    userId: context.userId,
    fieldKey: target.fieldKey,
    choice: "used",
    recordId,
    eventType: "intake_item.linked",
    entityType,
    entityId: recordId ?? input.clientId,
  })
}
