"use client"

/**
 * One registry entry per record type (PN-2).
 * Adding a type later means adding one entry here and nothing else.
 */

import { useMemo, type ReactNode } from "react"

import { OrganisationDetails } from "@/components/contacts/organisation-details"
import { OrganisationForm } from "@/components/contacts/organisation-form"
import { ProfessionalDetails } from "@/components/contacts/professional-details"
import { ProfessionalForm } from "@/components/contacts/professional-form"
import {
  RECORD_TYPE_META,
  discardCopyForRecordType,
  type RecordTypeId,
} from "@/components/shared/record-panel/record-type-meta"
import {
  getProfessionalById,
  getProfessionalOrganisationById,
  getProfessionalOrganisations,
  getProfessions,
  saveProfessionalAction,
  saveProfessionalOrganisationAction,
  type SavedOrganisationSummary,
} from "@/lib/actions/contacts"
import { formatProfessionalName } from "@/lib/contacts/format"

export type { RecordTypeId }

export type RelatedRecordChoice = {
  id: string
  label: string
}

export type RecordFormRenderProps = {
  practiceId: string
  prefill: unknown
  formContext: unknown
  onSaved: (saved: { id: string; title: string }) => void
  onCancel: () => void
  onDirtyChange: (dirty: boolean) => void
  onCreateRelated?: () => void
  relatedChoice?: RelatedRecordChoice | null
}

export type RecordTypeEntry = {
  id: RecordTypeId
  addTitle: string
  addNewLabel: string
  relatedType: RecordTypeId | null
  discardCopy: () => ReturnType<typeof discardCopyForRecordType>
  load: (id: string) => Promise<unknown>
  titleOf: (loaded: unknown) => string
  loadFormContext: (practiceId: string) => Promise<unknown>
  renderForm: (props: RecordFormRenderProps) => ReactNode
  renderDetails: (loaded: unknown) => ReactNode
  /** Build the related-record prefill from the parent form's prefill. */
  relatedPrefillFrom?: (parentPrefill: unknown) => unknown
}

type ProfessionalLoaded = NonNullable<
  Awaited<ReturnType<typeof getProfessionalById>>
>

type OrganisationLoaded = NonNullable<
  Awaited<ReturnType<typeof getProfessionalOrganisationById>>
>

type ProfessionalFormContext = {
  professions: Array<{ professionId: string; professionName: string }>
  organisations: Array<{ organisationId: string; organisationName: string }>
}

type ProfessionalPrefill = {
  title?: string | null
  firstName?: string
  lastName?: string
  professionId?: string | null
  organisationLinks?: Array<{
    organisationId: string
    medicareProviderNumber?: string | null
    directSecureMessaging?: string | null
    directPhone?: string | null
    directEmail?: string | null
  }>
  organisationHelpText?: string | null
}

type OrganisationPrefill = {
  organisationName?: string
  organisationType?: string | null
  streetAddress?: string | null
  postalAddress?: string | null
  phone?: string | null
  fax?: string | null
  faxEmail?: string | null
  email?: string | null
  claimsEmail?: string | null
  secureMessaging?: string | null
  website?: string | null
}

const emptyOrganisationPrefill: Required<OrganisationPrefill> = {
  organisationName: "",
  organisationType: null,
  streetAddress: null,
  postalAddress: null,
  phone: null,
  fax: null,
  faxEmail: null,
  email: null,
  claimsEmail: null,
  secureMessaging: null,
  website: null,
}

function ProfessionalRecordForm({
  practiceId,
  prefill,
  formContext,
  onSaved,
  onCancel,
  onDirtyChange,
  onCreateRelated,
  relatedChoice,
}: RecordFormRenderProps) {
  const action = useMemo(
    () => saveProfessionalAction.bind(null, practiceId, undefined, null),
    [practiceId]
  )
  const context = formContext as ProfessionalFormContext
  const values = useMemo(
    () => (prefill ?? {}) as ProfessionalPrefill,
    [prefill]
  )
  const initialValues = useMemo(
    () => ({
      title: values.title ?? null,
      firstName: values.firstName ?? "",
      lastName: values.lastName ?? "",
      professionId: values.professionId ?? null,
      organisationLinks: values.organisationLinks?.length
        ? values.organisationLinks
        : [
            {
              organisationId: "",
              medicareProviderNumber: "",
              directSecureMessaging: "",
              directPhone: "",
              directEmail: "",
            },
          ],
    }),
    [values]
  )

  return (
    <ProfessionalForm
      action={action}
      professions={context.professions}
      organisations={context.organisations}
      initialValues={initialValues}
      submitLabel="Save professional"
      organisationHelpText={values.organisationHelpText}
      onCreateRelated={onCreateRelated}
      onCreateOrganisation={onCreateRelated}
      externalOrganisation={
        relatedChoice
          ? {
              organisationId: relatedChoice.id,
              organisationName: relatedChoice.label,
            }
          : null
      }
      onDirtyChange={onDirtyChange}
      onCancel={onCancel}
      onSaved={(professional) => {
        onSaved({
          id: professional.professionalId,
          title: formatProfessionalName(
            professional.title,
            professional.firstName,
            professional.lastName
          ),
        })
      }}
    />
  )
}

function OrganisationRecordForm({
  practiceId,
  prefill,
  onSaved,
  onCancel,
  onDirtyChange,
}: RecordFormRenderProps) {
  const action = useMemo(
    () =>
      saveProfessionalOrganisationAction.bind(
        null,
        practiceId,
        undefined,
        null
      ),
    [practiceId]
  )
  const initialValues = useMemo(
    () => ({
      ...emptyOrganisationPrefill,
      ...((prefill ?? {}) as OrganisationPrefill),
    }),
    [prefill]
  )

  return (
    <OrganisationForm
      action={action}
      initialValues={initialValues}
      submitLabel="Save organisation"
      onDirtyChange={onDirtyChange}
      onCancel={onCancel}
      onSaved={(organisation: SavedOrganisationSummary) => {
        onSaved({
          id: organisation.organisationId,
          title: organisation.organisationName,
        })
      }}
    />
  )
}

export const RECORD_TYPES: Record<RecordTypeId, RecordTypeEntry> = {
  professional: {
    id: "professional",
    addTitle: RECORD_TYPE_META.professional.addTitle,
    addNewLabel: RECORD_TYPE_META.professional.addNewLabel,
    relatedType: RECORD_TYPE_META.professional.relatedType,
    discardCopy: () => discardCopyForRecordType("professional"),
    load: (id) => getProfessionalById(id),
    titleOf: (loaded) => {
      const data = loaded as ProfessionalLoaded
      return formatProfessionalName(
        data.professional.title,
        data.professional.firstName,
        data.professional.lastName
      )
    },
    loadFormContext: async (practiceId) => {
      const [professions, organisations] = await Promise.all([
        getProfessions(practiceId),
        getProfessionalOrganisations(practiceId),
      ])
      return {
        professions,
        organisations: organisations.map((row) => ({
          organisationId: row.organisationId,
          organisationName: row.organisationName,
        })),
      } satisfies ProfessionalFormContext
    },
    renderForm: (props) => <ProfessionalRecordForm {...props} />,
    renderDetails: (loaded) => (
      <ProfessionalDetails
        data={loaded as ProfessionalLoaded}
        showReferrals={false}
      />
    ),
  },
  organisation: {
    id: "organisation",
    addTitle: RECORD_TYPE_META.organisation.addTitle,
    addNewLabel: RECORD_TYPE_META.organisation.addNewLabel,
    relatedType: RECORD_TYPE_META.organisation.relatedType,
    discardCopy: () => discardCopyForRecordType("organisation"),
    load: (id) => getProfessionalOrganisationById(id),
    titleOf: (loaded) => {
      const data = loaded as OrganisationLoaded
      return data.organisation.organisationName
    },
    loadFormContext: async () => null,
    renderForm: (props) => <OrganisationRecordForm {...props} />,
    renderDetails: (loaded) => (
      <OrganisationDetails
        data={loaded as OrganisationLoaded}
        showLinkedProfessionals={false}
      />
    ),
  },
}

export function recordTypeEntry(id: RecordTypeId): RecordTypeEntry {
  return RECORD_TYPES[id]
}
