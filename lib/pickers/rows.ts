import "server-only"

import { and, asc, eq } from "drizzle-orm"

import {
  clients,
  professionalOrganisationLinks,
  professionalOrganisations,
  professionals,
  professions,
} from "@/db/schema"
import { professionalName } from "@/lib/client-background/professionals"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatOrganisationAddress } from "@/lib/contacts/format"
import { formatDate } from "@/lib/dates/format"
import { db } from "@/lib/db"
import type { PickerRow, PickerType } from "@/lib/pickers/search"

/**
 * Who can be chosen, for every picker (FD-16). Always this practice's own. A list holds
 * only active records; a record already chosen is named even after it is archived.
 */
type Which = { practiceId: string; id?: string }

async function clientRows({ practiceId, id }: Which): Promise<PickerRow[]> {
  const rows = await db
    .select({
      clientId: clients.clientId,
      firstName: clients.firstName,
      preferredName: clients.preferredName,
      lastName: clients.lastName,
      dateOfBirth: clients.dateOfBirth,
    })
    .from(clients)
    .where(
      and(
        eq(clients.practiceId, practiceId),
        id ? eq(clients.clientId, id) : eq(clients.isActive, true)
      )
    )
    .orderBy(asc(clients.firstName), asc(clients.lastName))
  return rows.map((row) => ({
    id: row.clientId,
    label: clientNameOnScreen({
      firstName: row.firstName,
      preferredName: row.preferredName,
      lastName: row.lastName,
    }),
    detail: row.dateOfBirth ? `Born ${formatDate(row.dateOfBirth)}` : null,
  }))
}

async function professionalRows({ practiceId, id }: Which): Promise<PickerRow[]> {
  const rows = await db
    .select({
      professionalId: professionals.professionalId,
      title: professionals.title,
      firstName: professionals.firstName,
      lastName: professionals.lastName,
      professionName: professions.professionName,
      organisationName: professionalOrganisations.organisationName,
    })
    .from(professionals)
    .leftJoin(professions, eq(professionals.professionId, professions.professionId))
    .leftJoin(
      professionalOrganisationLinks,
      and(
        eq(professionalOrganisationLinks.professionalId, professionals.professionalId),
        eq(professionalOrganisationLinks.isActive, true)
      )
    )
    .leftJoin(
      professionalOrganisations,
      and(
        eq(professionalOrganisationLinks.organisationId, professionalOrganisations.organisationId),
        eq(professionalOrganisations.isActive, true)
      )
    )
    .where(
      and(
        eq(professionals.practiceId, practiceId),
        id ? eq(professionals.professionalId, id) : eq(professionals.isActive, true)
      )
    )
    .orderBy(asc(professionals.lastName), asc(professionals.firstName), asc(professionalOrganisations.organisationName))

  const byId = new Map<string, { label: string; facts: string[] }>()
  for (const row of rows) {
    const held = byId.get(row.professionalId) ?? {
      label: professionalName(row),
      facts: row.professionName ? [row.professionName] : [],
    }
    if (row.organisationName && !held.facts.includes(row.organisationName)) held.facts.push(row.organisationName)
    byId.set(row.professionalId, held)
  }
  return [...byId].map(([rowId, { label, facts }]) => ({
    id: rowId,
    label,
    detail: facts.join(", ") || null,
  }))
}

async function organisationRows({ practiceId, id }: Which): Promise<PickerRow[]> {
  const rows = await db
    .select({
      organisationId: professionalOrganisations.organisationId,
      organisationName: professionalOrganisations.organisationName,
      organisationType: professionalOrganisations.organisationType,
      streetAddress: professionalOrganisations.streetAddress,
      postalAddress: professionalOrganisations.postalAddress,
    })
    .from(professionalOrganisations)
    .where(
      and(
        eq(professionalOrganisations.practiceId, practiceId),
        id ? eq(professionalOrganisations.organisationId, id) : eq(professionalOrganisations.isActive, true)
      )
    )
    .orderBy(asc(professionalOrganisations.organisationName))
  return rows.map((row) => ({
    id: row.organisationId,
    label: row.organisationName,
    detail:
      [
        row.organisationType?.trim(),
        row.streetAddress || row.postalAddress
          ? formatOrganisationAddress(row.streetAddress, row.postalAddress)
          : null,
      ]
        .filter(Boolean)
        .join(", ") || null,
  }))
}

const ROWS: Record<PickerType, (which: Which) => Promise<PickerRow[]>> = {
  client: clientRows,
  professional: professionalRows,
  organisation: organisationRows,
}

export function pickerRows(type: PickerType, practiceId: string): Promise<PickerRow[]> {
  return ROWS[type]({ practiceId })
}

/** The one already chosen, so its field can say who it is. */
export async function pickerRow(
  type: PickerType,
  id: string | null | undefined,
  practiceId: string
): Promise<PickerRow | null> {
  if (!id) return null
  const [row] = await ROWS[type]({ practiceId, id })
  return row ?? null
}
