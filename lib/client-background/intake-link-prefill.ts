/**
 * Prefill helpers for Link panel "+ Add new" (Round IN.2b.10–12, PN-6, FM-10).
 * Pure. Test data only — no client identifiers.
 */

import type { OrganisationLinkInput } from "@/lib/actions/contacts"
import { normaliseHeldName } from "@/lib/client-background/intake-link-items"

export type IntakeLinkProfessionOption = {
  professionId: string
  professionName: string
}

export type IntakeLinkOrganisationOption = {
  organisationId: string
  organisationName: string
}

export type ProfessionalIntakePrefill = {
  title: string | null
  firstName: string
  lastName: string
  professionId: string | null
  organisationLinks: OrganisationLinkInput[]
  /** Shown under the organisation field when the client's clinic was not matched. */
  organisationHelpText: string | null
}

function emptyOrganisationLink(organisationId = ""): OrganisationLinkInput {
  return {
    organisationId,
    medicareProviderNumber: "",
    directSecureMessaging: "",
    directPhone: "",
    directEmail: "",
  }
}

/** Match a profession by name (case-insensitive, trimmed). Does not create professions. */
export function matchProfessionId(
  role: string,
  professions: readonly IntakeLinkProfessionOption[]
): string | null {
  const wanted = role.trim().toLowerCase()
  if (!wanted) return null
  const match = professions.find(
    (row) => row.professionName.trim().toLowerCase() === wanted
  )
  return match?.professionId ?? null
}

/** Match an organisation by normaliseHeldName. Does not create organisations. */
export function matchOrganisationId(
  clinic: string,
  organisations: readonly IntakeLinkOrganisationOption[]
): string | null {
  const wanted = normaliseHeldName(clinic)
  if (!wanted) return null
  const match = organisations.find(
    (row) => normaliseHeldName(row.organisationName) === wanted
  )
  return match?.organisationId ?? null
}

/**
 * Prefill ProfessionalForm from an intake link line.
 * First and last names copy straight across (no splitting).
 */
export function buildProfessionalIntakePrefill(input: {
  firstName: string
  lastName: string
  title?: string | null
  role: string
  clinic: string
  professions: readonly IntakeLinkProfessionOption[]
  organisations: readonly IntakeLinkOrganisationOption[]
}): ProfessionalIntakePrefill {
  const professionId = matchProfessionId(input.role, input.professions)
  const clinic = input.clinic.trim()
  const organisationId = clinic
    ? matchOrganisationId(clinic, input.organisations)
    : null

  const base = {
    title: input.title?.trim() || null,
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    professionId,
  }

  if (organisationId) {
    return {
      ...base,
      organisationLinks: [emptyOrganisationLink(organisationId)],
      organisationHelpText: null,
    }
  }

  return {
    ...base,
    organisationLinks: [emptyOrganisationLink()],
    organisationHelpText: clinic ? `The client wrote: ${clinic}` : null,
  }
}

/** Prefill OrganisationForm from a typed intake organisation name (plan manager, insurer, fund). */
export function buildOrganisationIntakePrefill(name: string): {
  organisationName: string
} {
  return { organisationName: name.trim() }
}

/** @deprecated Use intakeProfessionalName / namePartsFromTypedName. */
export { namePartsFromTypedName as namePartsForIntakePrefill } from "@/lib/client-background/intake-professional-name"
