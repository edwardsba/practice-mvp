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
  sanitizeInterviewAnswers,
  setClientDecision,
  setSavedClientDecision,
  type ClientDecisionRestore,
} from "@/lib/client-background/interview-answers"
import { intakeDecisionCanUndo } from "@/lib/client-background/client-decision-undo"
import { undoClientDecision } from "@/lib/client-background/undo-client-decision"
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
} from "@/lib/client-background/intake-link-match"
import { sanitizeMedicationSupervision } from "@/lib/client-background/medication"
import { planIntakePrescriberLink } from "@/lib/client-background/intake-prescriber-link"
import { db } from "@/lib/db"

type LinkDb = typeof db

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

async function interviewRow(clientId: string, practiceId: string, executor: LinkDb = db) {
  const [row] = await executor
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
  const main = contacts.find((row) => row.isMain) ?? null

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
  const supervisingId = sanitizeMedicationSupervision(
    background?.medicationJson,
    contacts.map((row) => row.professionalId)
  ).supervisingProfessionalId
  const supervisingRows = supervisingId
    ? await db
        .select({
          title: professionals.title,
          firstName: professionals.firstName,
          lastName: professionals.lastName,
        })
        .from(professionals)
        .where(
          and(
            eq(professionals.practiceId, practiceId),
            eq(professionals.professionalId, supervisingId)
          )
        )
    : []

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
    items: intakeLinkItems(latest.instanceId, latest.answers, decisions, held).map((item) => ({
      ...item,
      canUndo: intakeDecisionCanUndo(decisions[item.fieldKey]),
    })),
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
  restore?: ClientDecisionRestore
  eventType: "intake_item.linked" | "intake_item.dismissed"
  entityType: string
  entityId: string
  executor?: LinkDb
}) {
  const executor = input.executor ?? db
  const interview = await interviewRow(input.clientId, input.practiceId, executor)
  if (!interview) return { error: "There is no background interview in progress." }
  const current = sanitizeInterviewAnswers(interview.answersJson)
  const answers =
    input.choice === "used" && input.recordId && input.restore
      ? setSavedClientDecision(
          current,
          input.fieldKey,
          new Date().toISOString(),
          input.recordId,
          input.restore
        )
      : input.choice === "kept"
        ? setClientDecision(current, input.fieldKey, "kept", new Date().toISOString())
        : current
  if (input.choice === "used" && (!input.recordId || !input.restore)) {
    return { error: "Could not save this link." }
  }
  await executor
    .update(clientBackgroundInterviews)
    .set({ answersJson: answers, updatedAt: new Date() })
    .where(
      eq(
        clientBackgroundInterviews.clientBackgroundInterviewId,
        interview.clientBackgroundInterviewId
      )
    )
  await executor.insert(auditEvents).values({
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
  executor?: LinkDb
}): Promise<{ medicalContactId: string; created: boolean; previousMainProfessionalId: string | null } | { error: string }> {
  const executor = input.executor ?? db
  const [professional] = await executor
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

  const [existing] = await executor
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

  const mains = await executor
    .select({ professionalId: clientMedicalContacts.professionalId })
    .from(clientMedicalContacts)
    .where(
      and(
        eq(clientMedicalContacts.clientId, input.clientId),
        eq(clientMedicalContacts.practiceId, input.practiceId),
        eq(clientMedicalContacts.isMain, true)
      )
    )
  const previousMainProfessionalId = mains[0]?.professionalId ?? null

  if (input.isMain) {
    await executor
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
      await executor
        .update(clientMedicalContacts)
        .set({ isMain: true, updatedAt: new Date() })
        .where(eq(clientMedicalContacts.medicalContactId, existing.medicalContactId))
    }
    return {
      medicalContactId: existing.medicalContactId,
      created: false,
      previousMainProfessionalId,
    }
  }

  const [created] = await executor
    .insert(clientMedicalContacts)
    .values({
      clientId: input.clientId,
      practiceId: input.practiceId,
      professionalId: input.professionalId,
      isMain: input.isMain,
    })
    .returning({ medicalContactId: clientMedicalContacts.medicalContactId })
  return {
    medicalContactId: created.medicalContactId,
    created: true,
    previousMainProfessionalId,
  }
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
  const result = await undoClientDecision({
    clientId: input.clientId,
    practiceId: context.practiceId,
    userId: context.userId,
    fieldKey: input.fieldKey,
  })
  if (result.error) return { error: result.error }
  revalidatePath(`/clients/${input.clientId}/background/interview`)
  revalidatePath(`/clients/${input.clientId}/background`)
  return {}
}

export async function linkIntakeItemAction(input: {
  clientId: string
  item: string
  fieldKey: string
  targetId?: string
  insurerKind?: "WorkCover" | "Private"
  makeMain?: boolean
  replacePrescriber?: boolean
}): Promise<{
  error?: string
  needsMainConfirm?: boolean
  mainName?: string
  needsPrescriberReplace?: boolean
  currentPrescriberName?: string
  nextPrescriberName?: string
}> {
  const context = await requirePractitionerContext()
  if (!(await assertClient(input.clientId, context.practiceId))) {
    return { error: "Client was not found." }
  }
  try {
  const latest = await latestIntakeAnswers(input.clientId, context.practiceId)
  if (!latest) return { error: "No intake answers were found." }
  const items = intakeLinkItems(latest.instanceId, latest.answers, {})
  const target = items.find((row) => row.item === input.item)
  if (!target) return { error: "Unknown item." }

  let recordId: string | null = null
  const entityType = "client_medical_contact"
  let restore: ClientDecisionRestore | undefined

  if (target.kind === "professional") {
    const professionalId = input.targetId ?? null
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

    if (target.item.startsWith("prescriber.")) {
      const contacts = await loadMedicalContactsForClient(
        input.clientId,
        context.practiceId
      )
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
      const current = sanitizeMedicationSupervision(
        background?.medicationJson,
        contacts.map((row) => row.professionalId)
      )
      const plan = planIntakePrescriberLink(
        current.supervisingProfessionalId,
        professionalId,
        input.replacePrescriber === true
      )
      if (plan.status === "needs-confirm") {
        const nameIds = [plan.supervisingProfessionalId, professionalId]
        const nameRows = await db
          .select({
            professionalId: professionals.professionalId,
            title: professionals.title,
            firstName: professionals.firstName,
            lastName: professionals.lastName,
          })
          .from(professionals)
          .where(
            and(
              eq(professionals.practiceId, context.practiceId),
              inArray(professionals.professionalId, nameIds)
            )
          )
        const nameOf = (id: string) => {
          const row = nameRows.find((item) => item.professionalId === id)
          return row ? professionalFullName(row) : ""
        }
        return {
          needsPrescriberReplace: true,
          currentPrescriberName: nameOf(plan.supervisingProfessionalId),
          nextPrescriberName: nameOf(professionalId),
        }
      }
    }

    return await db.transaction(async (tx) => {
    const linked = await ensureMedicalContact({
      clientId: input.clientId,
      practiceId: context.practiceId,
      professionalId,
      isMain: target.item === "gp",
      executor: tx as unknown as LinkDb,
    })
    if ("error" in linked) return { error: linked.error }
    recordId = linked.medicalContactId
    const interviewBefore = await interviewRow(
      input.clientId,
      context.practiceId,
      tx as unknown as LinkDb
    )
    const priorDecisions = interviewBefore
      ? sanitizeInterviewAnswers(interviewBefore.answersJson).clientDecisions
      : {}
    const contactCreatedByLink =
      linked.created ||
      Object.values(priorDecisions).some((decision) => {
        const prior = decision.restore
        if (!prior) return false
        if (prior.kind === "prescriber") {
          return prior.createdContact && prior.medicalContactId === linked.medicalContactId
        }
        if (prior.kind === "gp" || prior.kind === "professional") {
          return (
            (prior.createdContact || prior.contactCreatedByLink) &&
            prior.medicalContactId === linked.medicalContactId
          )
        }
        return false
      })

    if (target.item.startsWith("prescriber.")) {
      const [background] = await tx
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
      restore = {
        kind: "prescriber",
        previousProfessionalId: current.supervisingProfessionalId,
        previousTakingMedication: current.takingMedication,
        createdContact: linked.created,
        linkedProfessionalId: professionalId,
        medicalContactId: linked.medicalContactId,
      }
      const nextJson = {
        takingMedication: current.takingMedication ?? "yes",
        supervisingProfessionalId: professionalId,
      }
      if (background) {
        await tx
          .update(clientBackgrounds)
          .set({ medicationJson: nextJson, updatedAt: new Date() })
          .where(eq(clientBackgrounds.clientBackgroundId, background.clientBackgroundId))
      } else {
        await tx.insert(clientBackgrounds).values({
          clientId: input.clientId,
          practiceId: context.practiceId,
          medicationJson: nextJson,
        })
      }
    } else if (target.item === "gp") {
      restore = {
        kind: "gp",
        previousMainProfessionalId: linked.previousMainProfessionalId,
        createdContact: linked.created,
        contactCreatedByLink,
        linkedProfessionalId: professionalId,
        medicalContactId: linked.medicalContactId,
      }
    } else {
      restore = {
        kind: "professional",
        createdContact: linked.created,
        contactCreatedByLink,
        linkedProfessionalId: professionalId,
        medicalContactId: linked.medicalContactId,
      }
    }
    const saved = await recordDecision({
      clientId: input.clientId,
      practiceId: context.practiceId,
      userId: context.userId,
      fieldKey: target.fieldKey,
      choice: "used",
      recordId,
      restore,
      eventType: "intake_item.linked",
      entityType,
      entityId: recordId ?? input.clientId,
      executor: tx as unknown as LinkDb,
    })
    if (saved.error) return saved
    return saved
    })
  } else {
    const organisationId = input.targetId ?? null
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
          insuranceOrganisationId: claims.insuranceOrganisationId,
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
      return await db.transaction(async (tx) => {
        await tx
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
        const saved = await recordDecision({
          clientId: input.clientId,
          practiceId: context.practiceId,
          userId: context.userId,
          fieldKey: target.fieldKey,
          choice: "used",
          recordId: ndis.claimId,
          restore: {
            kind: "plan_manager",
            claimId: ndis.claimId,
            previousPlanManagerId: ndis.insuranceOrganisationId,
            linkedOrganisationId: organisationId,
          },
          eventType: "intake_item.linked",
          entityType: "claim",
          entityId: ndis.claimId,
          executor: tx as unknown as LinkDb,
        })
        if (saved.error) return saved
        return saved
      })
    }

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
    return await db.transaction(async (tx) => {
      const [created] = await tx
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
      const saved = await recordDecision({
        clientId: input.clientId,
        practiceId: context.practiceId,
        userId: context.userId,
        fieldKey: target.fieldKey,
        choice: "used",
        recordId: created.claimId,
        restore: {
        kind: "claim",
        createdClaimId: created.claimId,
        written: {
          claimTypeId,
          insuranceOrganisationId: organisationId,
          insuranceReferenceNumber: target.item === "insurer" ? target.claimNumber || null : null,
          startDate: null,
          endDate: null,
          planManagement: null,
        },
      },
        eventType: "intake_item.linked",
        entityType: "claim",
        entityId: created.claimId,
        executor: tx as unknown as LinkDb,
      })
      if (saved.error) return saved
      return saved
    })
  }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not save this link." }
  }
}
