/**
 * Intake answers update the client record (Round IN.2).
 * planIntakeChanges is pure. applyIntakeChanges runs inside the submit transaction.
 */

import { and, asc, eq } from "drizzle-orm"

import {
  claims,
  claimTypes,
  clientBackgrounds,
  clientEmergencyContacts,
  clients,
} from "@/db/schema"
import { recordAudit } from "@/lib/audit/record"
import { parsePersonListEntry } from "@/lib/assessments/form-lists"
import type { FormAnswers } from "@/lib/assessments/form-rules"
import { INTAKE_ON_FILE_VALUE } from "@/lib/assessments/intake-prefill"
import { sanitizeMedicationSupervision } from "@/lib/client-background/medication"
import type { TakingMedicationAnswer } from "@/lib/client-background/types"
import { monthYearStored } from "@/lib/dates/month-year"
import { todayDateString } from "@/lib/dates/practice-time"
import { db } from "@/lib/db"

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

export type IntakeCurrent = {
  client: {
    firstName: string
    preferredName: string | null
    lastName: string
    dateOfBirth: string | null
    email: string | null
    phone: string | null
    address: string | null
    reminderOptOut: boolean
    preSessionOptOut: boolean
  }
  medicareClaim: {
    claimId: string
    medicareCardNumber: string | null
    medicareIrn: string | null
    medicareExpiry: string | null
  } | null
  ndisClaim: {
    claimId: string
    insuranceReferenceNumber: string | null
    planManagement: string | null
  } | null
  emergencyContacts: {
    contactId?: string
    name: string
    role?: string | null
    phone: string | null
  }[]
  /** Stored value as read (boolean legacy or "yes"/"no"). */
  takingMedication: TakingMedicationAnswer | boolean | null
}

export type IntakeAudit = {
  field: string
  previous: unknown
}

export type IntakePlan = {
  clientUpdates: Partial<{
    firstName: string
    lastName: string
    preferredName: string
    dateOfBirth: string
    phone: string
    email: string
    address: string
    reminderOptOut: boolean
    preSessionOptOut: boolean
  }>
  audits: IntakeAudit[]
  medicare:
    | {
        action: "update" | "create"
        claimId: string | null
        medicareCardNumber: string
        medicareIrn: string
        medicareExpiry: string
      }
    | null
  ndis:
    | {
        action: "update" | "create"
        claimId: string | null
        insuranceReferenceNumber: string
        planManagement: string | null
        /** Update plan management only; leave the stored number as it is. */
        planManagementOnly?: boolean
      }
    | null
  /** Insurance and private health never create a claim. */
  insurerClaims: never[]
  emergencyContactsToAdd: {
    name: string
    role: string | null
    phone: string | null
  }[]
  emergencyContactsToUpdate: {
    contactId: string
    name: string
    role: string | null
    phone: string | null
  }[]
  takingMedication: TakingMedicationAnswer | null
}

/** Normalize boolean or "yes"/"no" to the app's TakingMedicationAnswer. */
export function normalizeTakingMedication(
  value: unknown
): TakingMedicationAnswer | null {
  if (value === true || value === "yes") return "yes"
  if (value === false || value === "no") return "no"
  return null
}

/**
 * Next medication_json after an intake Yes/No answer.
 * "no" clears the prescribing doctor (same rule as the interview panel).
 * Writes the new key only.
 */
export function medicationJsonForIntakeAnswer(
  current: Record<string, unknown> | null | undefined,
  takingMedication: TakingMedicationAnswer
): Record<string, unknown> {
  const parsed = sanitizeMedicationSupervision(current)
  return {
    takingMedication,
    supervisingProfessionalId:
      takingMedication === "yes" ? parsed.supervisingProfessionalId : null,
  }
}

function firstAnswer(answers: FormAnswers, key: string): string {
  const value = answers[key]?.[0]
  return typeof value === "string" ? value.trim() : ""
}

/** Typed value for a Medicare or NDIS field. `on_file` means no new value. */
export function intakeTypedAnswer(answers: FormAnswers, key: string): string {
  const value = firstAnswer(answers, key)
  return value === INTAKE_ON_FILE_VALUE ? "" : value
}

function ticked(answers: FormAnswers, value: string): boolean {
  return (answers.in_funding ?? []).includes(value)
}

function medicareExpiryToYearMonth(value: string): string | null {
  const stored = monthYearStored(value)
  return stored || null
}

function medicareDetailsValid(
  card: string,
  irn: string,
  expiry: string
): { card: string; irn: string; expiry: string } | null {
  const digits = card.replace(/\s/g, "")
  if (!/^\d{10}$/.test(digits)) return null
  if (!/^[1-9]$/.test(irn.trim())) return null
  const stored = medicareExpiryToYearMonth(expiry)
  if (!stored) return null
  return { card: digits, irn: irn.trim(), expiry: stored }
}

function sameContact(
  existing: { name: string; phone: string | null },
  name: string,
  phone: string | null
): boolean {
  return (
    existing.name.trim().toLowerCase() === name.trim().toLowerCase() &&
    (existing.phone ?? "").trim() === (phone ?? "").trim()
  )
}

export function planIntakeChanges(
  answers: FormAnswers,
  current: IntakeCurrent,
  today: string = todayDateString()
): IntakePlan {
  const clientUpdates: IntakePlan["clientUpdates"] = {}
  const audits: IntakeAudit[] = []

  const textFields: Array<{
    answer: string
    field: keyof IntakePlan["clientUpdates"]
    current: string | null
  }> = [
    { answer: "in_first_name", field: "firstName", current: current.client.firstName },
    { answer: "in_last_name", field: "lastName", current: current.client.lastName },
    {
      answer: "in_preferred_name",
      field: "preferredName",
      current: current.client.preferredName,
    },
    {
      answer: "in_date_of_birth",
      field: "dateOfBirth",
      current: current.client.dateOfBirth,
    },
    { answer: "in_phone", field: "phone", current: current.client.phone },
    { answer: "in_email", field: "email", current: current.client.email },
    { answer: "in_address", field: "address", current: current.client.address },
  ]

  for (const item of textFields) {
    const next = firstAnswer(answers, item.answer)
    if (!next) continue
    if (item.field === "dateOfBirth" && next > today) continue
    if ((item.current ?? "") === next) continue
    ;(clientUpdates as Record<string, string>)[item.field] = next
    audits.push({ field: item.field, previous: item.current ?? null })
  }

  const reminders = firstAnswer(answers, "in_reminders")
  if (reminders === "yes" || reminders === "no") {
    const next = reminders === "no"
    if (current.client.reminderOptOut !== next) {
      clientUpdates.reminderOptOut = next
      audits.push({
        field: "reminderOptOut",
        previous: current.client.reminderOptOut,
      })
    }
  }

  const preSession = firstAnswer(answers, "in_pre_session")
  if (preSession === "yes" || preSession === "no") {
    const next = preSession === "no"
    if (current.client.preSessionOptOut !== next) {
      clientUpdates.preSessionOptOut = next
      audits.push({
        field: "preSessionOptOut",
        previous: current.client.preSessionOptOut,
      })
    }
  }

  let medicare: IntakePlan["medicare"] = null
  if (ticked(answers, "medicare")) {
    const valid = medicareDetailsValid(
      intakeTypedAnswer(answers, "in_medicare_number"),
      intakeTypedAnswer(answers, "in_medicare_irn"),
      intakeTypedAnswer(answers, "in_medicare_expiry")
    )
    if (valid) {
      const existing = current.medicareClaim
      const unchanged =
        existing &&
        (existing.medicareCardNumber ?? "").replace(/\s/g, "") === valid.card &&
        (existing.medicareIrn ?? "") === valid.irn &&
        (existing.medicareExpiry ?? "") === valid.expiry
      if (!unchanged) {
        medicare = {
          action: existing ? "update" : "create",
          claimId: existing?.claimId ?? null,
          medicareCardNumber: valid.card,
          medicareIrn: valid.irn,
          medicareExpiry: valid.expiry,
        }
        audits.push({
          field: "medicareCardNumber",
          previous: existing?.medicareCardNumber ?? null,
        })
        audits.push({
          field: "medicareIrn",
          previous: existing?.medicareIrn ?? null,
        })
        audits.push({
          field: "medicareExpiry",
          previous: existing?.medicareExpiry ?? null,
        })
      }
    }
  }

  let ndis: IntakePlan["ndis"] = null
  if (ticked(answers, "ndis")) {
    const number = intakeTypedAnswer(answers, "in_ndis_number")
    if (number) {
      const managed = firstAnswer(answers, "in_ndis_managed")
      const planManagement =
        managed === "plan_manager"
          ? "plan_managed"
          : managed === "self_managed"
            ? "self_managed"
            : (current.ndisClaim?.planManagement ?? null)
      const existing = current.ndisClaim
      const unchanged =
        existing &&
        (existing.insuranceReferenceNumber ?? "") === number &&
        (existing.planManagement ?? null) === planManagement
      if (!unchanged) {
        ndis = {
          action: existing ? "update" : "create",
          claimId: existing?.claimId ?? null,
          insuranceReferenceNumber: number,
          planManagement,
        }
        audits.push({
          field: "insuranceReferenceNumber",
          previous: existing?.insuranceReferenceNumber ?? null,
        })
        audits.push({
          field: "planManagement",
          previous: existing?.planManagement ?? null,
        })
      }
    } else if (current.ndisClaim) {
      const managed = firstAnswer(answers, "in_ndis_managed")
      const planManagement =
        managed === "plan_manager"
          ? "plan_managed"
          : managed === "self_managed"
            ? "self_managed"
            : null
      if (
        planManagement &&
        planManagement !== (current.ndisClaim.planManagement ?? null)
      ) {
        ndis = {
          action: "update",
          claimId: current.ndisClaim.claimId,
          insuranceReferenceNumber:
            current.ndisClaim.insuranceReferenceNumber ?? "",
          planManagement,
          planManagementOnly: true,
        }
        audits.push({
          field: "planManagement",
          previous: current.ndisClaim.planManagement ?? null,
        })
      }
    }
  }

  const emergencyContactsToAdd: IntakePlan["emergencyContactsToAdd"] = []
  const emergencyContactsToUpdate: IntakePlan["emergencyContactsToUpdate"] = []
  const seen = [...current.emergencyContacts]
  const submittedIds = new Set<string>()
  for (const raw of answers.in_emergency_contacts ?? []) {
    const entry = parsePersonListEntry(raw, {
      fields: ["firstName", "role", "phone"],
    })
    const name = entry?.firstName?.trim()
    if (!name) continue
    const phone = entry?.phone?.trim() || null
    const role = entry?.role?.trim() || null
    const contactId = entry?.contactId?.trim()
    const existing = contactId
      ? current.emergencyContacts.find((contact) => contact.contactId === contactId)
      : undefined
    if (existing?.contactId) {
      submittedIds.add(existing.contactId)
      const same =
        existing.name.trim() === name &&
        (existing.phone ?? "").trim() === (phone ?? "") &&
        (existing.role ?? "").trim() === (role ?? "")
      if (!same) {
        emergencyContactsToUpdate.push({
          contactId: existing.contactId,
          name,
          role,
          phone,
        })
        audits.push({ field: "emergencyContact", previous: existing.name })
      }
      continue
    }
    if (seen.some((contact) => sameContact(contact, name, phone))) continue
    emergencyContactsToAdd.push({ name, role, phone })
    seen.push({ name, phone })
    audits.push({ field: "emergencyContact", previous: null })
  }
  for (const contact of current.emergencyContacts) {
    if (!contact.contactId || submittedIds.has(contact.contactId)) continue
    audits.push({
      field: "emergencyContactRemovedByClient",
      previous: contact.contactId,
    })
  }

  let takingMedication: TakingMedicationAnswer | null = null
  const medication = firstAnswer(answers, "in_medication")
  if (medication === "yes" || medication === "no") {
    const next: TakingMedicationAnswer = medication
    if (normalizeTakingMedication(current.takingMedication) !== next) {
      takingMedication = next
      audits.push({
        field: "takingMedication",
        previous: current.takingMedication,
      })
    }
  }

  return {
    clientUpdates,
    audits,
    medicare,
    ndis,
    insurerClaims: [],
    emergencyContactsToAdd,
    emergencyContactsToUpdate,
    takingMedication,
  }
}

async function claimTypeIdFor(
  tx: Tx,
  practiceId: string,
  code: string
): Promise<string | null> {
  const [row] = await tx
    .select({ claimTypeId: claimTypes.claimTypeId })
    .from(claimTypes)
    .where(
      and(
        eq(claimTypes.practiceId, practiceId),
        eq(claimTypes.code, code),
        eq(claimTypes.isActive, true)
      )
    )
    .limit(1)
  return row?.claimTypeId ?? null
}

export async function applyIntakeChanges(
  tx: Tx,
  input: {
    clientId: string
    practiceId: string
    answers: FormAnswers
  }
): Promise<void> {
  const [client] = await tx
    .select({
      firstName: clients.firstName, preferredName: clients.preferredName,
      lastName: clients.lastName,
      dateOfBirth: clients.dateOfBirth,
      email: clients.email,
      phone: clients.phone,
      address: clients.address,
      reminderOptOut: clients.reminderOptOut,
      preSessionOptOut: clients.preSessionOptOut,
    })
    .from(clients)
    .where(
      and(
        eq(clients.clientId, input.clientId),
        eq(clients.practiceId, input.practiceId)
      )
    )
    .limit(1)

  if (!client) return

  const claimRows = await tx
    .select({
      claimId: claims.claimId,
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
        eq(claims.clientId, input.clientId),
        eq(claims.practiceId, input.practiceId),
        eq(claims.isActive, true)
      )
    )

  const medicareRow = claimRows.find((row) => row.code === "medicare") ?? null
  const ndisRow = claimRows.find((row) => row.code === "ndis") ?? null

  const contacts = await tx
    .select({
      contactId: clientEmergencyContacts.contactId,
      name: clientEmergencyContacts.name,
      role: clientEmergencyContacts.role,
      phone: clientEmergencyContacts.phone,
      displayOrder: clientEmergencyContacts.displayOrder,
    })
    .from(clientEmergencyContacts)
    .where(
      and(
        eq(clientEmergencyContacts.clientId, input.clientId),
        eq(clientEmergencyContacts.practiceId, input.practiceId)
      )
    )
    .orderBy(asc(clientEmergencyContacts.displayOrder))

  const [background] = await tx
    .select({
      clientBackgroundId: clientBackgrounds.clientBackgroundId,
      medicationJson: clientBackgrounds.medicationJson,
    })
    .from(clientBackgrounds)
    .where(
      and(
        eq(clientBackgrounds.clientId, input.clientId),
        eq(clientBackgrounds.practiceId, input.practiceId)
      )
    )
    .limit(1)

  const medicationRecord =
    background?.medicationJson &&
    typeof background.medicationJson === "object" &&
    !Array.isArray(background.medicationJson)
      ? (background.medicationJson as Record<string, unknown>)
      : null
  const rawTaking = medicationRecord?.takingMedication
  const taking =
    rawTaking === true ||
    rawTaking === false ||
    rawTaking === "yes" ||
    rawTaking === "no"
      ? rawTaking
      : null

  const plan = planIntakeChanges(input.answers, {
    client,
    medicareClaim: medicareRow
      ? {
          claimId: medicareRow.claimId,
          medicareCardNumber: medicareRow.medicareCardNumber,
          medicareIrn: medicareRow.medicareIrn,
          medicareExpiry: medicareRow.medicareExpiry,
        }
      : null,
    ndisClaim: ndisRow
      ? {
          claimId: ndisRow.claimId,
          insuranceReferenceNumber: ndisRow.insuranceReferenceNumber,
          planManagement: ndisRow.planManagement,
        }
      : null,
    emergencyContacts: contacts.map((row) => ({
      contactId: row.contactId,
      name: row.name,
      role: row.role,
      phone: row.phone,
    })),
    takingMedication: taking,
  })

  const now = new Date()

  if (Object.keys(plan.clientUpdates).length > 0) {
    await tx
      .update(clients)
      .set({ ...plan.clientUpdates, updatedAt: now })
      .where(
        and(
          eq(clients.clientId, input.clientId),
          eq(clients.practiceId, input.practiceId)
        )
      )
  }

  if (plan.medicare) {
    if (plan.medicare.action === "update" && plan.medicare.claimId) {
      await tx
        .update(claims)
        .set({
          medicareCardNumber: plan.medicare.medicareCardNumber,
          medicareIrn: plan.medicare.medicareIrn,
          medicareExpiry: plan.medicare.medicareExpiry,
          updatedAt: now,
        })
        .where(
          and(
            eq(claims.claimId, plan.medicare.claimId),
            eq(claims.practiceId, input.practiceId)
          )
        )
    } else {
      const claimTypeId = await claimTypeIdFor(tx, input.practiceId, "medicare")
      if (claimTypeId) {
        await tx.insert(claims).values({
          practiceId: input.practiceId,
          clientId: input.clientId,
          claimTypeId,
          medicareCardNumber: plan.medicare.medicareCardNumber,
          medicareIrn: plan.medicare.medicareIrn,
          medicareExpiry: plan.medicare.medicareExpiry,
        })
      }
    }
  }

  if (plan.ndis) {
    if (plan.ndis.action === "update" && plan.ndis.claimId) {
      await tx
        .update(claims)
        .set({
          ...(plan.ndis.planManagementOnly
            ? {}
            : { insuranceReferenceNumber: plan.ndis.insuranceReferenceNumber }),
          planManagement: plan.ndis.planManagement,
          updatedAt: now,
        })
        .where(
          and(
            eq(claims.claimId, plan.ndis.claimId),
            eq(claims.practiceId, input.practiceId)
          )
        )
    } else {
      const claimTypeId = await claimTypeIdFor(tx, input.practiceId, "ndis")
      if (claimTypeId) {
        await tx.insert(claims).values({
          practiceId: input.practiceId,
          clientId: input.clientId,
          claimTypeId,
          insuranceReferenceNumber: plan.ndis.insuranceReferenceNumber,
          planManagement: plan.ndis.planManagement,
        })
      }
    }
  }

  for (const contact of plan.emergencyContactsToUpdate) {
    await tx
      .update(clientEmergencyContacts)
      .set({
        name: contact.name,
        role: contact.role,
        phone: contact.phone,
        updatedAt: now,
      })
      .where(
        and(
          eq(clientEmergencyContacts.contactId, contact.contactId),
          eq(clientEmergencyContacts.clientId, input.clientId),
          eq(clientEmergencyContacts.practiceId, input.practiceId)
        )
      )
  }

  if (plan.emergencyContactsToAdd.length > 0) {
    let order =
      contacts.reduce((max, row) => Math.max(max, row.displayOrder), 0) + 1
    for (const contact of plan.emergencyContactsToAdd) {
      await tx.insert(clientEmergencyContacts).values({
        clientId: input.clientId,
        practiceId: input.practiceId,
        name: contact.name,
        role: contact.role,
        phone: contact.phone,
        displayOrder: order,
      })
      order += 1
    }
  }

  if (plan.takingMedication !== null) {
    const nextJson = medicationJsonForIntakeAnswer(
      medicationRecord,
      plan.takingMedication
    )
    if (background) {
      await tx
        .update(clientBackgrounds)
        .set({ medicationJson: nextJson, updatedAt: now })
        .where(
          eq(
            clientBackgrounds.clientBackgroundId,
            background.clientBackgroundId
          )
        )
    } else {
      await tx.insert(clientBackgrounds).values({
        clientId: input.clientId,
        practiceId: input.practiceId,
        medicationJson: nextJson,
      })
    }
  }

  for (const audit of plan.audits) {
    await recordAudit(tx, {
      practiceId: input.practiceId,
      clientId: input.clientId,
      userId: null,
      eventType: "client_record.updated_from_intake",
      entityType: "client",
      entityId: input.clientId,
      details:
        audit.field === "emergencyContactRemovedByClient"
          ? { field: audit.field, contactId: audit.previous }
          : { field: audit.field, previous: audit.previous },
    })
  }
}
