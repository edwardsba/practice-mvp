"use client"

/**
 * One registry entry per record type (PN-2): its form, its details, and what each loads.
 * Every New and Edit form that isn't longer writing (PN-1) is here and nowhere else.
 * Adding a type later means adding one entry here and nothing else.
 */

import { useMemo, type ReactNode } from "react"

import {
  createAppointment,
  deleteAppointment,
  updateAppointment,
} from "@/app/appointments/actions"
import { getClientRecordDetails } from "@/app/clients/actions"
import { AppointmentTypeDetails } from "@/components/appointment-types/appointment-type-details"
import { AppointmentTypeForm } from "@/components/appointment-types/appointment-type-form"
import { deleteEmergencyContact } from "@/app/clients/[client_id]/emergency-contacts/actions"
import { deleteMedicalContactAction } from "@/app/clients/[client_id]/medical-contacts/actions"
import { EmergencyContactForm } from "@/components/emergency-contacts/emergency-contact-form"
import {
  TreatingProfessionalForm,
  type TreatingProfessionalStart,
} from "@/components/medical-contacts/treating-professional-form"
import { AppointmentDetails } from "@/components/appointments/appointment-details"
import { AppointmentForm } from "@/components/appointments/appointment-form"
import { ClientRecordDetails } from "@/components/clients/client-record-details"
import { ClientRecordForm } from "@/components/clients/client-record-form"
import { OrganisationDetails } from "@/components/contacts/organisation-details"
import { OrganisationForm } from "@/components/contacts/organisation-form"
import { ProfessionalDetails } from "@/components/contacts/professional-details"
import { ProfessionalForm } from "@/components/contacts/professional-form"
import { ApprovalTypeDetails } from "@/components/funding/approval-type-details"
import { ApprovalTypeForm } from "@/components/funding/approval-type-form"
import { ClaimDetails } from "@/components/funding/claim-details"
import { ClaimForm } from "@/components/funding/claim-form"
import { FundingApprovalDetails } from "@/components/funding/funding-approval-details"
import { FundingApprovalForm } from "@/components/funding/funding-approval-form"
import { MembershipDetails } from "@/components/practitioner/membership-details"
import { MembershipForm } from "@/components/practitioner/membership-form"
import { PracticeForm } from "@/components/practitioner/practice-form"
import { PractitionerForm } from "@/components/practitioner/practitioner-form"
import { ReportTypeDetails } from "@/components/settings/report-type-details"
import { ReportTypeForm } from "@/components/settings/report-type-form"
import type { RecordDetailsFlags } from "@/components/shared/record-panel/record-panel-state"
import type { RecordTypeId } from "@/components/shared/record-panel/record-type-meta"
import { deleteAppointmentType } from "@/lib/actions/appointment-types"
import { getAppointmentDetails, getAppointmentFormContext } from "@/lib/actions/appointments"
import {
  deleteOrganisation,
  deleteProfessional,
  saveProfessionalAction,
  saveProfessionalOrganisationAction,
} from "@/lib/actions/contacts"
import { deleteClaim, deleteFundingApproval, deleteFundingApprovalType } from "@/lib/actions/funding"
import { deleteMembership } from "@/lib/actions/practitioner-practice"
import { deleteReportType } from "@/lib/actions/report-types"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { professionalName } from "@/lib/client-background/professionals"
import type { DeleteKind } from "@/lib/delete/delete-kinds"
import type { PanelStart } from "@/lib/navigation/panel-url"
import {
  loadAppointmentType,
  loadAppointmentTypeForm,
  loadApprovalType,
  loadApprovalTypeForm,
  loadClaim,
  loadEmergencyContact,
  loadTreatingProfessional,
  loadClaimForm,
  loadFundingApproval,
  loadFundingApprovalForm,
  loadMembership,
  loadMembershipForm,
  loadOrganisation,
  loadPracticeForm,
  loadPractitionerForm,
  loadProfessional,
  loadProfessionalForm,
  loadReportType,
} from "@/lib/record-panels/load"

export type { RecordTypeId }

type FormProps<Context> = {
  practiceId: string
  /** What a new record starts with: from the address, or from where it was opened. */
  prefill: unknown
  formContext: Context
  /** The record being edited, or null for a new one. */
  recordId: string | null
  onSaved: (id: string, details?: RecordDetailsFlags) => void
}

type DetailsOptions = {
  detailsFlags: RecordDetailsFlags | null
}

type Entry<Details, Context> = {
  load: (id: string) => Promise<Details | null>
  titleOf: (loaded: Details) => string
  /** Null for a record that isn't there. */
  loadFormContext: (practiceId: string, recordId: string | null, prefill: unknown) => Promise<Context | null>
  renderForm: (props: FormProps<Context>) => ReactNode
  renderDetails?: (loaded: Details, options: DetailsOptions) => ReactNode
  /** Edited somewhere else, so its details have no Edit of their own. */
  addOnly?: true
  /** Delete, at the end of the edit form. */
  remove?: {
    kind: DeleteKind
    action: (
      id: string,
      practiceId: string,
      options?: { acknowledgeReports?: boolean }
    ) => Promise<{ success?: boolean; error?: string; blockedReason?: string } | void>
  }
}

export type RecordTypeEntry = Entry<unknown, unknown>

/** The panel hands each entry back only what that entry loaded. */
function entry<Details, Context>(type: Entry<Details, Context>): RecordTypeEntry {
  return type as RecordTypeEntry
}

type Loaded<Load extends (...args: never[]) => Promise<unknown>> = NonNullable<Awaited<ReturnType<Load>>>

const start = (prefill: unknown) => (prefill ?? {}) as PanelStart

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
  /** A clinic that isn't on the list yet: a new organisation starts with this name. */
  organisationName?: string
}

const emptyOrganisation = {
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
  formContext: { professions, professional: saved },
  recordId,
  onSaved,
}: FormProps<Loaded<typeof loadProfessionalForm>>) {
  const values = (prefill ?? {}) as ProfessionalPrefill
  const action = useMemo(
    () => saveProfessionalAction.bind(null, practiceId, recordId ?? undefined),
    [practiceId, recordId]
  )
  return (
    <ProfessionalForm
      action={action}
      professions={professions}
      initialValues={
        saved
          ? { ...saved.professional, organisationLinks: saved.organisationLinks }
          : {
              title: values.title ?? null,
              firstName: values.firstName ?? "",
              lastName: values.lastName ?? "",
              professionId: values.professionId ?? null,
              organisationLinks: values.organisationLinks ?? [],
            }
      }
      organisationHelpText={values.organisationHelpText}
      newOrganisationName={values.organisationName}
      onSaved={onSaved}
    />
  )
}

function OrganisationRecordForm({
  practiceId,
  prefill,
  formContext: saved,
  recordId,
  onSaved,
}: FormProps<Loaded<typeof loadOrganisation> | null>) {
  const action = useMemo(
    () => saveProfessionalOrganisationAction.bind(null, practiceId, recordId ?? undefined),
    [practiceId, recordId]
  )
  const typed = (prefill as { organisationName?: string } | null)?.organisationName ?? ""
  return (
    <OrganisationForm
      action={action}
      initialValues={saved?.organisation ?? { ...emptyOrganisation, organisationName: typed }}
      onSaved={onSaved}
    />
  )
}

async function loadAppointmentForm(_practiceId: string, recordId: string | null) {
  const [context, loaded] = await Promise.all([
    getAppointmentFormContext(),
    recordId ? getAppointmentDetails(recordId) : null,
  ])
  if (recordId && !loaded) return null
  return { ...context, appointment: loaded?.appointment ?? null }
}

function AppointmentRecordForm({
  practiceId,
  prefill,
  formContext: { appointment, ...context },
  recordId,
  onSaved,
}: FormProps<Loaded<typeof loadAppointmentForm>>) {
  const { client_id: clientId = "", date = "", time = "" } = start(prefill)
  // One set of values for as long as the form is open: the form reloads its lists when they change.
  const initialValues = useMemo(
    () =>
      appointment
        ? { ...appointment, membershipId: appointment.membershipId ?? "" }
        : {
            clientId,
            appointmentDate: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "",
            appointmentTime: /^\d{2}:\d{2}$/.test(time) ? `${time}:00` : "",
            durationMinutes: 50,
            notes: null,
          },
    [appointment, clientId, date, time]
  )
  const action = useMemo(
    () => (recordId ? updateAppointment.bind(null, recordId) : createAppointment),
    [recordId]
  )
  return (
    <AppointmentForm
      action={action}
      practiceId={practiceId}
      {...context}
      initialValues={initialValues}
      onSaved={onSaved}
    />
  )
}

export const RECORD_TYPES: Record<RecordTypeId, RecordTypeEntry> = {
  professional: entry({
    load: loadProfessional,
    titleOf: ({ professional }) => professionalName(professional),
    loadFormContext: (_practiceId, id) => loadProfessionalForm(id),
    renderForm: (props) => <ProfessionalRecordForm {...props} />,
    renderDetails: (data) => (
      <ProfessionalDetails
        data={data}
        page="/contacts/professionals/[professional_id]"
      />
    ),
    remove: { kind: "professional", action: deleteProfessional },
  }),
  organisation: entry({
    load: loadOrganisation,
    titleOf: (data) => data.organisation.organisationName,
    loadFormContext: async (_practiceId, id) => (id ? loadOrganisation(id) : null),
    renderForm: (props) => <OrganisationRecordForm {...props} />,
    renderDetails: (data) => (
      <OrganisationDetails
        data={data}
        page="/contacts/organisations/[organisation_id]"
      />
    ),
    remove: { kind: "organisation", action: deleteOrganisation },
  }),
  appointment: entry({
    load: getAppointmentDetails,
    titleOf: ({ appointment }) =>
      clientNameOnScreen({
        firstName: appointment.clientFirstName,
        preferredName: appointment.clientPreferredName,
        lastName: appointment.clientLastName,
      }),
    loadFormContext: loadAppointmentForm,
    renderForm: (props) => <AppointmentRecordForm {...props} />,
    renderDetails: (data, { detailsFlags }) => (
      <AppointmentDetails
        key={data.appointment.appointmentId}
        details={data}
        page="/appointments/[appointment_id]"
        autoOpenPreSession={Boolean(detailsFlags?.promptPreSession)}
        offerWelcome={Boolean(detailsFlags?.offerWelcome)}
      />
    ),
    remove: { kind: "appointment", action: deleteAppointment },
  }),
  // An existing client is edited on their own page of cards.
  client: entry({
    addOnly: true,
    load: getClientRecordDetails,
    titleOf: clientNameOnScreen,
    loadFormContext: async () => null,
    renderForm: ({ prefill, onSaved }) => (
      <ClientRecordForm
        startName={
          prefill && typeof prefill === "object" && "firstName" in prefill
            ? (prefill as { firstName: string; lastName: string })
            : null
        }
        onSaved={onSaved}
      />
    ),
    renderDetails: ({ clientId, contact, identity }) => (
      <ClientRecordDetails clientId={clientId} contact={contact} identity={identity} />
    ),
  }),
  claim: entry({
    load: loadClaim,
    titleOf: (claim) => claim.claimTypeName,
    loadFormContext: (_practiceId, id, prefill) => loadClaimForm(id, start(prefill)),
    renderForm: ({ formContext: { claimTypes, claim, clientId }, onSaved }) => (
      <ClaimForm
        claimTypes={claimTypes}
        initialValues={claim ?? { clientId: clientId ?? undefined }}
        lockClient={Boolean(clientId)}
        onSaved={onSaved}
      />
    ),
    renderDetails: (claim) => <ClaimDetails claim={claim} />,
    remove: { kind: "claim", action: deleteClaim },
  }),
  funding_approval: entry({
    load: loadFundingApproval,
    titleOf: (approval) => approval.approvalTypeName ?? "Referral",
    loadFormContext: (_practiceId, id, prefill) => loadFundingApprovalForm(id, start(prefill)),
    renderForm: ({ prefill, formContext, onSaved }) => (
      <FundingApprovalForm
        approvalTypes={formContext.approvalTypes}
        privateClaimTypeId={formContext.privateClaimTypeId}
        claims={formContext.claims}
        relationships={formContext.relationships}
        initialValues={
          formContext.approval ?? {
            clientId: formContext.clientId ?? undefined,
            claimId: formContext.claimId,
          }
        }
        initialKind={start(prefill).kind}
        lockClient={Boolean(formContext.clientId)}
        onSaved={onSaved}
      />
    ),
    renderDetails: (approval) => <FundingApprovalDetails approval={approval} />,
    remove: { kind: "funding_approval", action: deleteFundingApproval },
  }),
  approval_type: entry({
    load: loadApprovalType,
    titleOf: (type) => type.name,
    loadFormContext: (_practiceId, id) => loadApprovalTypeForm(id),
    renderForm: ({ practiceId, formContext: { claimTypes, reportTypes, approvalType }, onSaved }) => (
      <ApprovalTypeForm
        practiceId={practiceId}
        claimTypes={claimTypes}
        reportTypes={reportTypes}
        initialValues={approvalType ?? undefined}
        onSaved={onSaved}
      />
    ),
    renderDetails: (type) => <ApprovalTypeDetails page="/funding/approval-types/[type_id]" type={type} />,
    remove: { kind: "funding_approval_type", action: deleteFundingApprovalType },
  }),
  practice: entry({
    load: loadPracticeForm,
    titleOf: (practice) => practice.practiceName,
    loadFormContext: loadPracticeForm,
    renderForm: ({ formContext, onSaved }) => (
      <PracticeForm practice={formContext} onSaved={() => onSaved("practice")} />
    ),
  }),
  practitioner: entry({
    load: loadPractitionerForm,
    titleOf: () => "",
    loadFormContext: loadPractitionerForm,
    renderForm: ({ formContext, onSaved }) => (
      <PractitionerForm profile={formContext} onSaved={() => onSaved("practitioner")} />
    ),
  }),
  membership: entry({
    load: loadMembership,
    titleOf: (membership) => membership.practiceName,
    loadFormContext: (_practiceId, id) => loadMembershipForm(id),
    renderForm: ({ formContext: { practices, timeIntervalMinutes, membership }, onSaved }) => (
      <MembershipForm
        practices={practices}
        timeIntervalMinutes={timeIntervalMinutes}
        initialValues={membership ?? undefined}
        onSaved={onSaved}
      />
    ),
    renderDetails: (membership) => <MembershipDetails page="/practitioner" membership={membership} />,
    remove: { kind: "membership", action: deleteMembership },
  }),
  appointment_type: entry({
    load: loadAppointmentType,
    titleOf: (type) => type.nickname,
    loadFormContext: (_practiceId, id) => loadAppointmentTypeForm(id),
    renderForm: ({ practiceId, formContext: { claimTypes, appointmentType: type }, onSaved }) => (
      <AppointmentTypeForm
        practiceId={practiceId}
        claimTypes={claimTypes}
        initialValues={
          type
            ? {
                ...type,
                fees: type.fees.map((fee) => ({
                  ...fee,
                  endDate: fee.endDate ?? "",
                  status: fee.status === "inactive" ? "inactive" : "active",
                })),
              }
            : undefined
        }
        onSaved={onSaved}
      />
    ),
    renderDetails: (type) => <AppointmentTypeDetails page="/settings/appointment-types/[type_id]" type={type} />,
    remove: { kind: "appointment_type", action: deleteAppointmentType },
  }),
  report_type: entry({
    load: loadReportType,
    titleOf: (type) => type.name,
    loadFormContext: async (_practiceId, id) => {
      const reportType = id ? await loadReportType(id) : null
      return id && !reportType ? null : { reportType }
    },
    renderForm: ({ practiceId, formContext: { reportType }, onSaved }) => (
      <ReportTypeForm
        practiceId={practiceId}
        initialValues={reportType ?? undefined}
        onSaved={onSaved}
      />
    ),
    renderDetails: (type) => <ReportTypeDetails reportType={type} />,
    remove: { kind: "report_type", action: deleteReportType },
  }),
  // A client's contacts are their own short form, so there are no details to show first.
  treating_professional: entry({
    load: loadTreatingProfessional,
    titleOf: (contact) => contact.name,
    loadFormContext: async (_practiceId, id) => (id ? loadTreatingProfessional(id) : null),
    renderForm: ({ prefill, formContext: saved, onSaved }) => {
      const begun = prefill as TreatingProfessionalStart | null
      return (
        <TreatingProfessionalForm
          clientId={saved?.clientId ?? begun?.clientId ?? ""}
          saved={saved}
          listedIds={begun?.listedIds}
          startsMain={begun?.isMain}
          onSaved={onSaved}
        />
      )
    },
    remove: { kind: "medical_contact", action: deleteMedicalContactAction },
  }),
  emergency_contact: entry({
    load: loadEmergencyContact,
    titleOf: (contact) => contact.name,
    loadFormContext: async (_practiceId, id) => (id ? loadEmergencyContact(id) : null),
    renderForm: ({ prefill, formContext: saved, onSaved }) => (
      <EmergencyContactForm
        clientId={saved?.clientId ?? start(prefill).client_id ?? ""}
        saved={saved}
        onSaved={onSaved}
      />
    ),
    remove: { kind: "emergency_contact", action: deleteEmergencyContact },
  }),
}

export function recordTypeEntry(id: RecordTypeId): RecordTypeEntry {
  return RECORD_TYPES[id]
}
