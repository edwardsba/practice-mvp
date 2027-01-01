"use server"

import { and, asc, eq } from "drizzle-orm"

import { getPractice } from "@/app/practice/actions"
import { getPractitionerProfile } from "@/app/practitioner/actions"
import {
  claimTypes,
  clientEmergencyContacts,
  clientMedicalContacts,
  clientRelationshipRecords,
} from "@/db/schema"
import {
  getAppointmentTypeById,
  getClaimTypesForAppointmentTypes,
} from "@/lib/actions/appointment-types"
import {
  getProfessionalById,
  getProfessionalOrganisationById,
  getProfessions,
} from "@/lib/actions/contacts"
import {
  getClaimById,
  getClaimTypes,
  getClaimsForClientDropdown,
  getFundingApprovalById,
  getFundingApprovalTypeById,
  getFundingApprovalTypesForForm,
} from "@/lib/actions/funding"
import {
  getMembership,
  getPracticesForMembershipSelect,
} from "@/lib/actions/practitioner-practice"
import { getReportTypeById, getReportTypes } from "@/lib/actions/report-types"
import { requirePractitionerContext } from "@/lib/auth"
import { loadEmergencyContacts } from "@/lib/crisis-plans/load"
import { db } from "@/lib/db"
import { PRIVATE_CLAIM_TYPE_NAME } from "@/lib/funding/referral"
import { loadMedicalContactsForClient } from "@/lib/medical-contacts/load"
import { treatingProfessionalsOf } from "@/lib/medical-contacts/treating-professionals"
import { pickerRow } from "@/lib/pickers/rows"
import type { PanelStart } from "@/lib/navigation/panel-url"

/**
 * What the record panel's forms and details need, asked for when a panel opens (PN-2).
 * Each sends only what its form or details show (PV-1), and only from this practice.
 */

/** The practice a new record is saved in: always the signed-in person's. */
export async function panelPracticeId(): Promise<string> {
  return (await requirePractitionerContext()).practiceId
}

/** An id from an address can be anything. The database would refuse a wrong one with an error. */
function recordId(id: string | null | undefined): string | null {
  return id && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id) ? id : null
}

/** Lists a page shows beside the record, which the panel doesn't. */
function without<Row extends object, Key extends keyof Row>(row: Row, ...keys: Key[]): Omit<Row, Key> {
  const kept = { ...row }
  for (const key of keys) delete kept[key]
  return kept
}

/** The client an address says a new record is for, when they are this practice's. */
async function startClient(id: string | undefined, practiceId: string): Promise<string | null> {
  const found = recordId(id)
  return found && (await pickerRow("client", found, practiceId)) ? found : null
}

// --- contacts ---

export async function loadProfessional(id: string) {
  const found = recordId(id) ? await getProfessionalById(id) : null
  return found && { professional: found.professional, organisationLinks: found.organisationLinks }
}

export async function loadProfessionalForm(id: string | null) {
  const { practiceId } = await requirePractitionerContext()
  const [professions, professional] = await Promise.all([
    getProfessions(practiceId),
    id ? loadProfessional(id) : null,
  ])
  return id && !professional ? null : { professions, professional }
}

export async function loadOrganisation(id: string) {
  const found = recordId(id) ? await getProfessionalOrganisationById(id) : null
  return found && { organisation: found.organisation }
}

// --- a client's contacts ---

/** One of a client's treating professionals, or for a new one just the client they're for. */
export async function loadTreatingProfessional(id: string) {
  const { practiceId } = await requirePractitionerContext()
  const found = recordId(id)
  if (!found) return null
  const [row] = await db
    .select({ clientId: clientMedicalContacts.clientId })
    .from(clientMedicalContacts)
    .where(and(eq(clientMedicalContacts.medicalContactId, found), eq(clientMedicalContacts.practiceId, practiceId)))
    .limit(1)
  if (!row) return null
  const contact = treatingProfessionalsOf(await loadMedicalContactsForClient(row.clientId, practiceId)).find(
    (person) => person.id === found
  )
  return contact
    ? {
        clientId: row.clientId,
        medicalContactId: contact.id,
        name: contact.name,
        isMain: contact.isMain,
        notes: contact.notes ?? null,
      }
    : null
}

export async function loadEmergencyContact(id: string) {
  const { practiceId } = await requirePractitionerContext()
  const found = recordId(id)
  if (!found) return null
  const [row] = await db
    .select({ clientId: clientEmergencyContacts.clientId })
    .from(clientEmergencyContacts)
    .where(and(eq(clientEmergencyContacts.contactId, found), eq(clientEmergencyContacts.practiceId, practiceId)))
    .limit(1)
  return row
    ? ((await loadEmergencyContacts(row.clientId, practiceId)).find((contact) => contact.contactId === found) ?? null)
    : null
}

// --- claims ---

export async function loadClaim(id: string) {
  const claim = recordId(id) ? await getClaimById(id) : null
  return claim && without(claim, "fundingApprovals", "reports", "linkedAppointments")
}

export async function loadClaimForm(id: string | null, start: PanelStart | null) {
  const { practiceId } = await requirePractitionerContext()
  const [types, claim, clientId] = await Promise.all([
    getClaimTypes(practiceId),
    id ? loadClaim(id) : null,
    startClient(start?.client_id, practiceId),
  ])
  if (id && !claim) return null
  return {
    claimTypes: types.map(({ claimTypeId, claimTypeName, code }) => ({ claimTypeId, claimTypeName, code })),
    claim,
    clientId,
  }
}

// --- referrals and funding approvals ---

/** One client's claims, and the people who could have referred them. */
export async function loadFundingClient(clientId: string) {
  const { practiceId } = await requirePractitionerContext()
  if (!recordId(clientId)) return { claims: [], relationships: [] }
  const [claims, people] = await Promise.all([
    getClaimsForClientDropdown(clientId),
    db
      .select({
        relationshipRecordId: clientRelationshipRecords.relationshipRecordId,
        givenName: clientRelationshipRecords.givenName,
        relationshipToClient: clientRelationshipRecords.relationshipToClient,
      })
      .from(clientRelationshipRecords)
      .where(
        and(
          eq(clientRelationshipRecords.clientId, clientId),
          eq(clientRelationshipRecords.practiceId, practiceId)
        )
      )
      .orderBy(asc(clientRelationshipRecords.displayOrder)),
  ])
  return {
    claims: claims.map(({ claimId, claimTypeId, claimTypeName, claimTypeCode, startDate }) => ({
      claimId,
      claimTypeId,
      claimTypeName,
      claimTypeCode,
      startDate,
    })),
    relationships: people.map((person) => ({ ...person, givenName: person.givenName ?? "" })),
  }
}

export async function loadFundingApproval(id: string) {
  const approval = recordId(id) ? await getFundingApprovalById(id) : null
  return approval && without(approval, "typeReports", "reportLinks", "linkedAppointments")
}

export async function loadFundingApprovalForm(id: string | null, start: PanelStart | null) {
  const { practiceId } = await requirePractitionerContext()
  const claimStart = recordId(start?.claim_id)
  const [approvalTypes, [privateType], approval, claim, client] = await Promise.all([
    getFundingApprovalTypesForForm(practiceId),
    db
      .select({ claimTypeId: claimTypes.claimTypeId })
      .from(claimTypes)
      .where(
        and(
          eq(claimTypes.practiceId, practiceId),
          eq(claimTypes.isActive, true),
          eq(claimTypes.claimTypeName, PRIVATE_CLAIM_TYPE_NAME)
        )
      )
      .limit(1),
    id ? loadFundingApproval(id) : null,
    claimStart ? loadClaim(claimStart) : null,
    startClient(start?.client_id, practiceId),
  ])
  if (id && !approval) return null
  const clientId = approval?.clientId ?? claim?.clientId ?? client
  return {
    approvalTypes,
    privateClaimTypeId: privateType?.claimTypeId ?? null,
    approval,
    clientId,
    claimId: claim?.claimId ?? null,
    ...(clientId ? await loadFundingClient(clientId) : { claims: [], relationships: [] }),
  }
}

// --- the practice, the practitioner and memberships ---

export async function loadPracticeForm() {
  const practice = await getPractice()
  if (!practice) return null
  const { practiceName, locationNickname, timezone, address, phone, fax, email, website, abn } = practice
  return { practiceName, locationNickname, timezone, address, phone, fax, email, website, abn }
}

export async function loadPractitionerForm() {
  const profile = await getPractitionerProfile()
  return profile && without(profile, "memberships")
}

export async function loadMembership(id: string) {
  return recordId(id) ? getMembership(id) : null
}

export async function loadMembershipForm(id: string | null) {
  const [practices, profile, membership] = await Promise.all([
    id ? [] : getPracticesForMembershipSelect(),
    getPractitionerProfile(),
    id ? loadMembership(id) : null,
  ])
  if (id && !membership) return null
  return {
    practices,
    timeIntervalMinutes: profile?.calendarIntervalMinutes ?? 30,
    membership: membership && {
      ...membership,
      availabilityBlocks: membership.availabilityBlocks.map(({ dayOfWeek, startTime, endTime, mode }) => ({
        dayOfWeek,
        startTime,
        endTime,
        mode: mode as "face_to_face" | "online" | "both",
      })),
    },
  }
}

// --- settings ---

export async function loadApprovalType(id: string) {
  const { practiceId } = await requirePractitionerContext()
  return recordId(id) ? getFundingApprovalTypeById(practiceId, id) : null
}

export async function loadApprovalTypeForm(id: string | null) {
  const { practiceId } = await requirePractitionerContext()
  const [claimTypeRows, reportTypes, approvalType] = await Promise.all([
    getClaimTypes(practiceId),
    getReportTypes(practiceId),
    id ? loadApprovalType(id) : null,
  ])
  if (id && !approvalType) return null
  return {
    claimTypes: claimTypeRows.map(({ claimTypeId, claimTypeName }) => ({ claimTypeId, claimTypeName })),
    reportTypes: reportTypes.map(({ reportTypeId, name }) => ({ reportTypeId, name })),
    approvalType,
  }
}

export async function loadAppointmentType(id: string) {
  const { practiceId } = await requirePractitionerContext()
  return recordId(id) ? getAppointmentTypeById(practiceId, id) : null
}

export async function loadAppointmentTypeForm(id: string | null) {
  const { practiceId } = await requirePractitionerContext()
  const [claimTypeRows, appointmentType] = await Promise.all([
    getClaimTypesForAppointmentTypes(practiceId),
    id ? loadAppointmentType(id) : null,
  ])
  return id && !appointmentType ? null : { claimTypes: claimTypeRows, appointmentType }
}

export async function loadReportType(id: string) {
  const { practiceId } = await requirePractitionerContext()
  return recordId(id) ? getReportTypeById(practiceId, id) : null
}
