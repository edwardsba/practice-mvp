import "server-only"

import { and, eq, sql, type AnyColumn, type SQL } from "drizzle-orm"
import type { PgTable } from "drizzle-orm/pg-core"

import {
  appointments,
  appointmentTypes,
  claims,
  claimTypes,
  clientEventRecords,
  clientRelationshipRecords,
  clients,
  fundingApprovals,
  fundingApprovalTypeReports,
  fundingApprovalTypes,
  practitionerPracticeMemberships,
  professionalOrganisations,
  professionals,
  professions,
  reportTypes,
} from "@/db/schema"
import { db } from "@/lib/db"
import type { SaveTx } from "@/lib/save-together"
import { isUuid } from "@/lib/is-uuid"

/**
 * PV-13: a record id that comes from a form, checked before anything is saved with it. The
 * record must be the signed-in practice's, and when it is one client's, that client's.
 */
const RECORDS = {
  client: { table: clients, id: clients.clientId, practice: clients.practiceId, client: clients.clientId, called: "Client" },
  appointment: { table: appointments, id: appointments.appointmentId, practice: appointments.practiceId, client: appointments.clientId, called: "Appointment" },
  claim: { table: claims, id: claims.claimId, practice: claims.practiceId, client: claims.clientId, called: "Claim" },
  fundingApproval: { table: fundingApprovals, id: fundingApprovals.fundingApprovalId, practice: fundingApprovals.practiceId, client: fundingApprovals.clientId, called: "Funding approval" },
  person: { table: clientRelationshipRecords, id: clientRelationshipRecords.relationshipRecordId, practice: clientRelationshipRecords.practiceId, client: clientRelationshipRecords.clientId, called: "Family member" },
  historyEntry: { table: clientEventRecords, id: clientEventRecords.eventRecordId, practice: clientEventRecords.practiceId, client: clientEventRecords.clientId, called: "History entry" },
  claimType: { table: claimTypes, id: claimTypes.claimTypeId, practice: claimTypes.practiceId, called: "Claim type" },
  fundingApprovalType: { table: fundingApprovalTypes, id: fundingApprovalTypes.fundingApprovalTypeId, practice: fundingApprovalTypes.practiceId, called: "Funding approval type" },
  // A line of a funding approval type, so the practice is the type's.
  reportRequirement: {
    table: fundingApprovalTypeReports,
    id: fundingApprovalTypeReports.reportRequirementId,
    practice: sql`(select t.practice_id from ${fundingApprovalTypes} t where t.funding_approval_type_id = ${fundingApprovalTypeReports.fundingApprovalTypeId})`,
    called: "Reporting requirement",
  },
  reportType: { table: reportTypes, id: reportTypes.reportTypeId, practice: reportTypes.practiceId, called: "Report type" },
  appointmentType: { table: appointmentTypes, id: appointmentTypes.appointmentTypeId, practice: appointmentTypes.practiceId, called: "Appointment type" },
  membership: { table: practitionerPracticeMemberships, id: practitionerPracticeMemberships.membershipId, practice: practitionerPracticeMemberships.practiceId, called: "Practice" },
  professional: { table: professionals, id: professionals.professionalId, practice: professionals.practiceId, called: "Professional" },
  organisation: { table: professionalOrganisations, id: professionalOrganisations.organisationId, practice: professionalOrganisations.practiceId, called: "Organisation" },
  profession: { table: professions, id: professions.professionId, practice: professions.practiceId, called: "Profession" },
} satisfies Record<
  string,
  { table: PgTable; id: AnyColumn; practice: AnyColumn | SQL; client?: AnyColumn; called: string }
>

type RecordKind = keyof typeof RECORDS
type Ids = string | null | undefined | readonly (string | null | undefined)[]

/** What to say about the first id that isn't there, or null when they all are. An empty id is fine. */
export async function missingFromPractice(
  practiceId: string,
  wanted: Partial<Record<RecordKind, Ids>>,
  from: typeof db | SaveTx = db
): Promise<string | null> {
  const clientId = typeof wanted.client === "string" ? wanted.client : null
  for (const [kind, ids] of Object.entries(wanted) as [RecordKind, Ids][]) {
    const record: { table: PgTable; id: AnyColumn; practice: AnyColumn | SQL; client?: AnyColumn; called: string } =
      RECORDS[kind]
    for (const id of new Set([ids].flat())) {
      if (!id) continue
      const [found] = isUuid(id)
        ? await from
            .select({ found: sql`1` })
            .from(record.table)
            .where(
              and(
                eq(record.id, id),
                sql`${record.practice} = ${practiceId}`,
                record.client && clientId ? eq(record.client, clientId) : undefined,
                kind === "client" ? eq(clients.isActive, true) : undefined
              )
            )
            .limit(1)
        : []
      if (!found) return `${record.called} not found.`
    }
  }
  return null
}

export async function clientInPractice(clientId: string, practiceId: string): Promise<boolean> {
  return Boolean(clientId) && (await missingFromPractice(practiceId, { client: clientId })) === null
}
