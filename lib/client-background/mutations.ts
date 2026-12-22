import "server-only"

import { randomUUID } from "node:crypto"

import { and, desc, eq, inArray, isNull } from "drizzle-orm"

import {
  auditEvents,
  assessmentDefinitions,
  assessmentInstances,
  assessmentResults,
  clientBackgroundInterviews,
  clientBackgrounds,
  clientEmergencyContacts,
  clientEventRecords,
  clientHistoryIssues,
  clientMedicalContacts,
  clientRelationshipBlocks,
  clientRelationshipRecords,
  clients,
  professionals,
} from "@/db/schema"
import { STRESSORS_ASSESSMENT_CODE } from "@/lib/assessments/definitions/stressors"
import { toResponseRows, type FormAnswers } from "@/lib/assessments/form-rules"
import { loadFormDefinitionByCode } from "@/lib/assessments/load-form-definition"
import {
  loadLatestClientStressorsResult,
  loadLatestPractitionerStressorsResult,
  loadStressorsResultById,
} from "@/lib/assessments/load-stressors"
import {
  persistEditPractitionerAssessmentInTx,
  persistNewPractitionerAssessmentInTx,
} from "@/lib/assessments/persist-practitioner-assessment"
import {
  backgroundSelfReportToClientBackground,
  type ClientBackgroundSuggestions,
} from "@/lib/background-questionnaire/to-client-background"
import { BACKGROUND_ASSESSMENT_CODE } from "@/lib/background-questionnaire/types"
import { saveClientDecision } from "@/lib/client-background/save-client-decision"
import { InternalError, UserMessage } from "@/lib/ui/user-message"
import { db } from "@/lib/db"
import { settleEventDates } from "@/lib/client-background/age"
import { flexibleRangeError } from "@/lib/dates/range"
import { personKey } from "@/lib/client-background/condition-groups"
import { isConditionEvent, isTreatmentEvent } from "@/lib/client-background/history-links"
import { toClientRelationshipStatus, toEvent, toHistoryIssue, toRelationship } from "@/lib/client-background/map"
import {
  CONDITION_EVENT_TYPES,
  type ConditionEventType,
  type HistoryAbout,
  type HistoryIssue,
  type TreatmentAnswer,
} from "@/lib/client-background/types"
import { sanitizeHistoryIssue } from "@/lib/client-background/history-issues"
import {
  blockAnswersFromInterview,
  confirmSectionAnswers,
  emptyInterviewAnswers,
  INTERVIEW_SECTIONS,
  isPerRecordContactKey,
  mergeScreeningMirror,
  perRecordContactId,
  prefillAnswersForReview,
  sanitizeInterviewAnswers,
  sectionsNotConfirmed,
  setClientDecision,
  setItemAnswer,
  S4_EC_PREFIX,
  S4_MC_PREFIX,
  validateItemAnswer,
  type InterviewAnswerValue,
  type InterviewAnswersJson,
} from "@/lib/client-background/interview-answers"
import {
  acceptClientChangesAndConfirm,
  decideClientField,
  SELF_REPORT_CHANGED_ERROR,
} from "@/lib/client-background/interview-client-decisions"
import {
  applyClientField,
  clientFieldSection,
  interviewSectionNumberForClientField,
  isClientFieldKey,
  type ClientFieldSection,
} from "@/lib/client-background/interview-client-fields"
import {
  applyAcceptedClientStressors,
  applyHeldStressors,
  extractClientStressorsAnswers,
  hasAnyStressorAnswer,
  INTERVIEW_STRESSORS_SECTION_NUMBER,
  interviewDateToAssessmentTimestamp,
  isStressorsCategoryKey,
  planInterviewStressorsSave,
  prefillInterviewStressors,
} from "@/lib/client-background/interview-stressors"
import {
  applyYesNoFieldValue,
  isHeldYesNoFieldKey,
  type InterviewHeldTaps,
} from "@/lib/client-background/interview-held-taps"
import { loadInterviewConfirmFile } from "@/lib/client-background/interview-confirm-load"
import { confirmDetailHasValue } from "@/lib/client-background/interview-confirm-presence"
import {
  firstEpisodeFromWhen,
  historyEntryLabel,
  parseHistoryEntryFieldKey,
} from "@/lib/client-background/interview-history-entries"
import {
  finishAcceptHistoryYnSection,
  historyYnConfirmCounts,
  historyYnEntriesFromFile,
  prepareAcceptHistoryYnSection,
  settleHistoryYnEntriesAsYes,
  type HistoryYnSectionNumber,
} from "@/lib/client-background/interview-section-8"
import {
  prepareAcceptSection5,
  RELATIONSHIP_STATUS_FIELD_KEY,
  section5ConfirmCounts,
} from "@/lib/client-background/interview-section-5"
import {
  saveRelationshipStatusWithCurrentBlock,
} from "@/lib/client-background/block-mutations"
import {
  finalScreeningAnswers,
  HISTORY_QUESTIONS,
  sanitizeScreening,
  type HistoryQuestionKey,
  type ScreeningAnswers,
} from "@/lib/client-background/interview-history"
import { loadLatestBackgroundSelfReport } from "@/lib/client-background/load"
import { sanitizeMedicationSupervision } from "@/lib/client-background/medication"
import {
  demographicsFromStored,
  sanitizeClientRelationshipStatus,
  sanitizeEducation,
  sanitizeEvent,
  sanitizeIdentity,
  sanitizeLivingSituation,
  sanitizeOccupation,
  sanitizeStressors,
} from "@/lib/client-background/sanitize"
import {
  emptyDemographics,
  type ClientRelationshipStatusValue,
  type Demographics,
  type EducationFields,
  type EventRecord,
  type IdentityFields,
  type LivingSituationFields,
  type MedicationSupervisionRecord,
  type OccupationFields,
} from "@/lib/client-background/types"

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

export type MutationResult<T> = { error?: string } & T

type WriteContext = {
  clientId: string
  practiceId: string
  userId: string
}

async function assertClient(clientId: string, practiceId: string) {
  const [client] = await db
    .select({ clientId: clients.clientId })
    .from(clients)
    .where(
      and(
        eq(clients.clientId, clientId),
        eq(clients.practiceId, practiceId),
        eq(clients.isActive, true)
      )
    )
    .limit(1)
  return client ?? null
}

async function writeAudit(
  tx: Tx,
  input: {
    practiceId: string
    userId: string
    clientId: string
    eventType: string
    entityType: string
    entityId: string
  }
) {
  await tx.insert(auditEvents).values(input)
}

async function nextRelationshipOrder(tx: Tx, clientId: string, practiceId: string) {
  const rows = await tx
    .select({ displayOrder: clientRelationshipRecords.displayOrder })
    .from(clientRelationshipRecords)
    .where(
      and(
        eq(clientRelationshipRecords.clientId, clientId),
        eq(clientRelationshipRecords.practiceId, practiceId)
      )
    )
  return rows.reduce((max, row) => Math.max(max, row.displayOrder), -1) + 1
}

async function nextEventOrder(tx: Tx, clientId: string, practiceId: string, eventType: string) {
  const rows = await tx
    .select({ displayOrder: clientEventRecords.displayOrder })
    .from(clientEventRecords)
    .where(
      and(
        eq(clientEventRecords.clientId, clientId),
        eq(clientEventRecords.practiceId, practiceId),
        eq(clientEventRecords.eventType, eventType)
      )
    )
  return rows.reduce((max, row) => Math.max(max, row.displayOrder), -1) + 1
}


async function writeClientRelationshipStatus(
  tx: Tx,
  input: WriteContext & ClientRelationshipStatusValue
): Promise<ClientRelationshipStatusValue> {
  const now = new Date()
  const [existing] = await tx
    .select({
      clientBackgroundId: clientBackgrounds.clientBackgroundId,
      practiceId: clientBackgrounds.practiceId,
    })
    .from(clientBackgrounds)
    .where(eq(clientBackgrounds.clientId, input.clientId))
    .limit(1)

  if (existing && existing.practiceId !== input.practiceId) {
    throw new InternalError("practice_mismatch")
  }

  const values = {
    relationshipStatus: input.relationshipStatus || null,
    relationshipStatusOther: input.relationshipStatusOther || null,
    updatedAt: now,
  }

  let entityId = ""
  if (!existing) {
    const [created] = await tx
      .insert(clientBackgrounds)
      .values({
        clientId: input.clientId,
        practiceId: input.practiceId,
        ...values,
      })
      .returning({ clientBackgroundId: clientBackgrounds.clientBackgroundId })
    entityId = created.clientBackgroundId
  } else {
    entityId = existing.clientBackgroundId
    await tx
      .update(clientBackgrounds)
      .set(values)
      .where(eq(clientBackgrounds.clientBackgroundId, existing.clientBackgroundId))
  }

  await writeAudit(tx, {
    practiceId: input.practiceId,
    userId: input.userId,
    clientId: input.clientId,
    eventType: "client_background.updated",
    entityType: "client_background",
    entityId,
  })

  return {
    relationshipStatus: input.relationshipStatus,
    relationshipStatusOther: input.relationshipStatusOther,
  }
}

async function ownedRelationship(tx: Tx, id: string, clientId: string, practiceId: string) {
  const [row] = await tx
    .select()
    .from(clientRelationshipRecords)
    .where(
      and(
        eq(clientRelationshipRecords.relationshipRecordId, id),
        eq(clientRelationshipRecords.clientId, clientId),
        eq(clientRelationshipRecords.practiceId, practiceId)
      )
    )
    .limit(1)
  return row ?? null
}

export async function ensureFamilyOfOrigin(input: {
  clientId: string
  practiceId: string
  userId: string
}): Promise<{ error?: string }> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }

  try {
    await db.transaction(async (tx) => {
      const parents = await tx
        .select()
        .from(clientRelationshipRecords)
        .where(
          and(
            eq(clientRelationshipRecords.clientId, input.clientId),
            eq(clientRelationshipRecords.practiceId, input.practiceId),
            inArray(clientRelationshipRecords.relationshipToClient, ["mother", "father"])
          )
        )

      const earliest = (role: "mother" | "father") =>
        parents
          .filter((row) => row.relationshipToClient === role)
          .sort(
            (a, b) =>
              a.displayOrder - b.displayOrder || a.relationshipRecordId.localeCompare(b.relationshipRecordId)
          )[0]

      let mother = earliest("mother")
      let father = earliest("father")

      async function insertOrigin(role: "mother" | "father") {
        const displayOrder = await nextRelationshipOrder(tx, input.clientId, input.practiceId)
        const [created] = await tx
          .insert(clientRelationshipRecords)
          .values({
            clientId: input.clientId,
            practiceId: input.practiceId,
            relationshipToClient: role,
            displayOrder,
          })
          .returning()
        await writeAudit(tx, {
          practiceId: input.practiceId,
          userId: input.userId,
          clientId: input.clientId,
          eventType: "client_relationship.created",
          entityType: "client_relationship",
          entityId: created.relationshipRecordId,
        })
        return created
      }

      if (!mother) mother = await insertOrigin("mother")
      if (!father) father = await insertOrigin("father")

      const [biological] = await tx
        .select({ relationshipBlockId: clientRelationshipBlocks.relationshipBlockId })
        .from(clientRelationshipBlocks)
        .where(
          and(
            eq(clientRelationshipBlocks.clientId, input.clientId),
            eq(clientRelationshipBlocks.practiceId, input.practiceId),
            eq(clientRelationshipBlocks.kind, "biological_parents")
          )
        )
        .limit(1)
      let biologicalId = biological?.relationshipBlockId
      if (!biologicalId) {
        const [createdBlock] = await tx
          .insert(clientRelationshipBlocks)
          .values({
            clientId: input.clientId,
            practiceId: input.practiceId,
            kind: "biological_parents",
          })
          .returning()
        biologicalId = createdBlock.relationshipBlockId
        await writeAudit(tx, {
          practiceId: input.practiceId,
          userId: input.userId,
          clientId: input.clientId,
          eventType: "client_relationship_block.created",
          entityType: "client_relationship_block",
          entityId: biologicalId,
        })
      }
      for (const person of [mother, father]) {
        if (person.relationshipBlockId) continue
        await tx
          .update(clientRelationshipRecords)
          .set({
            relationshipBlockId: biologicalId,
            blockRole: "parent",
            blockRoleType: person.relationshipToClient,
            updatedAt: new Date(),
          })
          .where(eq(clientRelationshipRecords.relationshipRecordId, person.relationshipRecordId))
      }
    })
    return {}
  } catch {
    return { error: "Could not prepare family of origin." }
  }
}

type BackgroundColumnPatch = Partial<{
  identityJson: IdentityFields
  livingSituationJson: LivingSituationFields
  educationJson: EducationFields
  occupationJson: OccupationFields
  medicationJson: MedicationSupervisionRecord
}>

async function upsertBackgroundColumnInTx(
  tx: Tx,
  clientId: string,
  practiceId: string,
  userId: string,
  patch: BackgroundColumnPatch
) {
  const now = new Date()
  let entityId = ""
  const [existing] = await tx
    .select({
      clientBackgroundId: clientBackgrounds.clientBackgroundId,
      practiceId: clientBackgrounds.practiceId,
    })
    .from(clientBackgrounds)
    .where(eq(clientBackgrounds.clientId, clientId))
    .limit(1)

  if (existing && existing.practiceId !== practiceId) {
    throw new InternalError("practice_mismatch")
  }

  if (!existing) {
    const [created] = await tx
      .insert(clientBackgrounds)
      .values({
        clientId,
        practiceId,
        ...patch,
        updatedAt: now,
      })
      .returning({ clientBackgroundId: clientBackgrounds.clientBackgroundId })
    entityId = created.clientBackgroundId
  } else {
    entityId = existing.clientBackgroundId
    await tx
      .update(clientBackgrounds)
      .set({ ...patch, updatedAt: now })
      .where(eq(clientBackgrounds.clientBackgroundId, existing.clientBackgroundId))
  }

  await writeAudit(tx, {
    practiceId,
    userId,
    clientId,
    eventType: "client_background.updated",
    entityType: "client_background",
    entityId,
  })
}

async function upsertBackgroundColumn(
  clientId: string,
  practiceId: string,
  userId: string,
  patch: BackgroundColumnPatch
) {
  const client = await assertClient(clientId, practiceId)
  if (!client) return { error: "Client was not found." }

  await db.transaction((tx) => upsertBackgroundColumnInTx(tx, clientId, practiceId, userId, patch))

  return { error: undefined }
}

export async function saveIdentity(
  input: { clientId: string; practiceId: string; userId: string; identity: unknown }
) {
  const identity = sanitizeIdentity(input.identity)
  try {
    const result = await upsertBackgroundColumn(input.clientId, input.practiceId, input.userId, {
      identityJson: identity,
    })
    return { ...result, identity }
  } catch {
    return { error: "Could not save identity." }
  }
}

export type PersonalDetailsContactInput = {
  firstName: string
  preferredName: string | null
  lastName: string
  dateOfBirth: string | null
  email: string | null
  phone: string | null
  address: string | null
  commsOptOut: boolean
  reminderOptOut: boolean
  preSessionOptOut: boolean
  postSessionOptOut: boolean
  adminCommsOptOut: boolean
  onlineBookingPermitted: boolean
}

export type PersonalDetailsEthnicityInput = Pick<
  IdentityFields,
  | "bornInAustralia"
  | "countryOfBirth"
  | "ageOnArrival"
  | "aboriginalTorresStrait"
  | "culturalBackgroundYesNo"
  | "raceEthnicity"
  | "languageOtherThanEnglish"
  | "primaryLanguage"
  | "religionYesNo"
  | "religion"
>

/**
 * Save Personal details (contact details + ethnicity & religion) in one transaction.
 * Merges ethnicity & religion onto the existing `identity_json` so sex, gender,
 * pronouns, orientation, disability and access needs are never overwritten.
 */
export async function savePersonalDetails(input: {
  clientId: string
  practiceId: string
  userId: string
  contact: PersonalDetailsContactInput
  ethnicity: PersonalDetailsEthnicityInput
  dateOfBirthPartial?: boolean
}): Promise<{
  error?: string
  contact?: PersonalDetailsContactInput
  identity?: IdentityFields
}> {
  const firstName = String(input.contact.firstName ?? "").trim()
  const lastName = String(input.contact.lastName ?? "").trim()
  if (!firstName || !lastName) {
    return { error: "First name and last name are required." }
  }
  if (input.dateOfBirthPartial) {
    return { error: "Enter the year, month and day." }
  }

  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }

  const contact: PersonalDetailsContactInput = {
    firstName,
    lastName,
    preferredName: input.contact.preferredName?.trim() || null,
    dateOfBirth: input.contact.dateOfBirth?.trim() || null,
    email: input.contact.email?.trim() || null,
    phone: input.contact.phone?.trim() || null,
    address: input.contact.address?.trim() || null,
    commsOptOut: Boolean(input.contact.commsOptOut),
    reminderOptOut: Boolean(input.contact.reminderOptOut),
    preSessionOptOut: Boolean(input.contact.preSessionOptOut),
    postSessionOptOut: Boolean(input.contact.postSessionOptOut),
    adminCommsOptOut: Boolean(input.contact.adminCommsOptOut),
    onlineBookingPermitted: Boolean(input.contact.onlineBookingPermitted),
  }

  try {
    const identity = await db.transaction(async (tx) => {
      const now = new Date()
      await tx
        .update(clients)
        .set({
          firstName: contact.firstName,
          lastName: contact.lastName,
          preferredName: contact.preferredName,
          dateOfBirth: contact.dateOfBirth,
          email: contact.email,
          phone: contact.phone,
          address: contact.address,
          commsOptOut: contact.commsOptOut,
          reminderOptOut: contact.reminderOptOut,
          preSessionOptOut: contact.preSessionOptOut,
          postSessionOptOut: contact.postSessionOptOut,
          adminCommsOptOut: contact.adminCommsOptOut,
          onlineBookingPermitted: contact.onlineBookingPermitted,
          updatedAt: now,
        })
        .where(
          and(
            eq(clients.clientId, input.clientId),
            eq(clients.practiceId, input.practiceId)
          )
        )

      await writeAudit(tx, {
        practiceId: input.practiceId,
        userId: input.userId,
        clientId: input.clientId,
        eventType: "client.updated",
        entityType: "client",
        entityId: input.clientId,
      })

      const [existingBg] = await tx
        .select({ identityJson: clientBackgrounds.identityJson })
        .from(clientBackgrounds)
        .where(
          and(
            eq(clientBackgrounds.clientId, input.clientId),
            eq(clientBackgrounds.practiceId, input.practiceId)
          )
        )
        .limit(1)

      const existingIdentity = sanitizeIdentity(existingBg?.identityJson)
      const mergedIdentity = sanitizeIdentity({
        ...existingIdentity,
        bornInAustralia: input.ethnicity.bornInAustralia,
        countryOfBirth: input.ethnicity.countryOfBirth,
        ageOnArrival: input.ethnicity.ageOnArrival,
        aboriginalTorresStrait: input.ethnicity.aboriginalTorresStrait,
        culturalBackgroundYesNo: input.ethnicity.culturalBackgroundYesNo,
        raceEthnicity: input.ethnicity.raceEthnicity,
        languageOtherThanEnglish: input.ethnicity.languageOtherThanEnglish,
        primaryLanguage: input.ethnicity.primaryLanguage,
        religionYesNo: input.ethnicity.religionYesNo,
        religion: input.ethnicity.religion,
      })

      await upsertBackgroundColumnInTx(tx, input.clientId, input.practiceId, input.userId, {
        identityJson: mergedIdentity,
      })

      return mergedIdentity
    })

    return { contact, identity }
  } catch {
    return { error: "Could not save personal details." }
  }
}

/** Save the central medication supervision record (`client_backgrounds.medication_json`). */
export async function saveMedicationSupervision(input: {
  clientId: string
  practiceId: string
  userId: string
  medication: unknown
}): Promise<{ error?: string; medication?: MedicationSupervisionRecord }> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }

  const parsed = sanitizeMedicationSupervision(input.medication)

  try {
    let validId = parsed.supervisingProfessionalId
    if (validId) {
      const [owned] = await db
        .select({ professionalId: professionals.professionalId })
        .from(professionals)
        .where(
          and(
            eq(professionals.practiceId, input.practiceId),
            eq(professionals.professionalId, validId)
          )
        )
        .limit(1)
      validId = owned?.professionalId ?? null
    }

    const medication: MedicationSupervisionRecord = {
      takingMedication: parsed.takingMedication,
      supervisingProfessionalId: parsed.takingMedication === "yes" ? validId : null,
    }

    const result = await upsertBackgroundColumn(input.clientId, input.practiceId, input.userId, {
      medicationJson: medication,
    })
    return { ...result, medication }
  } catch {
    return { error: "Could not save medical supervision." }
  }
}

export async function saveLivingSituation(
  input: { clientId: string; practiceId: string; userId: string; livingSituation: unknown }
) {
  const livingSituation = sanitizeLivingSituation(input.livingSituation)
  try {
    const result = await upsertBackgroundColumn(input.clientId, input.practiceId, input.userId, {
      livingSituationJson: livingSituation,
    })
    return { ...result, livingSituation }
  } catch {
    return { error: "Could not save living situation." }
  }
}

export async function saveEducation(
  input: { clientId: string; practiceId: string; userId: string; education: unknown }
) {
  const education = sanitizeEducation(input.education)
  try {
    const result = await upsertBackgroundColumn(input.clientId, input.practiceId, input.userId, {
      educationJson: education,
    })
    return { ...result, education }
  } catch {
    return { error: "Could not save education." }
  }
}

export async function saveDemographics(input: {
  clientId: string
  practiceId: string
  userId: string
  identity: unknown
  livingSituation: unknown
  education: unknown
  occupation: unknown
}) {
  const identity = sanitizeIdentity(input.identity)
  const livingSituation = sanitizeLivingSituation(input.livingSituation)
  const education = sanitizeEducation(input.education)
  const occupation = sanitizeOccupation(input.occupation)
  for (const job of occupation.previousJobs) {
    const invalidRange = flexibleRangeError(job.started, job.ended)
    if (invalidRange) return { error: invalidRange }
  }
  try {
    const result = await upsertBackgroundColumn(input.clientId, input.practiceId, input.userId, {
      identityJson: identity,
      livingSituationJson: livingSituation,
      educationJson: education,
      occupationJson: occupation,
    })
    return {
      ...result,
      demographics: { identity, livingSituation, education, occupation },
    }
  } catch {
    return { error: "Could not save demographics." }
  }
}

export async function saveOccupation(
  input: { clientId: string; practiceId: string; userId: string; occupation: unknown }
) {
  const occupation = sanitizeOccupation(input.occupation)
  for (const job of occupation.previousJobs) {
    const invalidRange = flexibleRangeError(job.started, job.ended)
    if (invalidRange) return { error: invalidRange }
  }
  try {
    const result = await upsertBackgroundColumn(input.clientId, input.practiceId, input.userId, {
      occupationJson: occupation,
    })
    return { ...result, occupation }
  } catch {
    return { error: "Could not save occupation and financial concerns." }
  }
}

export async function saveClientRelationshipStatus(input: {
  clientId: string
  practiceId: string
  userId: string
  relationshipStatus: unknown
}): Promise<{ error?: string } & Partial<ClientRelationshipStatusValue>> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }
  const status = sanitizeClientRelationshipStatus(input.relationshipStatus)
  try {
    const saved = await db.transaction((tx) =>
      writeClientRelationshipStatus(tx, {
        clientId: input.clientId,
        practiceId: input.practiceId,
        userId: input.userId,
        ...status,
      })
    )
    return { error: undefined, ...saved }
  } catch {
    return { error: "Could not save relationship status." }
  }
}

async function loadFamily(tx: Tx, clientId: string, practiceId: string) {
  const relationshipRows = await tx
    .select()
    .from(clientRelationshipRecords)
    .where(
      and(eq(clientRelationshipRecords.clientId, clientId), eq(clientRelationshipRecords.practiceId, practiceId))
    )
  return {
    people: relationshipRows.map(toRelationship),
  }
}

async function ensureHistoryIssue(
  tx: Tx,
  clientId: string,
  practiceId: string,
  event: EventRecord,
  conditionGroupId: string
): Promise<void> {
  if (!isConditionEvent(event.eventType)) return
  const [existing] = await tx
    .select({ issueId: clientHistoryIssues.issueId })
    .from(clientHistoryIssues)
    .where(eq(clientHistoryIssues.issueId, conditionGroupId))
    .limit(1)
  const title = event.title.trim() || event.eventType
  const aboutOther =
    event.about === "significant_other" && !event.relationshipRecordId ? event.aboutOther.trim() || null : null
  if (existing) {
    await tx
      .update(clientHistoryIssues)
      .set({
        title,
        about: event.about,
        relationshipRecordId: event.relationshipRecordId,
        aboutOther,
        category: event.eventType,
        updatedAt: new Date(),
      })
      .where(eq(clientHistoryIssues.issueId, conditionGroupId))
    return
  }
  await tx.insert(clientHistoryIssues).values({
    issueId: conditionGroupId,
    clientId,
    practiceId,
    category: event.eventType,
    about: event.about,
    relationshipRecordId: event.relationshipRecordId,
    aboutOther,
    title,
    treatmentAnswer: null,
    displayOrder: 0,
  })
}

async function withConditionGroup(tx: Tx, clientId: string, practiceId: string, event: EventRecord): Promise<EventRecord> {
  if (isTreatmentEvent(event.eventType) || event.eventType === "other_event") {
    const incoming = event.conditionGroupId?.trim() ?? ""
    // Nested under a single event (self-harm / traumatic / significant).
    if (event.parentEventId) {
      return {
        ...event,
        conditionGroupId: incoming && !incoming.startsWith("title:") ? incoming : null,
      }
    }
    if (incoming && !incoming.startsWith("title:")) {
      return { ...event, conditionGroupId: incoming }
    }
    return { ...event, conditionGroupId: null }
  }
  if (!isConditionEvent(event.eventType)) return { ...event, conditionGroupId: null }
  const incoming = event.conditionGroupId?.trim() ?? ""
  const joining = incoming.length > 0 && !incoming.startsWith("title:")
  const conditionGroupId = joining ? incoming : randomUUID()
  if (joining) {
    const rows = await tx
      .select()
      .from(clientEventRecords)
      .where(
        and(
          eq(clientEventRecords.clientId, clientId),
          eq(clientEventRecords.practiceId, practiceId),
          inArray(clientEventRecords.eventType, [...CONDITION_EVENT_TYPES]),
          isNull(clientEventRecords.conditionGroupId)
        )
      )
    const title = event.title.trim().toLowerCase()
    for (const row of rows) {
      const mapped = toEvent(row)
      if (mapped.eventRecordId === event.eventRecordId) continue
      if (mapped.eventType !== event.eventType || personKey(mapped) !== personKey(event)) continue
      if (mapped.title.trim().toLowerCase() !== title) continue
      await tx
        .update(clientEventRecords)
        .set({ conditionGroupId, updatedAt: new Date() })
        .where(eq(clientEventRecords.eventRecordId, mapped.eventRecordId))
    }
  }
  await ensureHistoryIssue(tx, clientId, practiceId, event, conditionGroupId)
  return { ...event, conditionGroupId }
}

async function conditionLinkError(
  tx: Tx,
  clientId: string,
  practiceId: string,
  event: EventRecord
): Promise<string | null> {
  if (!isTreatmentEvent(event.eventType)) return null
  const issueId = event.conditionGroupId?.trim() ?? ""
  if (!issueId || issueId.startsWith("title:")) return null
  const [row] = await tx
    .select({ issueId: clientHistoryIssues.issueId, category: clientHistoryIssues.category })
    .from(clientHistoryIssues)
    .where(
      and(
        eq(clientHistoryIssues.issueId, issueId),
        eq(clientHistoryIssues.clientId, clientId),
        eq(clientHistoryIssues.practiceId, practiceId)
      )
    )
    .limit(1)
  if (!row || !(CONDITION_EVENT_TYPES as readonly string[]).includes(row.category)) {
    return "Choose an issue on this client."
  }
  return null
}

/** No-op: treatment is an event under an issue; treatment_answer is no longer synced. */
async function syncIssueTreatmentAnswer(
  _tx: Tx,
  _clientId: string,
  _practiceId: string,
  _issueId: string | null | undefined
) {
  return
}

function eventColumns(event: EventRecord) {
  return {
    eventType: event.eventType,
    title: event.title || null,
    description: event.description || null,
    startPrecision: event.startPrecision || null,
    startValue: event.startValue || null,
    endPrecision: event.endPrecision || null,
    endValue: event.endValue || null,
    endOngoing: event.endOngoing,
    resolvedOrOngoing: event.resolvedOrOngoing || null,
    about: event.about,
    aboutOther: event.aboutOther || null,
    relationshipRecordId: event.relationshipRecordId,
    conditionGroupId: event.conditionGroupId,
    parentEventId: event.parentEventId,
    admissionType: event.admissionType || null,
    facility: event.facility || null,
    admissionLength: event.admissionLength || null,
    prescriberProfessionalId: event.prescriberProfessionalId,
    prescriberName: event.prescriberName || null,
    selfHarmType: event.selfHarmType || null,
    substanceStatus: event.substanceStatus || null,
    abstinentSincePrecision: event.abstinentSincePrecision || null,
    abstinentSinceValue: event.abstinentSinceValue || null,
    displayOrder: event.displayOrder,
    updatedAt: new Date(),
  }
}

export async function createEvent(input: {
  clientId: string
  practiceId: string
  userId: string
  event: unknown
}): Promise<MutationResult<{ event?: EventRecord }>> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }
  const parsed = sanitizeEvent(input.event)

  try {
    return await db.transaction(async (tx) => {
      const linkError = await conditionLinkError(tx, input.clientId, input.practiceId, parsed)
      if (linkError) return { error: linkError }
      const grouped = await withConditionGroup(tx, input.clientId, input.practiceId, parsed)
      const displayOrder = await nextEventOrder(tx, input.clientId, input.practiceId, parsed.eventType)
      const draft = { ...grouped, eventRecordId: "", displayOrder }
      const [created] = await tx
        .insert(clientEventRecords)
        .values({
          clientId: input.clientId,
          practiceId: input.practiceId,
          ...eventColumns({ ...draft, eventRecordId: "" }),
        })
        .returning()
      if (isTreatmentEvent(draft.eventType)) {
        await syncIssueTreatmentAnswer(tx, input.clientId, input.practiceId, draft.conditionGroupId)
      }
      await writeAudit(tx, {
        practiceId: input.practiceId,
        userId: input.userId,
        clientId: input.clientId,
        eventType: "client_event.created",
        entityType: "client_event",
        entityId: created.eventRecordId,
      })
      return { event: toEvent(created) }
    })
  } catch {
    return { error: "Could not add this entry." }
  }
}

export async function updateEvent(input: {
  clientId: string
  practiceId: string
  userId: string
  event: unknown
}): Promise<MutationResult<{ event?: EventRecord }>> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }
  const draft = sanitizeEvent(input.event)
  if (!draft.eventRecordId) return { error: "That entry was not found." }

  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(clientEventRecords)
        .where(
          and(
            eq(clientEventRecords.eventRecordId, draft.eventRecordId),
            eq(clientEventRecords.clientId, input.clientId),
            eq(clientEventRecords.practiceId, input.practiceId)
          )
        )
        .limit(1)
      if (!existing) return { error: "That entry was not found." }
      const linkError = await conditionLinkError(tx, input.clientId, input.practiceId, draft)
      if (linkError) return { error: linkError }
      const grouped = await withConditionGroup(tx, input.clientId, input.practiceId, draft)

      if (grouped.relationshipRecordId) {
        const linked = await ownedRelationship(tx, grouped.relationshipRecordId, input.clientId, input.practiceId)
        if (!linked) return { error: "That family member was not found on this client." }
      }

      const previousGroupId = existing.conditionGroupId
      const [updated] = await tx
        .update(clientEventRecords)
        .set(eventColumns({ ...grouped, displayOrder: existing.displayOrder }))
        .where(eq(clientEventRecords.eventRecordId, existing.eventRecordId))
        .returning()

      if (isTreatmentEvent(grouped.eventType) || isTreatmentEvent(existing.eventType as EventRecord["eventType"])) {
        await syncIssueTreatmentAnswer(tx, input.clientId, input.practiceId, previousGroupId)
        await syncIssueTreatmentAnswer(tx, input.clientId, input.practiceId, grouped.conditionGroupId)
      }

      await writeAudit(tx, {
        practiceId: input.practiceId,
        userId: input.userId,
        clientId: input.clientId,
        eventType: "client_event.updated",
        entityType: "client_event",
        entityId: updated.eventRecordId,
      })
      return { event: toEvent(updated) }
    })
  } catch {
    return { error: "Could not save this entry." }
  }
}

export async function deleteEvent(input: {
  clientId: string
  practiceId: string
  userId: string
  eventRecordId: string
}) {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }

  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(clientEventRecords)
        .where(
          and(
            eq(clientEventRecords.eventRecordId, input.eventRecordId),
            eq(clientEventRecords.clientId, input.clientId),
            eq(clientEventRecords.practiceId, input.practiceId)
          )
        )
        .limit(1)
      if (!existing) return { error: "That entry was not found." }

      await writeAudit(tx, {
        practiceId: input.practiceId,
        userId: input.userId,
        clientId: input.clientId,
        eventType: "client_event.deleted",
        entityType: "client_event",
        entityId: existing.eventRecordId,
      })
      await tx
        .update(clientEventRecords)
        .set({ parentEventId: null, updatedAt: new Date() })
        .where(eq(clientEventRecords.parentEventId, existing.eventRecordId))
      await tx.delete(clientEventRecords).where(eq(clientEventRecords.eventRecordId, existing.eventRecordId))
      if (isTreatmentEvent(existing.eventType as EventRecord["eventType"])) {
        await syncIssueTreatmentAnswer(tx, input.clientId, input.practiceId, existing.conditionGroupId)
      }
      return {}
    })
  } catch {
    return { error: "Could not remove this entry." }
  }
}

export async function createHistoryIssue(input: {
  clientId: string
  practiceId: string
  userId: string
  issue: unknown
  /** Optional first episode dates when creating a New issue. */
  firstEpisode?: {
    startPrecision: EventRecord["startPrecision"]
    startValue: string
    endPrecision: EventRecord["endPrecision"]
    endValue: string
    endOngoing: boolean
    resolvedOrOngoing: EventRecord["resolvedOrOngoing"]
  } | null
  executor?: Tx
}): Promise<MutationResult<{ issue?: HistoryIssue; event?: EventRecord }>> {
  if (input.executor) {
    const [client] = await input.executor
      .select({ clientId: clients.clientId })
      .from(clients)
      .where(
        and(
          eq(clients.clientId, input.clientId),
          eq(clients.practiceId, input.practiceId),
          eq(clients.isActive, true)
        )
      )
      .limit(1)
    if (!client) return { error: "Client was not found." }
  } else {
    const client = await assertClient(input.clientId, input.practiceId)
    if (!client) return { error: "Client was not found." }
  }
  const parsed = sanitizeHistoryIssue(input.issue, randomUUID())
  if (!(CONDITION_EVENT_TYPES as readonly string[]).includes(parsed.category)) {
    return { error: "Choose a category." }
  }
  if (!parsed.title.trim()) return { error: "Enter an issue name." }
  if (parsed.about === "significant_other" && !parsed.relationshipRecordId && !parsed.aboutOther.trim()) {
    return { error: "Choose who this issue is about." }
  }
  try {
    const run = async (tx: Tx) => {
      const issueId = parsed.issueId || randomUUID()
      const [created] = await tx
        .insert(clientHistoryIssues)
        .values({
          issueId,
          clientId: input.clientId,
          practiceId: input.practiceId,
          category: parsed.category,
          about: parsed.about,
          relationshipRecordId: parsed.relationshipRecordId,
          aboutOther:
            parsed.about === "significant_other" && !parsed.relationshipRecordId
              ? parsed.aboutOther.trim() || null
              : null,
          title: parsed.title.trim(),
          treatmentAnswer: null,
          displayOrder: parsed.displayOrder,
        })
        .returning()
      await writeAudit(tx, {
        practiceId: input.practiceId,
        userId: input.userId,
        clientId: input.clientId,
        eventType: "client_history_issue.created",
        entityType: "client_history_issue",
        entityId: created.issueId,
      })
      let event: EventRecord | undefined
      const first = input.firstEpisode
      if (first && (first.startValue.trim() || first.endValue.trim() || first.endOngoing || first.resolvedOrOngoing)) {
        const displayOrder = await nextEventOrder(tx, input.clientId, input.practiceId, parsed.category)
        const [createdEvent] = await tx
          .insert(clientEventRecords)
          .values({
            clientId: input.clientId,
            practiceId: input.practiceId,
            ...eventColumns({
              eventRecordId: "",
              eventType: parsed.category,
              title: parsed.title.trim(),
              description: "",
              startPrecision: first.startPrecision,
              startValue: first.startValue,
              endPrecision: first.endPrecision,
              endValue: first.endValue,
              endOngoing: first.endOngoing || first.resolvedOrOngoing === "ongoing",
              resolvedOrOngoing: first.resolvedOrOngoing,
              about: parsed.about,
              aboutOther: parsed.aboutOther,
              relationshipRecordId: parsed.relationshipRecordId,
              conditionGroupId: created.issueId,
              parentEventId: null,
              admissionType: "",
              facility: "",
              admissionLength: "",
              prescriberProfessionalId: null,
              prescriberName: "",
              selfHarmType: "",
              substanceStatus: "",
              abstinentSincePrecision: "",
              abstinentSinceValue: "",
              displayOrder,
            }),
          })
          .returning()
        event = toEvent(createdEvent)
        await writeAudit(tx, {
          practiceId: input.practiceId,
          userId: input.userId,
          clientId: input.clientId,
          eventType: "client_event.created",
          entityType: "client_event",
          entityId: createdEvent.eventRecordId,
        })
      }
      return { issue: toHistoryIssue(created), event }
    }
    if (input.executor) return await run(input.executor)
    return await db.transaction(run)
  } catch (error) {
    if (input.executor) throw error
    return { error: "Could not add this issue." }
  }
}

/** Delete an issue and every event linked to it (episodes / treatments / nested). */
export async function deleteHistoryIssue(input: {
  clientId: string
  practiceId: string
  userId: string
  issueId: string
  executor?: Tx
}): Promise<MutationResult<{ deletedIssueId?: string }>> {
  if (!input.issueId.trim()) return { error: "That issue was not found." }
  if (!input.executor) {
    const client = await assertClient(input.clientId, input.practiceId)
    if (!client) return { error: "Client was not found." }
  } else {
    const [client] = await input.executor
      .select({ clientId: clients.clientId })
      .from(clients)
      .where(
        and(
          eq(clients.clientId, input.clientId),
          eq(clients.practiceId, input.practiceId),
          eq(clients.isActive, true)
        )
      )
      .limit(1)
    if (!client) return { error: "Client was not found." }
  }
  try {
    const run = async (tx: Tx) => {
      const [existing] = await tx
        .select()
        .from(clientHistoryIssues)
        .where(
          and(
            eq(clientHistoryIssues.issueId, input.issueId),
            eq(clientHistoryIssues.clientId, input.clientId),
            eq(clientHistoryIssues.practiceId, input.practiceId)
          )
        )
        .limit(1)
      if (!existing) return { error: "That issue was not found." }

      const linked = await tx
        .select({ eventRecordId: clientEventRecords.eventRecordId })
        .from(clientEventRecords)
        .where(
          and(
            eq(clientEventRecords.clientId, input.clientId),
            eq(clientEventRecords.practiceId, input.practiceId),
            eq(clientEventRecords.conditionGroupId, input.issueId)
          )
        )
      const eventIds = linked.map((row) => row.eventRecordId)
      if (eventIds.length > 0) {
        await tx
          .update(clientEventRecords)
          .set({ parentEventId: null, updatedAt: new Date() })
          .where(inArray(clientEventRecords.parentEventId, eventIds))
        for (const eventRecordId of eventIds) {
          await writeAudit(tx, {
            practiceId: input.practiceId,
            userId: input.userId,
            clientId: input.clientId,
            eventType: "client_event.deleted",
            entityType: "client_event",
            entityId: eventRecordId,
          })
        }
        await tx
          .delete(clientEventRecords)
          .where(inArray(clientEventRecords.eventRecordId, eventIds))
      }

      await writeAudit(tx, {
        practiceId: input.practiceId,
        userId: input.userId,
        clientId: input.clientId,
        eventType: "client_history_issue.deleted",
        entityType: "client_history_issue",
        entityId: existing.issueId,
      })
      await tx.delete(clientHistoryIssues).where(eq(clientHistoryIssues.issueId, existing.issueId))
      return { deletedIssueId: existing.issueId }
    }
    if (input.executor) return await run(input.executor)
    return await db.transaction(run)
  } catch {
    return { error: "Could not remove this issue." }
  }
}

export async function updateHistoryIssue(input: {
  clientId: string
  practiceId: string
  userId: string
  issue: unknown
}): Promise<MutationResult<{ issue?: HistoryIssue }>> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }
  const parsed = sanitizeHistoryIssue(input.issue)
  if (!parsed.issueId) return { error: "That issue was not found." }
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(clientHistoryIssues)
        .where(
          and(
            eq(clientHistoryIssues.issueId, parsed.issueId),
            eq(clientHistoryIssues.clientId, input.clientId),
            eq(clientHistoryIssues.practiceId, input.practiceId)
          )
        )
        .limit(1)
      if (!existing) return { error: "That issue was not found." }
      const [updated] = await tx
        .update(clientHistoryIssues)
        .set({
          title: parsed.title.trim() || existing.title,
          about: parsed.about,
          relationshipRecordId: parsed.relationshipRecordId,
          aboutOther:
            parsed.about === "significant_other" && !parsed.relationshipRecordId
              ? parsed.aboutOther.trim() || null
              : null,
          category: (CONDITION_EVENT_TYPES as readonly string[]).includes(parsed.category)
            ? parsed.category
            : (existing.category as ConditionEventType),
          treatmentAnswer: existing.treatmentAnswer,
          updatedAt: new Date(),
        })
        .where(eq(clientHistoryIssues.issueId, existing.issueId))
        .returning()
      await writeAudit(tx, {
        practiceId: input.practiceId,
        userId: input.userId,
        clientId: input.clientId,
        eventType: "client_history_issue.updated",
        entityType: "client_history_issue",
        entityId: updated.issueId,
      })
      return { issue: toHistoryIssue(updated) }
    })
  } catch {
    return { error: "Could not save this issue." }
  }
}

/** No-op write: treatment is an event; treatment_answer is no longer set from the UI. */
export async function updateHistoryIssueTreatmentAnswer(input: {
  clientId: string
  practiceId: string
  userId: string
  issueId: string
  treatmentAnswer: TreatmentAnswer | ""
}): Promise<MutationResult<{ issue?: HistoryIssue }>> {
  void input.userId
  void input.treatmentAnswer
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }
  try {
    const [existing] = await db
      .select()
      .from(clientHistoryIssues)
      .where(
        and(
          eq(clientHistoryIssues.issueId, input.issueId),
          eq(clientHistoryIssues.clientId, input.clientId),
          eq(clientHistoryIssues.practiceId, input.practiceId)
        )
      )
      .limit(1)
    if (!existing) return { error: "That issue was not found." }
    return { issue: toHistoryIssue(existing) }
  } catch {
    return { error: "Could not save the treatment answer." }
  }
}

function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505"
}

async function inProgressInterview(clientId: string, practiceId: string) {
  const [row] = await db
    .select({ clientBackgroundInterviewId: clientBackgroundInterviews.clientBackgroundInterviewId })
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

async function latestCompletedAnswers(
  tx: Tx,
  clientId: string,
  practiceId: string
): Promise<InterviewAnswersJson> {
  const [row] = await tx
    .select({ answersJson: clientBackgroundInterviews.answersJson })
    .from(clientBackgroundInterviews)
    .where(
      and(
        eq(clientBackgroundInterviews.clientId, clientId),
        eq(clientBackgroundInterviews.practiceId, practiceId),
        eq(clientBackgroundInterviews.status, "completed")
      )
    )
    .orderBy(desc(clientBackgroundInterviews.completedAt))
    .limit(1)
  if (!row) return emptyInterviewAnswers()
  return prefillAnswersForReview(sanitizeInterviewAnswers(row.answersJson))
}

export async function startBackgroundInterview(input: {
  clientId: string
  practiceId: string
  userId: string
  practitionerProfileId: string
}): Promise<{ error?: string; interviewId?: string }> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }
  const existing = await inProgressInterview(input.clientId, input.practiceId)
  if (existing) return { interviewId: existing.clientBackgroundInterviewId }

  try {
    return await db.transaction(async (tx) => {
      const answersJson = await latestCompletedAnswers(tx, input.clientId, input.practiceId)
      const [created] = await tx
        .insert(clientBackgroundInterviews)
        .values({
          clientId: input.clientId,
          practiceId: input.practiceId,
          practitionerProfileId: input.practitionerProfileId,
          status: "in_progress",
          screeningJson: {},
          answersJson,
        })
        .returning({ clientBackgroundInterviewId: clientBackgroundInterviews.clientBackgroundInterviewId })
      await writeAudit(tx, {
        practiceId: input.practiceId,
        userId: input.userId,
        clientId: input.clientId,
        eventType: "client_background_interview.started",
        entityType: "client_background_interview",
        entityId: created.clientBackgroundInterviewId,
      })
      return { interviewId: created.clientBackgroundInterviewId }
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      const raced = await inProgressInterview(input.clientId, input.practiceId)
      if (raced) return { interviewId: raced.clientBackgroundInterviewId }
    }
    return { error: "Could not start the background interview." }
  }
}

async function writeBlockAnswerMirrors(
  clientId: string,
  practiceId: string,
  answers: InterviewAnswersJson
) {
  const mirrors = blockAnswersFromInterview(answers)
  if (Object.keys(mirrors).length === 0) return
  const [existing] = await db
    .select({
      id: clientBackgrounds.clientBackgroundId,
      practiceId: clientBackgrounds.practiceId,
      previousRelationships: clientBackgrounds.previousRelationships,
      motherOtherRelationships: clientBackgrounds.motherOtherRelationships,
      fatherOtherRelationships: clientBackgrounds.fatherOtherRelationships,
      caregiverArrangements: clientBackgrounds.caregiverArrangements,
    })
    .from(clientBackgrounds)
    .where(and(eq(clientBackgrounds.clientId, clientId), eq(clientBackgrounds.practiceId, practiceId)))
    .limit(1)

  const next = {
    previousRelationships: existing?.previousRelationships ?? null,
    motherOtherRelationships: existing?.motherOtherRelationships ?? null,
    fatherOtherRelationships: existing?.fatherOtherRelationships ?? null,
    caregiverArrangements: existing?.caregiverArrangements ?? null,
    updatedAt: new Date(),
  }
  if (mirrors.previousRelationships) next.previousRelationships = mirrors.previousRelationships
  if (mirrors.motherOtherRelationships) next.motherOtherRelationships = mirrors.motherOtherRelationships
  if (mirrors.fatherOtherRelationships) next.fatherOtherRelationships = mirrors.fatherOtherRelationships
  if (mirrors.caregiverArrangements) next.caregiverArrangements = mirrors.caregiverArrangements

  if (!existing) {
    await db.insert(clientBackgrounds).values({
      clientId,
      practiceId,
      ...next,
    })
    return
  }
  await db.update(clientBackgrounds).set(next).where(eq(clientBackgrounds.clientBackgroundId, existing.id))
}

async function assertPerRecordContactBelongsToClient(input: {
  clientId: string
  practiceId: string
  itemKey: string
}): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isPerRecordContactKey(input.itemKey)) return { ok: true }
  const id = perRecordContactId(input.itemKey)
  if (!id) return { ok: false, error: "Unknown interview item." }
  if (input.itemKey.startsWith(S4_EC_PREFIX)) {
    const [row] = await db
      .select({ id: clientEmergencyContacts.contactId })
      .from(clientEmergencyContacts)
      .where(
        and(
          eq(clientEmergencyContacts.contactId, id),
          eq(clientEmergencyContacts.clientId, input.clientId),
          eq(clientEmergencyContacts.practiceId, input.practiceId)
        )
      )
      .limit(1)
    if (!row) return { ok: false, error: "That emergency contact was not found for this client." }
    return { ok: true }
  }
  if (input.itemKey.startsWith(S4_MC_PREFIX)) {
    const [row] = await db
      .select({ id: clientMedicalContacts.medicalContactId })
      .from(clientMedicalContacts)
      .where(
        and(
          eq(clientMedicalContacts.medicalContactId, id),
          eq(clientMedicalContacts.clientId, input.clientId),
          eq(clientMedicalContacts.practiceId, input.practiceId)
        )
      )
      .limit(1)
    if (!row) return { ok: false, error: "That medical contact was not found for this client." }
    return { ok: true }
  }
  return { ok: false, error: "Unknown interview item." }
}

export async function saveInterviewItemAnswer(input: {
  clientId: string
  practiceId: string
  userId: string
  itemKey: string
  value: InterviewAnswerValue
}): Promise<{ error?: string; answers?: InterviewAnswersJson; screening?: ScreeningAnswers }> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }
  const validated = validateItemAnswer(input.itemKey, input.value)
  if (!validated.ok) return { error: validated.error }
  const ownership = await assertPerRecordContactBelongsToClient({
    clientId: input.clientId,
    practiceId: input.practiceId,
    itemKey: input.itemKey,
  })
  if (!ownership.ok) return { error: ownership.error }
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({
          clientBackgroundInterviewId: clientBackgroundInterviews.clientBackgroundInterviewId,
          answersJson: clientBackgroundInterviews.answersJson,
          screeningJson: clientBackgroundInterviews.screeningJson,
        })
        .from(clientBackgroundInterviews)
        .where(
          and(
            eq(clientBackgroundInterviews.clientId, input.clientId),
            eq(clientBackgroundInterviews.practiceId, input.practiceId),
            eq(clientBackgroundInterviews.status, "in_progress")
          )
        )
        .limit(1)
      if (!existing) return { error: "There is no background interview in progress." }
      const answers = setItemAnswer(
        sanitizeInterviewAnswers(existing.answersJson),
        input.itemKey,
        validated.value
      )
      const screening = mergeScreeningMirror(sanitizeScreening(existing.screeningJson), answers)
      await tx
        .update(clientBackgroundInterviews)
        .set({
          answersJson: answers,
          screeningJson: screening,
          updatedAt: new Date(),
        })
        .where(eq(clientBackgroundInterviews.clientBackgroundInterviewId, existing.clientBackgroundInterviewId))
      await writeAudit(tx, {
        practiceId: input.practiceId,
        userId: input.userId,
        clientId: input.clientId,
        eventType: "client_background_interview.answers_updated",
        entityType: "client_background_interview",
        entityId: existing.clientBackgroundInterviewId,
      })
      return { answers, screening }
    }).then(async (result) => {
      if (result.answers) {
        await writeBlockAnswerMirrors(input.clientId, input.practiceId, result.answers)
      }
      return result
    })
  } catch {
    return { error: "Could not save the interview answer." }
  }
}

export async function saveInterviewAnswersBulk(input: {
  clientId: string
  practiceId: string
  userId: string
  answers: InterviewAnswersJson
}): Promise<{ error?: string; answers?: InterviewAnswersJson; screening?: ScreeningAnswers }> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }
  const supplied = sanitizeInterviewAnswers(input.answers)
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({
          clientBackgroundInterviewId: clientBackgroundInterviews.clientBackgroundInterviewId,
          answersJson: clientBackgroundInterviews.answersJson,
          screeningJson: clientBackgroundInterviews.screeningJson,
        })
        .from(clientBackgroundInterviews)
        .where(
          and(
            eq(clientBackgroundInterviews.clientId, input.clientId),
            eq(clientBackgroundInterviews.practiceId, input.practiceId),
            eq(clientBackgroundInterviews.status, "in_progress")
          )
        )
        .limit(1)
      if (!existing) return { error: "There is no background interview in progress." }
      // Section sign-off only comes from confirmInterviewSection, which checks the questions.
      const storedDecisions = sanitizeInterviewAnswers(existing.answersJson).clientDecisions
      const clientDecisions = { ...supplied.clientDecisions }
      for (const key of Object.keys(clientDecisions)) {
        if (key.startsWith("intake.")) delete clientDecisions[key]
      }
      for (const [key, value] of Object.entries(storedDecisions)) {
        if (key.startsWith("intake.")) clientDecisions[key] = value
      }
      const answers: InterviewAnswersJson = {
        ...supplied,
        clientDecisions,
        sections: sanitizeInterviewAnswers(existing.answersJson).sections,
      }
      const screening = mergeScreeningMirror(sanitizeScreening(existing.screeningJson), answers)
      await tx
        .update(clientBackgroundInterviews)
        .set({
          answersJson: answers,
          screeningJson: screening,
          updatedAt: new Date(),
        })
        .where(eq(clientBackgroundInterviews.clientBackgroundInterviewId, existing.clientBackgroundInterviewId))
      await writeAudit(tx, {
        practiceId: input.practiceId,
        userId: input.userId,
        clientId: input.clientId,
        eventType: "client_background_interview.answers_updated",
        entityType: "client_background_interview",
        entityId: existing.clientBackgroundInterviewId,
      })
      return { answers, screening }
    }).then(async (result) => {
      if (result.answers) {
        await writeBlockAnswerMirrors(input.clientId, input.practiceId, result.answers)
      }
      return result
    })
  } catch {
    return { error: "Could not save the interview answers." }
  }
}

export async function saveInterviewScreening(input: {
  clientId: string
  practiceId: string
  userId: string
  screening: unknown
}): Promise<{ error?: string; screening?: ScreeningAnswers }> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }
  const screening = sanitizeScreening(input.screening)
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ clientBackgroundInterviewId: clientBackgroundInterviews.clientBackgroundInterviewId })
        .from(clientBackgroundInterviews)
        .where(
          and(
            eq(clientBackgroundInterviews.clientId, input.clientId),
            eq(clientBackgroundInterviews.practiceId, input.practiceId),
            eq(clientBackgroundInterviews.status, "in_progress")
          )
        )
        .limit(1)
      if (!existing) return { error: "There is no background interview in progress." }
      await tx
        .update(clientBackgroundInterviews)
        .set({ screeningJson: screening, updatedAt: new Date() })
        .where(eq(clientBackgroundInterviews.clientBackgroundInterviewId, existing.clientBackgroundInterviewId))
      await writeAudit(tx, {
        practiceId: input.practiceId,
        userId: input.userId,
        clientId: input.clientId,
        eventType: "client_background_interview.screening_updated",
        entityType: "client_background_interview",
        entityId: existing.clientBackgroundInterviewId,
      })
      return { screening }
    })
  } catch {
    return { error: "Could not save the screening answers." }
  }
}

async function verifiedSelfReportId(
  tx: Tx,
  clientId: string,
  practiceId: string,
  selfReportId: string | null
): Promise<string | null> {
  if (!selfReportId) return null
  const [row] = await tx
    .select({ id: assessmentResults.assessmentResultId })
    .from(assessmentResults)
    .innerJoin(
      assessmentInstances,
      eq(assessmentInstances.assessmentInstanceId, assessmentResults.assessmentInstanceId)
    )
    .innerJoin(
      assessmentDefinitions,
      eq(assessmentDefinitions.assessmentDefinitionId, assessmentInstances.assessmentDefinitionId)
    )
    .where(
      and(
        eq(assessmentResults.assessmentResultId, selfReportId),
        eq(assessmentResults.clientId, clientId),
        eq(assessmentResults.practiceId, practiceId),
        eq(assessmentInstances.practiceId, practiceId),
        eq(assessmentDefinitions.assessmentCode, BACKGROUND_ASSESSMENT_CODE)
      )
    )
    .limit(1)
  return row?.id ?? null
}

export async function confirmInterviewSection(input: {
  clientId: string
  practiceId: string
  userId: string
  sectionNumber: number
  heldTaps?: Partial<InterviewHeldTaps>
  acceptFieldKeys?: readonly unknown[]
  selfReportId?: string | null
}): Promise<{
  error?: string
  answers?: InterviewAnswersJson
  screening?: ScreeningAnswers
  demographics?: Partial<Demographics>
  latestStressors?: {
    assessmentResultId: string
    assessmentDate: string
    answers: FormAnswers
  } | null
}> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }
  const confirmFile = await loadInterviewConfirmFile(input.clientId, input.practiceId)
  if (!confirmFile) return { error: "Client was not found." }
  const selfReport = await loadLatestBackgroundSelfReport(input.clientId, input.practiceId)
  const suggestions = selfReport
    ? backgroundSelfReportToClientBackground(selfReport.report)
    : null
  const isStressorsSection = input.sectionNumber === INTERVIEW_STRESSORS_SECTION_NUMBER
  const [
    stressorsDefinition,
    latestPractitionerStressors,
    latestClientStressors,
  ] = isStressorsSection
    ? await Promise.all([
        loadFormDefinitionByCode(STRESSORS_ASSESSMENT_CODE),
        loadLatestPractitionerStressorsResult(input.clientId, input.practiceId),
        loadLatestClientStressorsResult(input.clientId, input.practiceId),
      ])
    : [null, null, null]
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({
          clientBackgroundInterviewId: clientBackgroundInterviews.clientBackgroundInterviewId,
          practitionerProfileId: clientBackgroundInterviews.practitionerProfileId,
          startedAt: clientBackgroundInterviews.startedAt,
          answersJson: clientBackgroundInterviews.answersJson,
          screeningJson: clientBackgroundInterviews.screeningJson,
        })
        .from(clientBackgroundInterviews)
        .where(
          and(
            eq(clientBackgroundInterviews.clientId, input.clientId),
            eq(clientBackgroundInterviews.practiceId, input.practiceId),
            eq(clientBackgroundInterviews.status, "in_progress")
          )
        )
        .limit(1)
      if (!existing) return { error: "There is no background interview in progress." }
      let answersForConfirm = sanitizeInterviewAnswers(existing.answersJson)
      const nowIso = new Date().toISOString()

      // Apply held item answers (e.g. Yes / No lines held until Confirm, FM-8).
      const section = INTERVIEW_SECTIONS.find((item) => item.number === input.sectionNumber)
      if (!section) return { error: "Unknown interview section." }
      const sectionItemKeys = new Set(section.items.map((item) => item.key))
      if (input.heldTaps?.itemAnswers) {
        for (const [key, rawValue] of Object.entries(input.heldTaps.itemAnswers)) {
          if (!sectionItemKeys.has(key)) continue
          const validated = validateItemAnswer(key, rawValue)
          if (!validated.ok) return { error: validated.error }
          answersForConfirm = setItemAnswer(answersForConfirm, key, validated.value)
        }
      }

      // Section 15 (Current stressors, Round ST.2): create a new dated STRESSORS result on
      // first save, update only this interview's result on subsequent saves, or confirm with
      // no result when nothing is answered.
      let sectionMeta: { stressorsResultId?: string | null } | undefined
      let savedLatestStressors:
        | { assessmentResultId: string; assessmentDate: string; answers: FormAnswers }
        | null
        | undefined
      if (section.number === INTERVIEW_STRESSORS_SECTION_NUMBER) {
        const existingInterviewResultId =
          answersForConfirm.sections[String(INTERVIEW_STRESSORS_SECTION_NUMBER)]
            ?.stressorsResultId ?? null
        const interviewOwnResult = existingInterviewResultId
          ? await loadStressorsResultById(
              existingInterviewResultId,
              input.clientId,
              input.practiceId
            )
          : null
        const baseAnswers =
          interviewOwnResult?.answers ??
          latestPractitionerStressors?.answers ??
          null
        const baseState = prefillInterviewStressors(baseAnswers)
        const sanitizedHeld: Partial<
          Record<
            import("@/lib/assessments/definitions/stressors").StressorsCategoryKey,
            "yes" | "no"
          >
        > = {}
        if (input.heldTaps?.stressors) {
          for (const [key, value] of Object.entries(input.heldTaps.stressors)) {
            if (isStressorsCategoryKey(key) && (value === "yes" || value === "no")) {
              sanitizedHeld[key] = value
            }
          }
        }
        const withHeld = applyHeldStressors(baseState, sanitizedHeld)
        const acceptStressorKeys = (input.acceptFieldKeys ?? []).filter(
          isStressorsCategoryKey
        )
        const clientAnswers = extractClientStressorsAnswers(
          latestClientStressors?.answers
        )
        const resolvedState = applyAcceptedClientStressors(
          withHeld,
          clientAnswers,
          acceptStressorKeys
        )

        const plan = planInterviewStressorsSave({
          existingInterviewResultId,
          state: resolvedState,
        })
        const interviewAssessmentDate = interviewDateToAssessmentTimestamp(existing.startedAt)
        const now = new Date()

        if (plan.action === "create") {
          if (!stressorsDefinition) {
            return { error: "Stressors assessment definition not found." }
          }
          const rows = toResponseRows(stressorsDefinition.elements, plan.formAnswers)
          const created = await persistNewPractitionerAssessmentInTx(tx, {
            definition: stressorsDefinition,
            clientId: input.clientId,
            practiceId: input.practiceId,
            practitionerProfileId: existing.practitionerProfileId,
            userId: input.userId,
            sessionNoteId: null,
            assessmentDate: interviewAssessmentDate,
            rows,
            scored: null,
            now,
          })
          sectionMeta = { stressorsResultId: created.assessmentResultId }
          savedLatestStressors = {
            assessmentResultId: created.assessmentResultId,
            assessmentDate: interviewAssessmentDate.toISOString(),
            answers: plan.formAnswers,
          }
        } else if (plan.action === "update") {
          if (!stressorsDefinition) {
            return { error: "Stressors assessment definition not found." }
          }
          const [owned] = await tx
            .select({
              assessmentInstanceId: assessmentResults.assessmentInstanceId,
              assessmentResultId: assessmentResults.assessmentResultId,
            })
            .from(assessmentResults)
            .innerJoin(
              assessmentInstances,
              eq(
                assessmentResults.assessmentInstanceId,
                assessmentInstances.assessmentInstanceId
              )
            )
            .innerJoin(
              assessmentDefinitions,
              eq(
                assessmentInstances.assessmentDefinitionId,
                assessmentDefinitions.assessmentDefinitionId
              )
            )
            .where(
              and(
                eq(assessmentResults.assessmentResultId, plan.existingResultId),
                eq(assessmentResults.clientId, input.clientId),
                eq(assessmentResults.practiceId, input.practiceId),
                eq(assessmentDefinitions.assessmentCode, STRESSORS_ASSESSMENT_CODE)
              )
            )
            .limit(1)

          const rows = toResponseRows(stressorsDefinition.elements, plan.formAnswers)
          if (owned) {
            await persistEditPractitionerAssessmentInTx(tx, {
              definition: stressorsDefinition,
              instanceId: owned.assessmentInstanceId,
              clientId: input.clientId,
              practiceId: input.practiceId,
              userId: input.userId,
              assessmentDate: interviewAssessmentDate,
              rows,
              scored: null,
              now,
            })
            sectionMeta = { stressorsResultId: owned.assessmentResultId }
            savedLatestStressors = {
              assessmentResultId: owned.assessmentResultId,
              assessmentDate: interviewAssessmentDate.toISOString(),
              answers: plan.formAnswers,
            }
          } else if (hasAnyStressorAnswer(resolvedState)) {
            const created = await persistNewPractitionerAssessmentInTx(tx, {
              definition: stressorsDefinition,
              clientId: input.clientId,
              practiceId: input.practiceId,
              practitionerProfileId: existing.practitionerProfileId,
              userId: input.userId,
              sessionNoteId: null,
              assessmentDate: interviewAssessmentDate,
              rows,
              scored: null,
              now,
            })
            sectionMeta = { stressorsResultId: created.assessmentResultId }
            savedLatestStressors = {
              assessmentResultId: created.assessmentResultId,
              assessmentDate: interviewAssessmentDate.toISOString(),
              answers: plan.formAnswers,
            }
          } else {
            sectionMeta = { stressorsResultId: null }
            savedLatestStressors = null
          }
        } else {
          sectionMeta = { stressorsResultId: null }
        }
      }

      // Presence from the stored file (not the browser). Demographics refreshed in this tx.
      const family = await loadFamily(tx, input.clientId, input.practiceId)
      let demographics = await demographicsInTx(tx, input.clientId, input.practiceId)
      const changedSections = new Set<ClientFieldSection>()

      // Apply held client choices (Use / Keep) and held Yes / No taps for sections 5–10 (FM-8, IV-7).
      if (input.heldTaps?.clientChoices) {
        for (const [key, choice] of Object.entries(input.heldTaps.clientChoices)) {
          if (!isClientFieldKey(key)) continue
          if (interviewSectionNumberForClientField(key) !== input.sectionNumber) continue
          if (choice !== "used" && choice !== "kept") continue
          if (choice === "used") {
            if (!suggestions || (input.selfReportId && selfReport?.resultId !== input.selfReportId)) {
              return { error: SELF_REPORT_CHANGED_ERROR }
            }
            const decided = decideClientField({
              answers: answersForConfirm,
              demographics,
              suggestions,
              fieldKey: key,
              choice: "used",
              at: nowIso,
            })
            if (!decided.ok) return { error: decided.error }
            answersForConfirm = decided.answers
            demographics = decided.demographics
            for (const sec of decided.changedSections) changedSections.add(sec)
          } else {
            answersForConfirm = setClientDecision(answersForConfirm, key, "kept", nowIso)
          }
        }
      }

      if (input.heldTaps?.yesNoFields) {
        for (const [key, value] of Object.entries(input.heldTaps.yesNoFields)) {
          if (!isHeldYesNoFieldKey(key) || typeof value !== "boolean") continue
          if (interviewSectionNumberForClientField(key) !== input.sectionNumber) continue
          demographics = applyYesNoFieldValue(demographics, key, value)
          changedSections.add(clientFieldSection(key))
        }
      }

      // Accept any remaining purple client changes passed by "Accept N client changes and confirm".
      const acceptKeys = (input.acceptFieldKeys ?? []).filter(
        (key): key is import("@/lib/client-background/interview-client-fields").ClientFieldKey =>
          isClientFieldKey(key) &&
          interviewSectionNumberForClientField(key) === input.sectionNumber
      )
      if (acceptKeys.length > 0) {
        if (!suggestions || (input.selfReportId && selfReport?.resultId !== input.selfReportId)) {
          return { error: SELF_REPORT_CHANGED_ERROR }
        }
        for (const key of acceptKeys) {
          if (answersForConfirm.clientDecisions[key]) continue
          const applied = applyClientField(key, suggestions, demographics)
          if (!applied.ok) return { error: applied.error }
          demographics = applied.demographics
          changedSections.add(applied.section)
          answersForConfirm = setClientDecision(answersForConfirm, key, "used", nowIso)
        }
      }

      let changedDemographics: Partial<Demographics> | undefined
      if (changedSections.size > 0) {
        const { patch, changed } = demographicsPatch(demographics, [...changedSections])
        await upsertBackgroundColumnInTx(tx, input.clientId, input.practiceId, input.userId, patch)
        changedDemographics = changed
      }

      const file = {
        ...confirmFile,
        demographics,
        relationships: family.people,
      }
      const { detailHasValue, extraItems } = confirmDetailHasValue(
        input.sectionNumber,
        file,
        answersForConfirm
      )
      if (section.number === 13 || section.number === 14) {
        const sectionNumber = section.number as HistoryYnSectionNumber
        const issueRows = await tx
          .select()
          .from(clientHistoryIssues)
          .where(
            and(
              eq(clientHistoryIssues.clientId, input.clientId),
              eq(clientHistoryIssues.practiceId, input.practiceId)
            )
          )
        const eventRows = await tx
          .select()
          .from(clientEventRecords)
          .where(
            and(
              eq(clientEventRecords.clientId, input.clientId),
              eq(clientEventRecords.practiceId, input.practiceId)
            )
          )
        const issues = issueRows.map(toHistoryIssue)
        const events = eventRows.map(toEvent)
        const hasEntries = historyYnEntriesFromFile(sectionNumber, issues, events)
        answersForConfirm = settleHistoryYnEntriesAsYes(
          sectionNumber,
          answersForConfirm,
          hasEntries,
          suggestions
        )
        const counts = historyYnConfirmCounts(
          sectionNumber,
          answersForConfirm,
          suggestions,
          issues,
          hasEntries
        )
        // FM-11: open yellow warnings never block Confirm; stale client changes still refuse.
        if (counts.clientChanges > 0) {
          return {
            error:
              "The client's answers waiting in this section have changed. Reload the page and try again.",
          }
        }
      } else if (section.number === 11) {
        const [backgroundRow] = await tx
          .select()
          .from(clientBackgrounds)
          .where(
            and(
              eq(clientBackgrounds.clientId, input.clientId),
              eq(clientBackgrounds.practiceId, input.practiceId)
            )
          )
          .limit(1)
        const recordedStatus = toClientRelationshipStatus(backgroundRow ?? null)
        const counts = section5ConfirmCounts({
          answers: answersForConfirm,
          suggestions,
          recordedStatus,
          blocks: file.blocks,
          people: file.relationships,
        })
        // FM-11: open yellow warnings never block Confirm; stale client changes still refuse.
        if (counts.clientChanges > 0) {
          return {
            error:
              "The client's answers waiting in this section have changed. Reload the page and try again.",
          }
        }
      }
      const confirmed = confirmSectionAnswers(
        answersForConfirm,
        input.sectionNumber,
        detailHasValue,
        extraItems,
        nowIso,
        sectionMeta
      )
      if (!confirmed.ok) return { error: confirmed.error }
      const screening = mergeScreeningMirror(sanitizeScreening(existing.screeningJson), confirmed.answers)
      await tx
        .update(clientBackgroundInterviews)
        .set({
          answersJson: confirmed.answers,
          screeningJson: screening,
          updatedAt: new Date(),
        })
        .where(eq(clientBackgroundInterviews.clientBackgroundInterviewId, existing.clientBackgroundInterviewId))
      await writeAudit(tx, {
        practiceId: input.practiceId,
        userId: input.userId,
        clientId: input.clientId,
        eventType: "client_background_interview.section_confirmed",
        entityType: "client_background_interview",
        entityId: existing.clientBackgroundInterviewId,
      })
      return {
        answers: confirmed.answers,
        screening,
        ...(changedDemographics ? { demographics: changedDemographics } : {}),
        ...(savedLatestStressors !== undefined
          ? { latestStressors: savedLatestStressors }
          : {}),
      }
    }).then(async (result) => {
      if ("answers" in result && result.answers) {
        await writeBlockAnswerMirrors(input.clientId, input.practiceId, result.answers)
      }
      return result
    })
  } catch {
    return { error: "Could not confirm the interview section." }
  }
}

async function inProgressInterviewInTx(tx: Tx, clientId: string, practiceId: string) {
  const [row] = await tx
    .select({
      clientBackgroundInterviewId: clientBackgroundInterviews.clientBackgroundInterviewId,
      answersJson: clientBackgroundInterviews.answersJson,
      screeningJson: clientBackgroundInterviews.screeningJson,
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

async function demographicsInTx(tx: Tx, clientId: string, practiceId: string): Promise<Demographics> {
  const [background] = await tx
    .select()
    .from(clientBackgrounds)
    .where(and(eq(clientBackgrounds.clientId, clientId), eq(clientBackgrounds.practiceId, practiceId)))
    .limit(1)
  return background ? demographicsFromStored(background) : emptyDemographics()
}

/** Suggestions from the client's latest self-report, only when it is the one the page showed. */
async function shownSelfReportSuggestions(
  clientId: string,
  practiceId: string,
  selfReportId: unknown
): Promise<ClientBackgroundSuggestions | null> {
  if (typeof selfReportId !== "string" || !selfReportId) return null
  const selfReport = await loadLatestBackgroundSelfReport(clientId, practiceId)
  if (!selfReport || selfReport.resultId !== selfReportId) return null
  return backgroundSelfReportToClientBackground(selfReport.report)
}

function demographicsPatch(demographics: Demographics, sections: readonly ClientFieldSection[]) {
  const patch: BackgroundColumnPatch = {}
  const changed: Partial<Demographics> = {}
  if (sections.includes("identity")) {
    patch.identityJson = changed.identity = demographics.identity
  }
  if (sections.includes("education")) {
    patch.educationJson = changed.education = demographics.education
  }
  if (sections.includes("occupation")) {
    patch.occupationJson = changed.occupation = demographics.occupation
  }
  if (sections.includes("livingSituation")) {
    patch.livingSituationJson = changed.livingSituation = demographics.livingSituation
  }
  return { patch, changed }
}

/**
 * Interview sections 3 and 7: Use client's (copy the stored self-report answer onto the file) or
 * Keep (leave the file) for one field, and record the choice on the interview.
 */
export async function decideInterviewClientAnswer(input: {
  clientId: string
  practiceId: string
  userId: string
  fieldKey: unknown
  choice: unknown
  selfReportId: unknown
}): Promise<{ error?: string; answers?: InterviewAnswersJson; demographics?: Partial<Demographics> }> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }
  const suggestions = await shownSelfReportSuggestions(input.clientId, input.practiceId, input.selfReportId)
  if (!suggestions) return { error: SELF_REPORT_CHANGED_ERROR }
  try {
    return await db.transaction(async (tx) => {
      const interview = await inProgressInterviewInTx(tx, input.clientId, input.practiceId)
      if (!interview) return { error: "There is no background interview in progress." }
      const decided = decideClientField({
        answers: sanitizeInterviewAnswers(interview.answersJson),
        demographics: await demographicsInTx(tx, input.clientId, input.practiceId),
        suggestions,
        fieldKey: input.fieldKey,
        choice: input.choice,
        at: new Date().toISOString(),
      })
      if (!decided.ok) return { error: decided.error }
      const { patch, changed } = demographicsPatch(decided.demographics, decided.changedSections)
      if (decided.changedSections.length > 0) {
        await upsertBackgroundColumnInTx(tx, input.clientId, input.practiceId, input.userId, patch)
      }
      await tx
        .update(clientBackgroundInterviews)
        .set({ answersJson: decided.answers, updatedAt: new Date() })
        .where(eq(clientBackgroundInterviews.clientBackgroundInterviewId, interview.clientBackgroundInterviewId))
      await writeAudit(tx, {
        practiceId: input.practiceId,
        userId: input.userId,
        clientId: input.clientId,
        eventType:
          input.choice === "used"
            ? "client_background_interview.client_answer_used"
            : "client_background_interview.client_answer_kept",
        entityType: "client_background_interview",
        entityId: interview.clientBackgroundInterviewId,
      })
      return { answers: decided.answers, demographics: changed }
    })
  } catch {
    return { error: "Could not save your choice." }
  }
}

/**
 * "Accept N client changes and confirm": Use client's for every field still waiting in section 3
 * or 7 (values from the stored self-report), then confirm the section, in one transaction.
 */
export async function acceptInterviewClientChangesAndConfirm(input: {
  clientId: string
  practiceId: string
  userId: string
  sectionNumber: number
  fieldKeys: unknown
  selfReportId: unknown
}): Promise<{
  error?: string
  answers?: InterviewAnswersJson
  screening?: ScreeningAnswers
  demographics?: Partial<Demographics>
}> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }
  const suggestions = await shownSelfReportSuggestions(input.clientId, input.practiceId, input.selfReportId)
  if (!suggestions) return { error: SELF_REPORT_CHANGED_ERROR }
  const confirmFile = await loadInterviewConfirmFile(input.clientId, input.practiceId)
  if (!confirmFile) return { error: "Client was not found." }
  try {
    return await db
      .transaction(async (tx) => {
        const interview = await inProgressInterviewInTx(tx, input.clientId, input.practiceId)
        if (!interview) return { error: "There is no background interview in progress." }
        const family = await loadFamily(tx, input.clientId, input.practiceId)
        const accepted = acceptClientChangesAndConfirm({
          answers: sanitizeInterviewAnswers(interview.answersJson),
          demographics: await demographicsInTx(tx, input.clientId, input.practiceId),
          suggestions,
          relationships: family.people,
          sectionNumber: input.sectionNumber,
          confirmFile: {
            clientDisplayName: confirmFile.clientDisplayName,
            preferredName: confirmFile.preferredName,
            dateOfBirth: confirmFile.dateOfBirth,
            ageLabel: confirmFile.ageLabel,
            phone: confirmFile.phone,
            email: confirmFile.email,
            address: confirmFile.address,
            comms: confirmFile.comms,
            blocks: confirmFile.blocks,
            emergencyContacts: confirmFile.emergencyContacts,
            medicalContacts: confirmFile.medicalContacts,
            claimTypeCodes: confirmFile.claimTypeCodes,
          },
          expectedFieldKeys: Array.isArray(input.fieldKeys) ? input.fieldKeys : [],
          at: new Date().toISOString(),
        })
        if (!accepted.ok) return { error: accepted.error }
        const { patch, changed } = demographicsPatch(accepted.demographics, accepted.changedSections)
        if (accepted.changedSections.length > 0) {
          await upsertBackgroundColumnInTx(tx, input.clientId, input.practiceId, input.userId, patch)
        }
        const screening = mergeScreeningMirror(sanitizeScreening(interview.screeningJson), accepted.answers)
        await tx
          .update(clientBackgroundInterviews)
          .set({ answersJson: accepted.answers, screeningJson: screening, updatedAt: new Date() })
          .where(eq(clientBackgroundInterviews.clientBackgroundInterviewId, interview.clientBackgroundInterviewId))
        const audit = {
          practiceId: input.practiceId,
          userId: input.userId,
          clientId: input.clientId,
          entityType: "client_background_interview",
          entityId: interview.clientBackgroundInterviewId,
        }
        if (accepted.appliedFieldKeys.length > 0) {
          await writeAudit(tx, { ...audit, eventType: "client_background_interview.client_changes_accepted" })
        }
        await writeAudit(tx, { ...audit, eventType: "client_background_interview.section_confirmed" })
        return { answers: accepted.answers, screening, demographics: changed }
      })
      .then(async (result) => {
        if (result.answers) {
          await writeBlockAnswerMirrors(input.clientId, input.practiceId, result.answers)
        }
        return result
      })
  } catch {
    return { error: "Could not confirm the interview section." }
  }
}

/**
 * Section 5: Accept purple status + previous Yes/No, then confirm. Never places names.
 */
export async function acceptSection5ClientChangesAndConfirm(input: {
  clientId: string
  practiceId: string
  userId: string
  fieldKeys: unknown
  selfReportId: unknown
}): Promise<{
  error?: string
  answers?: InterviewAnswersJson
  screening?: ScreeningAnswers
  relationshipStatus?: ClientRelationshipStatusValue
}> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }
  const suggestions = await shownSelfReportSuggestions(input.clientId, input.practiceId, input.selfReportId)
  if (!suggestions) return { error: SELF_REPORT_CHANGED_ERROR }
  const confirmFile = await loadInterviewConfirmFile(input.clientId, input.practiceId)
  if (!confirmFile) return { error: "Client was not found." }
  try {
    const [interview] = await db
      .select({
        clientBackgroundInterviewId: clientBackgroundInterviews.clientBackgroundInterviewId,
        answersJson: clientBackgroundInterviews.answersJson,
        screeningJson: clientBackgroundInterviews.screeningJson,
      })
      .from(clientBackgroundInterviews)
      .where(
        and(
          eq(clientBackgroundInterviews.clientId, input.clientId),
          eq(clientBackgroundInterviews.practiceId, input.practiceId),
          eq(clientBackgroundInterviews.status, "in_progress")
        )
      )
      .limit(1)
    if (!interview) return { error: "There is no background interview in progress." }

    const [backgroundRow] = await db
      .select()
      .from(clientBackgrounds)
      .where(
        and(
          eq(clientBackgrounds.clientId, input.clientId),
          eq(clientBackgrounds.practiceId, input.practiceId)
        )
      )
      .limit(1)
    const recordedStatus = toClientRelationshipStatus(backgroundRow ?? null)
    const at = new Date().toISOString()
    const prepared = prepareAcceptSection5({
      answers: sanitizeInterviewAnswers(interview.answersJson),
      suggestions,
      recordedStatus,
      blocks: confirmFile.blocks,
      people: confirmFile.relationships,
      expectedFieldKeys: Array.isArray(input.fieldKeys) ? input.fieldKeys : [],
      at,
    })
    if (!prepared.ok) return { error: prepared.error }

    let relationshipStatus: ClientRelationshipStatusValue | undefined
    if (prepared.applyStatus) {
      const saved = await saveRelationshipStatusWithCurrentBlock({
        clientId: input.clientId,
        practiceId: input.practiceId,
        userId: input.userId,
        relationshipStatus: prepared.applyStatus,
      })
      if (saved && "error" in saved && saved.error) return { error: saved.error }
      relationshipStatus = prepared.applyStatus
    }

    const screening = mergeScreeningMirror(sanitizeScreening(interview.screeningJson), prepared.answers)
    await db.transaction(async (tx) => {
      await tx
        .update(clientBackgroundInterviews)
        .set({ answersJson: prepared.answers, screeningJson: screening, updatedAt: new Date() })
        .where(
          eq(clientBackgroundInterviews.clientBackgroundInterviewId, interview.clientBackgroundInterviewId)
        )
      const audit = {
        practiceId: input.practiceId,
        userId: input.userId,
        clientId: input.clientId,
        entityType: "client_background_interview",
        entityId: interview.clientBackgroundInterviewId,
      }
      await writeAudit(tx, {
        ...audit,
        eventType: "client_background_interview.client_changes_accepted",
      })
      await writeAudit(tx, { ...audit, eventType: "client_background_interview.section_confirmed" })
    })
    await writeBlockAnswerMirrors(input.clientId, input.practiceId, prepared.answers)
    return { answers: prepared.answers, screening, relationshipStatus }
  } catch {
    return { error: "Could not confirm the interview section." }
  }
}

/**
 * Record that the practitioner chose a relationship status in section 5 (marks decision).
 * Status itself is saved via saveRelationshipStatusWithCurrentBlock.
 */
export async function markInterviewRelationshipStatusDecision(input: {
  clientId: string
  practiceId: string
  userId: string
  choice?: "used" | "kept"
}): Promise<{ error?: string; answers?: InterviewAnswersJson }> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }
  try {
    return await db.transaction(async (tx) => {
      const interview = await inProgressInterviewInTx(tx, input.clientId, input.practiceId)
      if (!interview) return { error: "There is no background interview in progress." }
      const choice = input.choice ?? "used"
      const answers =
        choice === "kept"
          ? setClientDecision(
              sanitizeInterviewAnswers(interview.answersJson),
              RELATIONSHIP_STATUS_FIELD_KEY,
              "kept",
              new Date().toISOString()
            )
          : setClientDecision(
              sanitizeInterviewAnswers(interview.answersJson),
              RELATIONSHIP_STATUS_FIELD_KEY,
              "used",
              new Date().toISOString()
            )
      await tx
        .update(clientBackgroundInterviews)
        .set({ answersJson: answers, updatedAt: new Date() })
        .where(eq(clientBackgroundInterviews.clientBackgroundInterviewId, interview.clientBackgroundInterviewId))
      await writeAudit(tx, {
        practiceId: input.practiceId,
        userId: input.userId,
        clientId: input.clientId,
        eventType: "client_background_interview.client_answer_used",
        entityType: "client_background_interview",
        entityId: interview.clientBackgroundInterviewId,
      })
      return { answers }
    })
  } catch {
    return { error: "Could not save relationship status." }
  }
}

/**
 * Sections 8–9: Accept purple Yes/No lines (and section 8 waiting entries), then confirm.
 * Section 8 creates issues for ticked entries (name only; year episode when when-text has one).
 */
export async function acceptHistoryYnSectionClientChangesAndConfirm(input: {
  clientId: string
  practiceId: string
  userId: string
  sectionNumber: HistoryYnSectionNumber
  fieldKeys: unknown
  selfReportId: unknown
  heldItemAnswers?: Record<string, InterviewAnswerValue>
}): Promise<{
  error?: string
  answers?: InterviewAnswersJson
  screening?: ScreeningAnswers
  issues?: HistoryIssue[]
  events?: EventRecord[]
}> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }
  const suggestions = await shownSelfReportSuggestions(input.clientId, input.practiceId, input.selfReportId)
  if (!suggestions) return { error: SELF_REPORT_CHANGED_ERROR }
  try {
    const [interview] = await db
      .select({
        clientBackgroundInterviewId: clientBackgroundInterviews.clientBackgroundInterviewId,
        answersJson: clientBackgroundInterviews.answersJson,
        screeningJson: clientBackgroundInterviews.screeningJson,
      })
      .from(clientBackgroundInterviews)
      .where(
        and(
          eq(clientBackgroundInterviews.clientId, input.clientId),
          eq(clientBackgroundInterviews.practiceId, input.practiceId),
          eq(clientBackgroundInterviews.status, "in_progress")
        )
      )
      .limit(1)
    if (!interview) return { error: "There is no background interview in progress." }

    const issueRows = await db
      .select()
      .from(clientHistoryIssues)
      .where(
        and(
          eq(clientHistoryIssues.clientId, input.clientId),
          eq(clientHistoryIssues.practiceId, input.practiceId)
        )
      )
    const eventRows = await db
      .select()
      .from(clientEventRecords)
      .where(
        and(
          eq(clientEventRecords.clientId, input.clientId),
          eq(clientEventRecords.practiceId, input.practiceId)
        )
      )
    const existingIssues = issueRows.map(toHistoryIssue)
    const existingEvents = eventRows.map(toEvent)
    const hasEntries = historyYnEntriesFromFile(
      input.sectionNumber,
      existingIssues,
      existingEvents
    )
    let baseAnswers = sanitizeInterviewAnswers(interview.answersJson)
    if (input.heldItemAnswers) {
      const sectionDef = INTERVIEW_SECTIONS.find((item) => item.number === input.sectionNumber)
      const allowedKeys = new Set(sectionDef?.items.map((item) => item.key) ?? [])
      for (const [key, rawVal] of Object.entries(input.heldItemAnswers)) {
        if (!allowedKeys.has(key)) continue
        const validated = validateItemAnswer(key, rawVal)
        if (!validated.ok) return { error: validated.error }
        baseAnswers = setItemAnswer(baseAnswers, key, validated.value)
      }
    }
    const at = new Date().toISOString()
    const prepared = prepareAcceptHistoryYnSection({
      sectionNumber: input.sectionNumber,
      answers: baseAnswers,
      suggestions,
      issues: existingIssues,
      expectedFieldKeys: Array.isArray(input.fieldKeys) ? input.fieldKeys : [],
      at,
      hasEntries,
    })
    if (!prepared.ok) return { error: prepared.error }

    const newIssues: HistoryIssue[] = []
    const newEvents: EventRecord[] = []
    for (const row of prepared.issuesToCreate) {
      let createdIssue: HistoryIssue | undefined
      let createdEvent: EventRecord | undefined
      const saved = await saveClientDecision({
        clientId: input.clientId,
        practiceId: input.practiceId,
        userId: input.userId,
        fieldKey: row.fieldKey,
        choice: "used",
        eventType: "client_background_interview.client_answer_used",
        entityType: "client_history_issue",
        entityId: input.clientId,
        fallback: "Could not confirm the interview section.",
        change: async (tx) => {
          const made = await createHistoryIssue({
            clientId: input.clientId,
            practiceId: input.practiceId,
            userId: input.userId,
            issue: {
              issueId: "",
              category: row.category,
              about: "self",
              relationshipRecordId: null,
              aboutOther: "",
              title: row.title,
              treatmentAnswer: "",
              displayOrder: 0,
            },
            firstEpisode: row.firstEpisode,
            executor: tx,
          })
          if (made.error || !made.issue) {
            throw new UserMessage(made.error ?? "Could not add this issue.")
          }
          createdIssue = made.issue
          createdEvent = made.event
          return {
            recordId: made.issue.issueId,
            restore: { kind: "history_entry", createdIssueId: made.issue.issueId },
          }
        },
      })
      if (saved.error) return { error: saved.error }
      if (createdIssue) newIssues.push(createdIssue)
      if (createdEvent) newEvents.push(createdEvent)
    }

    const [interviewAfter] = await db
      .select({ answersJson: clientBackgroundInterviews.answersJson })
      .from(clientBackgroundInterviews)
      .where(
        eq(clientBackgroundInterviews.clientBackgroundInterviewId, interview.clientBackgroundInterviewId)
      )
      .limit(1)
    const answersAfter = sanitizeInterviewAnswers(interviewAfter?.answersJson)
    const finished = finishAcceptHistoryYnSection({
      sectionNumber: input.sectionNumber,
      answers: {
        ...answersAfter,
        items: { ...answersAfter.items, ...prepared.answers.items },
        clientDecisions: {
          ...answersAfter.clientDecisions,
          ...prepared.answers.clientDecisions,
        },
      },
      created: [],
      at,
    })
    if (!finished.ok) return { error: finished.error }

    const screening = mergeScreeningMirror(sanitizeScreening(interview.screeningJson), finished.answers)
    await db.transaction(async (tx) => {
      await tx
        .update(clientBackgroundInterviews)
        .set({ answersJson: finished.answers, screeningJson: screening, updatedAt: new Date() })
        .where(
          eq(clientBackgroundInterviews.clientBackgroundInterviewId, interview.clientBackgroundInterviewId)
        )
      const audit = {
        practiceId: input.practiceId,
        userId: input.userId,
        clientId: input.clientId,
        entityType: "client_background_interview",
        entityId: interview.clientBackgroundInterviewId,
      }
      await writeAudit(tx, {
        ...audit,
        eventType: "client_background_interview.client_changes_accepted",
      })
      await writeAudit(tx, { ...audit, eventType: "client_background_interview.section_confirmed" })
    })
    return {
      answers: finished.answers,
      screening,
      issues: [...existingIssues, ...newIssues],
      events: newEvents,
    }
  } catch {
    return { error: "Could not confirm the interview section." }
  }
}

/** @deprecated Prefer acceptHistoryYnSectionClientChangesAndConfirm({ sectionNumber: 13, … }). */
export async function acceptSection8ClientChangesAndConfirm(input: {
  clientId: string
  practiceId: string
  userId: string
  fieldKeys: unknown
  selfReportId: unknown
}) {
  return acceptHistoryYnSectionClientChangesAndConfirm({ ...input, sectionNumber: 13 })
}

/** Tick one client history entry: create the issue and record the decision. */
export async function tickHistoryEntry(input: {
  clientId: string
  practiceId: string
  userId: string
  fieldKey: string
  selfReportId: unknown
}): Promise<{
  error?: string
  answers?: InterviewAnswersJson
  issue?: HistoryIssue
  event?: EventRecord
}> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }
  const suggestions = await shownSelfReportSuggestions(input.clientId, input.practiceId, input.selfReportId)
  if (!suggestions) return { error: SELF_REPORT_CHANGED_ERROR }
  const parsed = parseHistoryEntryFieldKey(input.fieldKey)
  if (!parsed) return { error: "Unknown client answer." }
  const entry = suggestions.history?.[parsed.screeningKey]?.entries?.[parsed.index]
  if (!entry) {
    return {
      error: "The client's answers waiting in this section have changed. Reload the page and try again.",
    }
  }
  const question = HISTORY_QUESTIONS[parsed.screeningKey as HistoryQuestionKey]
  if (!question?.eventType) return { error: "Unknown client answer." }
  const title = (entry.what ?? "").trim() || historyEntryLabel(entry)
  if (!title) return { error: "Enter an issue name." }

  let issue: HistoryIssue | undefined
  let event: EventRecord | undefined
  const saved = await saveClientDecision({
    clientId: input.clientId,
    practiceId: input.practiceId,
    userId: input.userId,
    fieldKey: input.fieldKey,
    choice: "used",
    eventType: "client_background_interview.client_answer_used",
    entityType: "client_history_issue",
    entityId: input.clientId,
    fallback: "Could not save your choice.",
    change: async (tx) => {
      const created = await createHistoryIssue({
        clientId: input.clientId,
        practiceId: input.practiceId,
        userId: input.userId,
        issue: {
          issueId: "",
          category: question.eventType,
          about: "self",
          relationshipRecordId: null,
          aboutOther: "",
          title,
          treatmentAnswer: "",
          displayOrder: 0,
        },
        firstEpisode: firstEpisodeFromWhen(entry.when ?? ""),
        executor: tx,
      })
      if (created.error || !created.issue) {
        throw new UserMessage(created.error ?? "Could not add this issue.")
      }
      issue = created.issue
      event = created.event
      return {
        recordId: created.issue.issueId,
        restore: { kind: "history_entry", createdIssueId: created.issue.issueId },
      }
    },
  })
  if (saved.error) return { error: saved.error }
  return { answers: saved.answers, issue, event }
}

/** Cross (don't add) or Undo a crossed history entry decision. */
export async function decideHistoryEntry(input: {
  clientId: string
  practiceId: string
  userId: string
  fieldKey: string
  choice: "kept" | "clear"
  selfReportId: unknown
}): Promise<{ error?: string; answers?: InterviewAnswersJson }> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }
  const suggestions = await shownSelfReportSuggestions(input.clientId, input.practiceId, input.selfReportId)
  if (!suggestions) return { error: SELF_REPORT_CHANGED_ERROR }
  if (input.choice === "clear") {
    const { undoClientDecision } = await import("@/lib/client-background/undo-client-decision")
    return undoClientDecision({
      clientId: input.clientId,
      practiceId: input.practiceId,
      userId: input.userId,
      fieldKey: input.fieldKey,
    })
  }
  return saveClientDecision({
    clientId: input.clientId,
    practiceId: input.practiceId,
    userId: input.userId,
    fieldKey: input.fieldKey,
    choice: "kept",
    eventType: "client_background_interview.client_answer_kept",
    entityType: "client_background_interview",
    entityId: input.clientId,
    fallback: "Could not save your choice.",
  })
}

/**
 * Undo a ticked history entry: delete the issue it created (when known) and clear the decision.
 */
export async function undoTickedHistoryEntry(input: {
  clientId: string
  practiceId: string
  userId: string
  fieldKey: string
  issueId: string | null
  selfReportId: unknown
}): Promise<{ error?: string; answers?: InterviewAnswersJson; deletedIssueId?: string }> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }
  const suggestions = await shownSelfReportSuggestions(input.clientId, input.practiceId, input.selfReportId)
  if (!suggestions) return { error: SELF_REPORT_CHANGED_ERROR }
  const { undoClientDecision } = await import("@/lib/client-background/undo-client-decision")
  return undoClientDecision({
    clientId: input.clientId,
    practiceId: input.practiceId,
    userId: input.userId,
    fieldKey: input.fieldKey,
  })
}

export async function completeBackgroundInterview(input: {
  clientId: string
  practiceId: string
  userId: string
  selfReportId: string | null
}): Promise<{ error?: string }> {
  const client = await assertClient(input.clientId, input.practiceId)
  if (!client) return { error: "Client was not found." }

  try {
    return await db.transaction(async (tx) => {
      const [interview] = await tx
        .select()
        .from(clientBackgroundInterviews)
        .where(
          and(
            eq(clientBackgroundInterviews.clientId, input.clientId),
            eq(clientBackgroundInterviews.practiceId, input.practiceId),
            eq(clientBackgroundInterviews.status, "in_progress")
          )
        )
        .limit(1)
      if (!interview) return { error: "There is no background interview in progress." }

      const [clientRow] = await tx
        .select({ dateOfBirth: clients.dateOfBirth })
        .from(clients)
        .where(and(eq(clients.clientId, input.clientId), eq(clients.practiceId, input.practiceId)))
        .limit(1)

      const [background] = await tx
        .select()
        .from(clientBackgrounds)
        .where(
          and(eq(clientBackgrounds.clientId, input.clientId), eq(clientBackgrounds.practiceId, input.practiceId))
        )
        .limit(1)

      const family = await loadFamily(tx, input.clientId, input.practiceId)
      const eventRows = await tx
        .select()
        .from(clientEventRecords)
        .where(
          and(eq(clientEventRecords.clientId, input.clientId), eq(clientEventRecords.practiceId, input.practiceId))
        )
      const dateOfBirth = clientRow?.dateOfBirth ?? null
      const events = eventRows.map((row) => settleEventDates(toEvent(row), dateOfBirth))
      const answers = sanitizeInterviewAnswers(interview.answersJson)
      const unfinished = sectionsNotConfirmed(answers)
      if (unfinished.length > 0) {
        return { error: "Confirm every interview section before completing." }
      }
      const screening = finalScreeningAnswers(
        mergeScreeningMirror(sanitizeScreening(interview.screeningJson), answers),
        events,
        dateOfBirth
      )
      const completedAt = new Date()
      const demographics = background ? demographicsFromStored(background) : emptyDemographics()
      const stressors = sanitizeStressors(background?.stressorsJson)
      const selfReportId = await verifiedSelfReportId(
        tx,
        input.clientId,
        input.practiceId,
        input.selfReportId
      )
      const snapshot = {
        demographics,
        relationshipStatus: toClientRelationshipStatus(background ?? null),
        relationships: family.people,
        events,
        screening,
        stressors,
        answers,
      }

      await tx
        .update(clientBackgroundInterviews)
        .set({
          status: "completed",
          completedAt,
          screeningJson: screening,
          answersJson: answers,
          snapshotJson: snapshot,
          selfReportId,
          updatedAt: completedAt,
        })
        .where(eq(clientBackgroundInterviews.clientBackgroundInterviewId, interview.clientBackgroundInterviewId))

      await tx
        .update(clients)
        .set({ backgroundCapturedAt: completedAt, updatedAt: completedAt })
        .where(and(eq(clients.clientId, input.clientId), eq(clients.practiceId, input.practiceId)))

      await writeAudit(tx, {
        practiceId: input.practiceId,
        userId: input.userId,
        clientId: input.clientId,
        eventType: "client_background_interview.completed",
        entityType: "client_background_interview",
        entityId: interview.clientBackgroundInterviewId,
      })
      return {}
    })
  } catch {
    return { error: "Could not complete the background interview." }
  }
}
