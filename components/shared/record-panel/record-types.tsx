"use client"

/**
 * One registry entry per record type (PN-2).
 * Adding a type later means adding one entry here and nothing else.
 */

import { useMemo, type ReactNode } from "react"

import { useSidePanelDismiss } from "@/components/shared/side-panel-dismiss"

import {
  createAppointment,
  updateAppointment,
} from "@/app/appointments/actions"
import { AppointmentDetails } from "@/components/appointments/appointment-details"
import { AppointmentForm } from "@/components/appointments/appointment-form"
import { ClientRecordDetails } from "@/components/clients/client-record-details"
import { ClientRecordForm } from "@/components/clients/client-record-form"
import { OrganisationDetails } from "@/components/contacts/organisation-details"
import { OrganisationForm } from "@/components/contacts/organisation-form"
import { ProfessionalDetails } from "@/components/contacts/professional-details"
import { ProfessionalForm } from "@/components/contacts/professional-form"
import {
  RECORD_TYPE_META,
  discardCopyForRecordType,
  type RecordTypeId,
} from "@/components/shared/record-panel/record-type-meta"
import type { RecordDetailsFlags } from "@/components/shared/record-panel/record-panel-state"
import { getClientRecordDetails } from "@/app/clients/actions"
import {
  getAppointmentDetails,
  getAppointmentFormContext,
  type AppointmentFormContext,
} from "@/lib/actions/appointments"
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
import { clientNameOnScreen } from "@/lib/clients/client-name"

export type { RecordTypeId }

export type RelatedRecordChoice = {
  id: string
  label: string
  firstName?: string
  preferredName?: string | null
  lastName?: string
}

export type RecordFormRenderProps = {
  practiceId: string
  prefill: unknown
  formContext: unknown
  recordId?: string | null
  onSaved: (saved: {
    id: string
    title: string
    details?: RecordDetailsFlags
    firstName?: string
    preferredName?: string | null
    lastName?: string
  }) => void
  onCancel: () => void
  onDirtyChange: (dirty: boolean) => void
  onCreateRelated?: () => void
  relatedChoice?: RelatedRecordChoice | null
  onDeleted?: () => void
}

export type RecordDetailsRenderProps = {
  onEdit?: () => void
  detailsFlags?: RecordDetailsFlags | null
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
  renderDetails: (
    loaded: unknown,
    options?: RecordDetailsRenderProps
  ) => ReactNode
  /** Build the related-record prefill from the parent form's prefill. */
  relatedPrefillFrom?: (parentPrefill: unknown) => unknown
}

type ProfessionalLoaded = NonNullable<
  Awaited<ReturnType<typeof getProfessionalById>>
>

type OrganisationLoaded = NonNullable<
  Awaited<ReturnType<typeof getProfessionalOrganisationById>>
>

type AppointmentLoaded = NonNullable<
  Awaited<ReturnType<typeof getAppointmentDetails>>
>

type ClientLoaded = NonNullable<
  Awaited<ReturnType<typeof getClientRecordDetails>>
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

type AppointmentPrefill = {
  clientId?: string
  appointmentDate?: string
  appointmentTime?: string
  date?: string
  time?: string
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
  const dismiss = useSidePanelDismiss()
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
      onCancel={() => (dismiss ?? onCancel)()}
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
  const dismiss = useSidePanelDismiss()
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
      onDirtyChange={onDirtyChange}
      onCancel={() => (dismiss ?? onCancel)()}
      onSaved={(organisation: SavedOrganisationSummary) => {
        onSaved({
          id: organisation.organisationId,
          title: organisation.organisationName,
        })
      }}
    />
  )
}

function AppointmentRecordForm({
  practiceId,
  prefill,
  formContext,
  recordId,
  onSaved,
  onCancel,
  onDirtyChange,
  onCreateRelated,
  relatedChoice,
  onDeleted,
}: RecordFormRenderProps) {
  const dismiss = useSidePanelDismiss()
  const context = formContext as AppointmentFormContext & {
    appointment?: AppointmentLoaded["appointment"] | null
  }
  const action = useMemo(
    () =>
      recordId
        ? updateAppointment.bind(null, recordId)
        : createAppointment,
    [recordId]
  )
  const values = useMemo(
    () => (prefill ?? {}) as AppointmentPrefill,
    [prefill]
  )
  const appointment = context.appointment ?? null
  const initialValues = useMemo(() => {
    if (appointment) {
      return {
        clientId: appointment.clientId,
        appointmentDate: appointment.appointmentDate,
        appointmentTime: appointment.appointmentTime,
        durationMinutes: appointment.durationMinutes,
        mode: appointment.mode,
        fundingApprovalId: appointment.fundingApprovalId,
        appointmentTypeId: appointment.appointmentTypeId,
        membershipId: appointment.membershipId ?? "",
        notes: appointment.notes,
      }
    }
    const date = values.appointmentDate ?? values.date ?? ""
    const time = values.appointmentTime ?? values.time ?? ""
    const prefilledTime =
      time && /^\d{2}:\d{2}$/.test(time) ? `${time}:00` : time
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return {
        clientId: values.clientId ?? "",
        appointmentDate: date,
        appointmentTime: prefilledTime,
        durationMinutes: 50,
        notes: null,
      }
    }
    if (values.clientId) {
      return {
        clientId: values.clientId,
        appointmentDate: "",
        appointmentTime: "",
        durationMinutes: 50,
        notes: null,
      }
    }
    return undefined
  }, [appointment, values])

  return (
    <AppointmentForm
      action={action}
      clients={context.clients}
      practiceId={practiceId}
      availabilityBlocks={context.availabilityBlocks}
      practiceMemberships={context.practiceMemberships}
      timeIntervalMinutes={context.timeIntervalMinutes}
      initialValues={initialValues}
      appointmentId={recordId ?? undefined}
      onCreateRelated={onCreateRelated}
      relatedChoice={relatedChoice}
      onDirtyChange={onDirtyChange}
      onCancel={() => (dismiss ?? onCancel)()}
      onDeleted={onDeleted}
      onSaved={(saved) => {
        const details =
          saved.promptPreSession || saved.offerWelcome
            ? {
                promptPreSession: saved.promptPreSession,
                offerWelcome: saved.offerWelcome,
              }
            : undefined
        onSaved({
          id: saved.appointmentId,
          title: "Appointment",
          details,
        })
      }}
    />
  )
}

function ClientRecordFormEntry({
  onSaved,
  onCancel,
  onDirtyChange,
}: RecordFormRenderProps) {
  const dismiss = useSidePanelDismiss()
  return (
    <ClientRecordForm
      onSaved={(saved) => {
        onSaved({
          id: saved.clientId,
          title: saved.title,
          firstName: saved.firstName,
          preferredName: saved.preferredName,
          lastName: saved.lastName,
        })
      }}
      onCancel={() => (dismiss ?? onCancel)()}
      onDirtyChange={onDirtyChange}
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
        page="/contacts/professionals/[professional_id]"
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
        page="/contacts/organisations/[organisation_id]"
        showLinkedProfessionals={false}
      />
    ),
  },
  appointment: {
    id: "appointment",
    addTitle: RECORD_TYPE_META.appointment.addTitle,
    addNewLabel: RECORD_TYPE_META.appointment.addNewLabel,
    relatedType: RECORD_TYPE_META.appointment.relatedType,
    discardCopy: () => discardCopyForRecordType("appointment"),
    load: (id) => getAppointmentDetails(id),
    titleOf: (loaded) => {
      const data = loaded as AppointmentLoaded
      return clientNameOnScreen({ firstName: data.appointment.clientFirstName, preferredName: data.appointment.clientPreferredName, lastName: data.appointment.clientLastName })
    },
    loadFormContext: async () => getAppointmentFormContext(),
    renderForm: (props) => <AppointmentRecordForm {...props} />,
    renderDetails: (loaded, options) => {
      const data = loaded as AppointmentLoaded
      return (
        <AppointmentDetails
          key={data.appointment.appointmentId}
          details={data}
          page="/appointments/[appointment_id]"
          autoOpenPreSession={Boolean(options?.detailsFlags?.promptPreSession)}
          offerWelcome={Boolean(options?.detailsFlags?.offerWelcome)}
          onEdit={() => options?.onEdit?.()}
        />
      )
    },
  },
  client: {
    id: "client",
    addTitle: RECORD_TYPE_META.client.addTitle,
    addNewLabel: RECORD_TYPE_META.client.addNewLabel,
    relatedType: RECORD_TYPE_META.client.relatedType,
    discardCopy: () => discardCopyForRecordType("client"),
    load: (id) => getClientRecordDetails(id),
    titleOf: (loaded) => {
      const data = loaded as ClientLoaded
      return clientNameOnScreen({ firstName: data.firstName, preferredName: data.preferredName, lastName: data.lastName })
    },
    loadFormContext: async () => null,
    renderForm: (props) => <ClientRecordFormEntry {...props} />,
    renderDetails: (loaded) => {
      const data = loaded as ClientLoaded
      return (
        <ClientRecordDetails
          clientId={data.clientId}
          contact={data.contact}
          identity={data.identity}
        />
      )
    },
  },
}

export function recordTypeEntry(id: RecordTypeId): RecordTypeEntry {
  return RECORD_TYPES[id]
}
