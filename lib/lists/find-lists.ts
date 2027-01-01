import "server-only"

import { getActiveClients } from "@/app/clients/actions"
import type { RecordListColumn, RecordListItem } from "@/components/shared/record-list"
import { getProfessionalOrganisations, getProfessionals } from "@/lib/actions/contacts"
import { getClaims, getFundingApprovals } from "@/lib/actions/funding"
import { APPOINTMENT_FILTER_VALUES, type AppointmentFilter } from "@/lib/appointments/constants"
import { formatAppointmentDuration } from "@/lib/appointments/format"
import { loadAppointmentsForPractice } from "@/lib/appointments/load"
import { resolveAppointmentLocationText } from "@/lib/appointments/location"
import { requirePractitionerContext } from "@/lib/auth"
import { professionalName } from "@/lib/client-background/professionals"
import { clientFirstNameOnScreen, clientNameOnScreen } from "@/lib/clients/client-name"
import { COMMUNICATION_FILTERS } from "@/lib/communications/filters"
import { loadCommunications, receivedHref } from "@/lib/communications/load"
import { formatOrganisationAddress } from "@/lib/contacts/format"
import { formatDate, formatDateTimeWithWeekday, formatDateWithWeekday, formatTime } from "@/lib/dates/format"
import { DOCUMENT_STATUS_CONFIG } from "@/lib/documents/kinds"
import { emailTypeName } from "@/lib/email/email-types"
import { formatAustralianPhone } from "@/lib/format/phone"
import { formatApprovalProgress } from "@/lib/funding/format"
import { REPORTING_OVERALL_STATUS_CONFIG } from "@/lib/funding/reporting-status"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import { isUuid } from "@/lib/is-uuid"
import { emailHref } from "@/lib/navigation/panel-url"
import { loadReportsForPractice } from "@/lib/reports/load"
import { REPORT_WORDS } from "@/lib/reports/sections"
import { SESSION_NOTE_FILTER_VALUES, type SessionNoteFilter } from "@/lib/session-notes/constants"
import { asqListStatus, psqListStatus } from "@/lib/session-notes/format"
import { loadSessionNotesForPractice } from "@/lib/session-notes/load"
import {
  APPOINTMENT_STATUS_CONFIG,
  CLIENT_STATUS_CONFIG,
  COMMUNICATION_STATUS_CONFIG,
} from "@/lib/status"
import { totalOf, type ListAsk } from "@/lib/lists/search"

/**
 * Every practice list people look things up in (LS-7): its page, columns, filters, what
 * its search looks through, and how its rows are loaded. One entry each. The search, the
 * filter row and "Show more" are the same for all of them, in `FindList`.
 */

type Loaded<Columns extends readonly RecordListColumn[]> = {
  items: RecordListItem<Columns>[]
  total: number
}

type Filters = readonly { value: string; label: string }[]

type Entry<Columns extends readonly RecordListColumn[]> = {
  page: PageRegistryKey
  /** What is on it, for "No claims yet." and "No claims match your search." */
  things: string
  searchWords: string
  columns: Columns
  /** The same list on a client's own page: no search, and its own columns. */
  onClientPage?: { page: PageRegistryKey; columns: readonly RecordListColumn[] }
  /** The first one is shown when the address asks for none. */
  filters?: Filters
  load: (ask: ListAsk & { practiceId: string; filter: string; clientId?: string }) => Promise<Loaded<Columns>>
}

function list<const Columns extends readonly RecordListColumn[]>(entry: Entry<Columns>) {
  return entry
}

const BY_CLIENT = "Search by client name"

const clientOf = (row: {
  clientFirstName: string
  clientPreferredName: string | null
  clientLastName: string
}) =>
  clientNameOnScreen({
    firstName: row.clientFirstName,
    preferredName: row.clientPreferredName,
    lastName: row.clientLastName,
  })

const FIND_LISTS = {
  clients: list({
    page: "/clients",
    things: "clients",
    searchWords: "Search by name",
    columns: [
      { id: "first", label: "First name", part: "name" },
      { id: "last", label: "Last name", part: "name" },
      { id: "status", label: "Status", part: "status" },
      { id: "next", label: "Next appointment", part: "fact", labelled: true },
      { id: "time", label: "Time", part: "hidden" },
      { id: "email", label: "Email", part: "hidden" },
      { id: "phone", label: "Phone", part: "hidden" },
      { id: "dob", label: "Date of birth", part: "hidden" },
    ],
    load: async ({ search, count }) => {
      const rows = await getActiveClients({ search, count })
      return {
        total: totalOf(rows),
        items: rows.map((client) => ({
          key: client.clientId,
          href: `/clients/${client.clientId}`,
          cells: {
            first: clientFirstNameOnScreen(client),
            last: client.lastName,
            status: { status: client.clientStatus, statusMap: CLIENT_STATUS_CONFIG },
            next: client.nextAppointmentDate && formatDateWithWeekday(client.nextAppointmentDate),
            time: client.nextAppointmentDate && formatTime(client.nextAppointmentTime),
            email: client.email,
            phone: client.phone?.trim() ? formatAustralianPhone(client.phone) : null,
            dob: formatDate(client.dateOfBirth),
          },
        })),
      }
    },
  }),
  appointments: list({
    page: "/appointments",
    things: "appointments",
    searchWords: BY_CLIENT,
    filters: [
      { value: "all", label: "All" },
      { value: "upcoming", label: "Upcoming" },
      { value: "past", label: "Past" },
    ] satisfies { value: AppointmentFilter; label: string }[],
    columns: [
      { id: "client", label: "Client", part: "name" },
      { id: "date", label: "Date", part: "fact" },
      { id: "time", label: "Time", part: "fact" },
      { id: "status", label: "Status", part: "status" },
      { id: "note", label: "Session note", part: "second-status" },
      { id: "duration", label: "Duration", part: "fact" },
      { id: "location", label: "Location", part: "hidden" },
    ],
    load: async ({ practiceId, filter, search, count }) => {
      const asked = APPOINTMENT_FILTER_VALUES.find((value) => value === filter) ?? "all"
      const rows = await loadAppointmentsForPractice(practiceId, asked, { search, count })
      return {
        total: totalOf(rows),
        items: rows.map((appointment) => ({
          key: appointment.appointmentId,
          href: `/appointments/${appointment.appointmentId}`,
          cells: {
            client: clientOf(appointment),
            date: formatDateWithWeekday(appointment.appointmentDate),
            time: formatTime(appointment.appointmentTime),
            status: { status: appointment.status, statusMap: APPOINTMENT_STATUS_CONFIG },
            note: appointment.sessionNoteStatus
              ? { status: appointment.sessionNoteStatus, statusMap: DOCUMENT_STATUS_CONFIG }
              : null,
            duration: formatAppointmentDuration(appointment.durationMinutes),
            location:
              appointment.mode === "online"
                ? "Online"
                : resolveAppointmentLocationText(
                    appointment.location,
                    appointment.practiceLocationNickname ?? null,
                    appointment.practiceAddress ?? null,
                    appointment.practiceName ?? ""
                  ),
          },
        })),
      }
    },
  }),
  sessionNotes: list({
    page: "/session-notes",
    things: "session notes",
    searchWords: BY_CLIENT,
    filters: [
      { value: "all", label: "All" },
      { value: "draft", label: "Draft" },
      { value: "finalised", label: "Finalised" },
    ] satisfies { value: SessionNoteFilter; label: string }[],
    columns: [
      { id: "client", label: "Client", part: "name" },
      { id: "date", label: "Date", part: "fact" },
      { id: "time", label: "Time", part: "fact" },
      { id: "status", label: "Status", part: "status" },
      { id: "psq", label: "PSQ", part: "hidden" },
      { id: "asq", label: "ASQ", part: "hidden" },
    ],
    load: async ({ practiceId, filter, clientId, search, count }) => {
      const asked = SESSION_NOTE_FILTER_VALUES.find((value) => value === filter) ?? "all"
      const rows = await loadSessionNotesForPractice(practiceId, asked, clientId, { search, count })
      return {
        total: totalOf(rows),
        items: rows.map((note) => ({
          key: note.sessionNoteId,
          href: `/session-notes/${note.sessionNoteId}`,
          cells: {
            client: clientOf(note),
            date: formatDateWithWeekday(note.sessionDate),
            time: formatTime(note.sessionTime),
            status: { status: note.status, statusMap: DOCUMENT_STATUS_CONFIG },
            psq: psqListStatus(note.preSessionBatterySentAt, note.psqBatteryStatus),
            asq: asqListStatus(note.asqCompleted),
          },
        })),
      }
    },
  }),
  communicationHistory: list({
    page: "/communications",
    things: "communications",
    searchWords: BY_CLIENT,
    filters: COMMUNICATION_FILTERS,
    columns: [
      { id: "client", label: "Client", part: "name" },
      { id: "type", label: "Type", part: "fact" },
      { id: "date", label: "Date", part: "fact" },
      { id: "to", label: "To", part: "hidden" },
      { id: "subject", label: "Subject", part: "hidden" },
      { id: "status", label: "Status", part: "status" },
    ],
    onClientPage: {
      page: "/clients/[client_id]/communications",
      columns: [
        { id: "date", label: "Date", part: "name" },
        { id: "type", label: "Type", part: "fact" },
        { id: "to", label: "To", part: "hidden" },
        { id: "subject", label: "Subject", part: "hidden" },
        { id: "status", label: "Status", part: "status" },
      ],
    },
    load: async ({ practiceId, filter, clientId, search, count }) => {
      const asked = COMMUNICATION_FILTERS.find((item) => item.value === filter)?.value ?? "all"
      const rows = await loadCommunications(practiceId, asked, clientId, { search, count })
      const over = clientId ? `/clients/${clientId}/communications` : "/communications"
      const kept = asked === "all" ? "" : `filter=${asked}`
      return {
        total: totalOf(rows),
        items: rows.map((row) => ({
          key: row.id,
          href: row.kind === "received" ? receivedHref(row) : emailHref(over, row.id, kept),
          cells: {
            client: clientOf(row),
            type: row.kind === "received" ? row.type : emailTypeName(row.type),
            to: row.toEmail,
            subject: row.subject,
            date: formatDateTimeWithWeekday(row.at),
            status: { status: row.status, statusMap: COMMUNICATION_STATUS_CONFIG },
          },
        })),
      }
    },
  }),
  reports: list({
    page: "/reports",
    things: "reports",
    searchWords: BY_CLIENT,
    columns: [
      { id: "client", label: "Client", part: "name" },
      { id: "date", label: REPORT_WORDS.reportDate, part: "fact" },
      { id: "type", label: "Type", part: "fact" },
      { id: "status", label: "Status", part: "status" },
      { id: "funding", label: "Funding approval", part: "hidden" },
    ],
    load: async ({ practiceId, search, count }) => {
      const { rows, total } = await loadReportsForPractice(practiceId, { search, count })
      return {
        total,
        items: rows.map((report) => ({
          key: `${report.kind}-${report.id}`,
          href:
            report.kind === "sage_sr"
              ? `/clients/${report.clientId}/reports/sage-sr/${report.id}`
              : `/clients/${report.clientId}/reports/${report.id}`,
          cells: {
            client: clientOf(report),
            date: report.reportDate && formatDate(report.reportDate),
            type: report.reportTypeLabel,
            status: {
              status: report.reportStatus === "finalised" ? "finalised" : "draft",
              statusMap: DOCUMENT_STATUS_CONFIG,
            },
            funding: report.fundingApprovalLabel,
          },
        })),
      }
    },
  }),
  claims: list({
    page: "/funding/claims",
    things: "claims",
    searchWords: BY_CLIENT,
    columns: [
      { id: "client", label: "Client", part: "name" },
      { id: "type", label: "Claim type", part: "fact" },
      { id: "start", label: "Start date", part: "fact" },
      { id: "end", label: "End date", part: "hidden" },
    ],
    load: async ({ practiceId, search, count }) => {
      const rows = await getClaims(practiceId, { search, count })
      return {
        total: totalOf(rows),
        items: rows.map((claim) => ({
          key: claim.claimId,
          href: `/funding/claims/${claim.claimId}`,
          cells: {
            client: clientOf(claim),
            type: claim.claimTypeName,
            start: formatDate(claim.startDate),
            end: formatDate(claim.endDate),
          },
        })),
      }
    },
  }),
  fundingApprovals: list({
    page: "/funding/approvals",
    things: "funding approvals",
    searchWords: BY_CLIENT,
    columns: [
      { id: "client", label: "Client", part: "name" },
      { id: "type", label: "Approval type", part: "fact" },
      { id: "start", label: "Start date", part: "hidden" },
      { id: "end", label: "End date", part: "hidden" },
      { id: "reporting", label: "Reporting", part: "second-status" },
      { id: "progress", label: "Progress", part: "fact" },
    ],
    load: async ({ practiceId, search, count }) => {
      const rows = await getFundingApprovals(practiceId, { search, count })
      return {
        total: totalOf(rows),
        items: rows.map((approval) => ({
          key: approval.fundingApprovalId,
          href: `/funding/approvals/${approval.fundingApprovalId}`,
          cells: {
            client: clientOf(approval),
            type: approval.approvalTypeName,
            start: formatDate(approval.startDate),
            end: formatDate(approval.endDate),
            reporting: approval.reportingOverallStatus
              ? { status: approval.reportingOverallStatus, statusMap: REPORTING_OVERALL_STATUS_CONFIG }
              : null,
            progress: formatApprovalProgress(approval.appointmentsAttended, approval.appointmentsApproved),
          },
        })),
      }
    },
  }),
  professionals: list({
    page: "/contacts/professionals",
    things: "professionals",
    searchWords: "Search by name, role or clinic",
    columns: [
      { id: "name", label: "Name", part: "name" },
      { id: "profession", label: "Profession", part: "fact" },
      { id: "orgs", label: "Organisation(s)", part: "fact" },
      { id: "address", label: "Address", part: "hidden" },
    ],
    load: async ({ practiceId, search, count }) => {
      const rows = await getProfessionals(practiceId, { search, count })
      return {
        total: totalOf(rows),
        items: rows.map((professional) => ({
          key: professional.professionalId,
          href: `/contacts/professionals/${professional.professionalId}`,
          cells: {
            name: professionalName(professional),
            profession: professional.professionName,
            orgs: professional.organisations.map((organisation) => organisation.name).join(", "),
            address: professional.organisations
              .filter((organisation) => organisation.streetAddress || organisation.postalAddress)
              .map((organisation) => formatOrganisationAddress(organisation.streetAddress, organisation.postalAddress))
              .join(" · "),
          },
        })),
      }
    },
  }),
  organisations: list({
    page: "/contacts/organisations",
    things: "organisations",
    searchWords: "Search by name, type or address",
    columns: [
      { id: "name", label: "Name", part: "name" },
      { id: "type", label: "Organisation type", part: "fact" },
      { id: "address", label: "Address", part: "hidden" },
    ],
    load: async ({ practiceId, search, count }) => {
      const rows = await getProfessionalOrganisations(practiceId, { search, count })
      return {
        total: totalOf(rows),
        items: rows.map((organisation) => ({
          key: organisation.organisationId,
          href: `/contacts/organisations/${organisation.organisationId}`,
          cells: {
            name: organisation.organisationName,
            type: organisation.organisationType,
            address:
              organisation.streetAddress || organisation.postalAddress
                ? formatOrganisationAddress(organisation.streetAddress, organisation.postalAddress)
                : null,
          },
        })),
      }
    },
  }),
}

export type FindListName = keyof typeof FIND_LISTS

/** What `FindList` draws. */
export type FoundList = {
  name: FindListName
  page: PageRegistryKey
  things: string
  /** None on a client's own page: every row is theirs. */
  searchWords: string | null
  columns: readonly RecordListColumn[]
  filters: Filters | null
  filter: string
  clientId?: string
  items: RecordListItem[]
  total: number
}

export type FindListAsk = { filter?: string; clientId?: string; search?: string; count: number }

/** Always the signed-in person's own practice. What is asked for can come from an address, so it is checked. */
export async function findList(name: FindListName, ask: FindListAsk): Promise<FoundList | null> {
  const { practiceId } = await requirePractitionerContext()
  if (!Object.hasOwn(FIND_LISTS, name)) return null
  const entry = FIND_LISTS[name] as unknown as Entry<readonly RecordListColumn[]>
  const filters = entry.filters ?? null
  const filter = filters?.find((item) => item.value === ask.filter)?.value ?? filters?.[0]?.value ?? ""
  const clientId = isUuid(ask.clientId) ? ask.clientId : undefined
  const count = Math.min(Math.max(Math.trunc(Number(ask.count)) || 1, 1), 5000)
  const { items, total } = await entry.load({
    practiceId,
    filter,
    clientId,
    count,
    search: typeof ask.search === "string" ? ask.search : undefined,
  })
  const { page, columns, searchWords } =
    clientId && entry.onClientPage ? { ...entry.onClientPage, searchWords: null } : entry
  return { name, page, things: entry.things, searchWords, columns, filters, filter, clientId, items, total }
}
