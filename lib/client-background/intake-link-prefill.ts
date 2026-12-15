/**
 * Prefill helpers for Link panel "+ Add new" (Round IN.2b.10, PN-6, FM-10).
 * Pure. Test data only — no client identifiers.
 */

import type { OrganisationLinkInput } from "@/lib/actions/contacts"
import { normaliseHeldName } from "@/lib/client-background/intake-link-items"
import { splitTypedPersonName } from "@/lib/client-background/intake-link-match"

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
 * Prefill ProfessionalForm from a typed intake professional line.
 * Unmatched clinic → empty organisation link + help text "The client wrote: …".
 */
export function buildProfessionalIntakePrefill(input: {
  name: string
  role: string
  clinic: string
  professions: readonly IntakeLinkProfessionOption[]
  organisations: readonly IntakeLinkOrganisationOption[]
}): ProfessionalIntakePrefill {
  const split = splitTypedPersonName(input.name)
  const professionId = matchProfessionId(input.role, input.professions)
  const clinic = input.clinic.trim()
  const organisationId = clinic
    ? matchOrganisationId(clinic, input.organisations)
    : null

  if (organisationId) {
    return {
      title: split.title,
      firstName: split.firstName,
      lastName: split.lastName,
      professionId,
      organisationLinks: [emptyOrganisationLink(organisationId)],
      organisationHelpText: null,
    }
  }

  return {
    title: split.title,
    firstName: split.firstName,
    lastName: split.lastName,
    professionId,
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
