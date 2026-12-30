import "server-only"

import { and, asc, eq, inArray } from "drizzle-orm"

import {
  clientBackgrounds,
  clientEventRecords,
  clientMedicalContacts,
  professionalOrganisationLinks,
  professionalOrganisations,
  professionals,
  professions,
} from "@/db/schema"
import { toEvent } from "@/lib/client-background/map"
import {
  ongoingMedicationEvents,
  sanitizeMedicationSupervision,
} from "@/lib/client-background/medication"
import {
  sortProfessionals,
  type ProfessionalOption,
} from "@/lib/client-background/professionals"
import type { MedicationSupervisionRecord } from "@/lib/client-background/types"
import { db } from "@/lib/db"
import {
  formatSupervisesLine,
  resolveMainMedicalContact,
  type MedicalContactWithProfessional,
} from "@/lib/medical-contacts/rules"

export async function loadMedicalContactsForClient(
  clientId: string,
  practiceId: string
): Promise<MedicalContactWithProfessional[]> {
  const rows = await db
    .select({
      medicalContactId: clientMedicalContacts.medicalContactId,
      clientId: clientMedicalContacts.clientId,
      practiceId: clientMedicalContacts.practiceId,
      professionalId: clientMedicalContacts.professionalId,
      isMain: clientMedicalContacts.isMain,
      notes: clientMedicalContacts.notes,
      title: professionals.title,
      firstName: professionals.firstName,
      lastName: professionals.lastName,
      professionName: professions.professionName,
    })
    .from(clientMedicalContacts)
    .innerJoin(
      professionals,
      eq(professionals.professionalId, clientMedicalContacts.professionalId)
    )
    .leftJoin(professions, eq(professionals.professionId, professions.professionId))
    .where(
      and(
        eq(clientMedicalContacts.clientId, clientId),
        eq(clientMedicalContacts.practiceId, practiceId)
      )
    )
    .orderBy(asc(professionals.lastName), asc(professionals.firstName))

  const professionalIds = [...new Set(rows.map((row) => row.professionalId))]
  const orgLinks =
    professionalIds.length === 0
      ? []
      : await db
          .select({
            professionalId: professionalOrganisationLinks.professionalId,
            organisationName: professionalOrganisations.organisationName,
            organisationPhone: professionalOrganisations.phone,
            directPhone: professionalOrganisationLinks.directPhone,
          })
          .from(professionalOrganisationLinks)
          .innerJoin(
            professionalOrganisations,
            eq(
              professionalOrganisations.organisationId,
              professionalOrganisationLinks.organisationId
            )
          )
          .where(
            and(
              inArray(professionalOrganisationLinks.professionalId, professionalIds),
              eq(professionalOrganisationLinks.isActive, true),
              eq(professionalOrganisations.isActive, true)
            )
          )

  const orgByProfessional = new Map<
    string,
    { organisationName: string | null; phone: string | null }
  >()
  for (const link of orgLinks) {
    if (orgByProfessional.has(link.professionalId)) continue
    orgByProfessional.set(link.professionalId, {
      organisationName: link.organisationName,
      phone: link.directPhone?.trim() || link.organisationPhone || null,
    })
  }

  const contacts: MedicalContactWithProfessional[] = rows.map((row) => {
    const org = orgByProfessional.get(row.professionalId)
    return {
      medicalContactId: row.medicalContactId,
      clientId: row.clientId,
      practiceId: row.practiceId,
      professionalId: row.professionalId,
      isMain: row.isMain,
      notes: row.notes,
      organisationName: org?.organisationName ?? null,
      phone: org?.phone ?? null,
      professional: {
        professionalId: row.professionalId,
        title: row.title,
        firstName: row.firstName,
        lastName: row.lastName,
        professionName: row.professionName,
      },
    }
  })

  const sortedPros = sortProfessionals(contacts.map((c) => c.professional))
  const order = new Map(sortedPros.map((p, i) => [p.professionalId, i]))
  return [...contacts].sort(
    (a, b) =>
      (order.get(a.professionalId) ?? 0) - (order.get(b.professionalId) ?? 0)
  )
}

export async function loadMedicationEventsForClient(
  clientId: string,
  practiceId: string
) {
  const rows = await db
    .select()
    .from(clientEventRecords)
    .where(
      and(
        eq(clientEventRecords.clientId, clientId),
        eq(clientEventRecords.practiceId, practiceId),
        eq(clientEventRecords.eventType, "medication")
      )
    )
  return rows.map((row) => toEvent(row))
}

export async function loadMedicationSupervisionForClient(
  clientId: string,
  practiceId: string
): Promise<MedicationSupervisionRecord> {
  const [row] = await db
    .select({ medicationJson: clientBackgrounds.medicationJson })
    .from(clientBackgrounds)
    .where(
      and(
        eq(clientBackgrounds.clientId, clientId),
        eq(clientBackgrounds.practiceId, practiceId)
      )
    )
    .limit(1)
  const contacts = await db
    .select({ professionalId: clientMedicalContacts.professionalId })
    .from(clientMedicalContacts)
    .where(
      and(
        eq(clientMedicalContacts.clientId, clientId),
        eq(clientMedicalContacts.practiceId, practiceId)
      )
    )
  return sanitizeMedicationSupervision(
    row?.medicationJson,
    contacts.map((contact) => contact.professionalId)
  )
}

export async function loadProfessionalsByIds(
  practiceId: string,
  ids: readonly string[]
): Promise<ProfessionalOption[]> {
  const uniqueIds = [...new Set(ids.filter(Boolean))]
  if (uniqueIds.length === 0) return []
  const rows = await db
    .select({
      professionalId: professionals.professionalId,
      title: professionals.title,
      firstName: professionals.firstName,
      lastName: professionals.lastName,
      professionName: professions.professionName,
    })
    .from(professionals)
    .leftJoin(professions, eq(professionals.professionId, professions.professionId))
    .where(
      and(
        eq(professionals.practiceId, practiceId),
        inArray(professionals.professionalId, uniqueIds)
      )
    )
  return sortProfessionals(rows)
}

/** The professionals this client's record names, and nobody else (PV-1): contacts, prescribers, the supervising doctor. */
export async function loadClientProfessionals(
  clientId: string,
  practiceId: string
): Promise<ProfessionalOption[]> {
  const [contacts, prescribers, medication] = await Promise.all([
    db
      .select({ id: clientMedicalContacts.professionalId })
      .from(clientMedicalContacts)
      .where(
        and(
          eq(clientMedicalContacts.clientId, clientId),
          eq(clientMedicalContacts.practiceId, practiceId)
        )
      ),
    db
      .select({ id: clientEventRecords.prescriberProfessionalId })
      .from(clientEventRecords)
      .where(
        and(
          eq(clientEventRecords.clientId, clientId),
          eq(clientEventRecords.practiceId, practiceId)
        )
      ),
    loadMedicationSupervisionForClient(clientId, practiceId),
  ])
  return loadProfessionalsByIds(
    practiceId,
    [...contacts, ...prescribers, { id: medication?.supervisingProfessionalId ?? null }].flatMap(
      ({ id }) => id ?? []
    )
  )
}

export async function loadMedicalContactsWithSupervises(
  clientId: string,
  practiceId: string
) {
  const [contacts, medication, events] = await Promise.all([
    loadMedicalContactsForClient(clientId, practiceId),
    loadMedicationSupervisionForClient(clientId, practiceId),
    loadMedicationEventsForClient(clientId, practiceId),
  ])
  const main = resolveMainMedicalContact(contacts)
  return {
    contacts: contacts.map((contact) => ({
      ...contact,
      supervisesLine: formatSupervisesLine(medication, contact.professionalId),
      isResolvedMain: main?.medicalContactId === contact.medicalContactId,
    })),
    medication,
    events,
    main,
  }
}

/** Professionals who prescribe any ongoing medication for this client. */
export async function loadProfessionalsForOngoingMedicationPrescribers(
  clientId: string,
  practiceId: string
): Promise<ProfessionalOption[]> {
  const events = await loadMedicationEventsForClient(clientId, practiceId)
  const ids = [
    ...new Set(
      ongoingMedicationEvents(events)
        .map((event) => event.prescriberProfessionalId)
        .filter((id): id is string => Boolean(id))
    ),
  ]
  if (ids.length === 0) return []

  const rows = await db
    .select({
      professionalId: professionals.professionalId,
      title: professionals.title,
      firstName: professionals.firstName,
      lastName: professionals.lastName,
      professionName: professions.professionName,
    })
    .from(professionals)
    .leftJoin(professions, eq(professionals.professionId, professions.professionId))
    .where(
      and(
        eq(professionals.practiceId, practiceId),
        inArray(professionals.professionalId, ids)
      )
    )

  return sortProfessionals(rows)
}
