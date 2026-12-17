/**
 * Intake pre-fill for a client already on file (Round IN.2b, CP-11).
 * Pure. Medicare and NDIS numbers leave this function only as last three digits.
 */

import { serializePersonListEntry } from "@/lib/assessments/form-lists"
import type { FormAnswers } from "@/lib/assessments/form-rules"

/** Saved when the client keeps Medicare or NDIS details that are already on file. */
export const INTAKE_ON_FILE_VALUE = "on_file"

export const INTAKE_ON_FILE_LABEL = "On file, not changed"

export const INTAKE_ON_FILE_KEYS = [
  "in_medicare_number",
  "in_medicare_irn",
  "in_medicare_expiry",
  "in_ndis_number",
] as const

export function intakeOnFileDisplay(value: string): string {
  return value === INTAKE_ON_FILE_VALUE ? INTAKE_ON_FILE_LABEL : value
}

/** Mark unchanged on-file Medicare and NDIS fields for submit. */
export function markUnchangedOnFileAnswers(
  answers: FormAnswers,
  input: {
    medicareOnFile: boolean
    medicareChanged: boolean
    ndisOnFile: boolean
    ndisChanged: boolean
  }
): FormAnswers {
  const next = { ...answers }
  const funding = next.in_funding ?? []
  if (
    input.medicareOnFile &&
    !input.medicareChanged &&
    funding.includes("medicare")
  ) {
    next.in_medicare_number = [INTAKE_ON_FILE_VALUE]
    next.in_medicare_irn = [INTAKE_ON_FILE_VALUE]
    next.in_medicare_expiry = [INTAKE_ON_FILE_VALUE]
  }
  if (input.ndisOnFile && !input.ndisChanged && funding.includes("ndis")) {
    next.in_ndis_number = [INTAKE_ON_FILE_VALUE]
  }
  return next
}

export type IntakePrefillRecord = {
  firstName: string | null
  lastName: string | null
  preferredName: string | null
  dateOfBirth: string | null
  phone: string | null
  email: string | null
  address: string | null
  reminderOptOut: boolean
  preSessionOptOut: boolean
  medicare: {
    cardNumber: string | null
    irn: string | null
    expiry: string | null
  } | null
  ndis: {
    number: string | null
    planManagement: string | null
  } | null
  emergencyContacts: {
    contactId: string
    name: string
    role: string | null
    phone: string | null
  }[]
  mainMedicalContact: {
    firstName: string
    lastName: string
    organisation: string | null
  } | null
  otherMedicalContacts: {
    firstName: string
    lastName: string
    profession: string | null
    organisation: string | null
  }[]
  takingMedication: "yes" | "no" | boolean | null
}

export type IntakePrefillResult = {
  answers: FormAnswers
  /** Safe display line, or null when no Medicare card is on file. */
  medicareOnFile: string | null
  /** Safe display line, or null when no NDIS number is on file. */
  ndisOnFile: string | null
  /** Date of birth that was pre-filled, for the later check. */
  prefilledDateOfBirth: string | null
}

function text(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim() : ""
}

function lastThree(value: string | null | undefined): string | null {
  const digits = (value ?? "").replace(/\s/g, "")
  if (digits.length < 3) return null
  return digits.slice(-3)
}

function expiryLabel(value: string | null | undefined): string | null {
  const raw = text(value)
  const yearMonth = /^(\d{4})-(\d{2})$/.exec(raw)
  if (yearMonth) return `${yearMonth[2]}/${yearMonth[1]}`
  const monthYear = /^(\d{2})\/(\d{4})$/.exec(raw)
  if (monthYear) return raw
  return null
}

export function medicareOnFileLabel(input: {
  cardNumber: string | null
  irn: string | null
  expiry: string | null
}): string | null {
  const ending = lastThree(input.cardNumber)
  if (!ending) return null
  const parts = [`Card ending …${ending}`]
  const irn = text(input.irn)
  if (irn) parts.push(`IRN ${irn}`)
  const expiry = expiryLabel(input.expiry)
  if (expiry) parts.push(`expires ${expiry}`)
  return parts.join(" · ")
}

export function ndisOnFileLabel(number: string | null | undefined): string | null {
  const ending = lastThree(number)
  if (!ending) return null
  return `NDIS number ending …${ending}`
}

function put(answers: FormAnswers, key: string, value: string) {
  if (value) answers[key] = [value]
}

export function buildIntakePrefill(record: IntakePrefillRecord): IntakePrefillResult {
  const answers: FormAnswers = {}
  put(answers, "in_first_name", text(record.firstName))
  put(answers, "in_last_name", text(record.lastName))
  put(answers, "in_preferred_name", text(record.preferredName))
  const dob = text(record.dateOfBirth)
  put(answers, "in_date_of_birth", dob)
  put(answers, "in_phone", text(record.phone))
  put(answers, "in_email", text(record.email))
  put(answers, "in_address", text(record.address))
  answers.in_reminders = [record.reminderOptOut ? "no" : "yes"]
  answers.in_pre_session = [record.preSessionOptOut ? "no" : "yes"]

  const funding: string[] = []
  if (record.medicare?.cardNumber) funding.push("medicare")
  if (record.ndis?.number) funding.push("ndis")
  if (funding.length > 0) answers.in_funding = funding

  if (record.ndis?.planManagement === "plan_managed") {
    answers.in_ndis_managed = ["plan_manager"]
  } else if (record.ndis?.planManagement === "self_managed") {
    answers.in_ndis_managed = ["self_managed"]
  }

  if (record.emergencyContacts.length > 0) {
    answers.in_emergency_contacts = record.emergencyContacts.map((contact) =>
      serializePersonListEntry({
        firstName: contact.name,
        role: contact.role ?? undefined,
        phone: contact.phone ?? undefined,
        contactId: contact.contactId,
      })
    )
  }

  if (record.mainMedicalContact) {
    answers.in_has_gp = ["yes"]
    put(answers, "in_gp_first_name", text(record.mainMedicalContact.firstName))
    put(answers, "in_gp_last_name", text(record.mainMedicalContact.lastName))
    put(answers, "in_gp_clinic", text(record.mainMedicalContact.organisation))
  }

  if (record.otherMedicalContacts.length > 0) {
    answers.in_other_professionals = record.otherMedicalContacts.map((contact) =>
      serializePersonListEntry({
        firstName: contact.firstName || undefined,
        lastName: contact.lastName || undefined,
        role: contact.profession ?? undefined,
        organisation: contact.organisation ?? undefined,
      })
    )
  }

  if (record.takingMedication === true || record.takingMedication === "yes") {
    answers.in_medication = ["yes"]
  } else if (record.takingMedication === false || record.takingMedication === "no") {
    answers.in_medication = ["no"]
  }

  return {
    answers,
    medicareOnFile: record.medicare
      ? medicareOnFileLabel(record.medicare)
      : null,
    ndisOnFile: record.ndis ? ndisOnFileLabel(record.ndis.number) : null,
    prefilledDateOfBirth: dob || null,
  }
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

export function formatDobLong(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim())
  if (!match) return iso
  const month = MONTHS[Number(match[2]) - 1]
  if (!month) return iso
  return `${Number(match[3])} ${month} ${match[1]}`
}

export const DATE_OF_BIRTH_FUTURE_ERROR =
  "Date of birth can't be in the future."

export function dateOfBirthIsFuture(value: string, today: string): boolean {
  const next = value.trim()
  return /^\d{4}-\d{2}-\d{2}$/.test(next) && next > today
}

/** A changed date of birth needs the confirm dialog. A future date is a field error, not a dialog. */
export function dateOfBirthNeedsCheck(
  value: string,
  prefilled: string | null | undefined,
  today: string
): "different" | null {
  const next = value.trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(next)) return null
  if (dateOfBirthIsFuture(next, today)) return null
  const held = (prefilled ?? "").trim()
  if (held && next !== held) return "different"
  return null
}
