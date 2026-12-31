import { EmptyLine } from "@/components/shared/messages"
import { RecordList } from "@/components/shared/record-list"
import { formatCurrency } from "@/lib/appointment-types/format"
import type { loadAppointmentForPractice } from "@/lib/appointments/load"
import { feeAndFunding, NO_APPROVAL, NO_TYPE } from "@/lib/appointments/fee-and-funding"
import { formatDate } from "@/lib/dates/format"
import { formatApprovalProgress } from "@/lib/funding/format"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import { emptyList } from "@/lib/ui/message-words"

type Appointment = NonNullable<Awaited<ReturnType<typeof loadAppointmentForPractice>>>

/** An appointment's type and the fee on its day. */
export function AppointmentFees({ appointment, page }: { appointment: Appointment; page: PageRegistryKey }) {
  if (!appointment.appointmentTypeId) return <EmptyLine>{NO_TYPE}</EmptyLine>
  return (
    <RecordList
      page={page}
      empty={NO_TYPE}
      columns={[
        { id: "name", label: "Name", part: "name" },
        { id: "item", label: "Item", part: "fact" },
        { id: "fee", label: "Fee", part: "fact" },
        { id: "tax", label: "Tax", part: "fact" },
        { id: "total", label: "Total", part: "fact" },
      ]}
      items={[
        {
          key: "fees",
          cells: {
            name: appointment.appointmentTypeNickname ?? "—",
            item: appointment.appointmentTypeReferenceNumber?.trim() || "—",
            fee: formatCurrency(appointment.appointmentTypeFee),
            tax: formatCurrency(appointment.appointmentTypeTax),
            total: formatCurrency(appointment.appointmentTypeTotal),
          },
        },
      ]}
    />
  )
}

/** The claim and approval an appointment is funded by, and how many of its sessions are used. */
export function AppointmentClaim({ appointment, page }: { appointment: Appointment; page: PageRegistryKey }) {
  if (!appointment.fundingApprovalId) return <EmptyLine>{NO_APPROVAL}</EmptyLine>
  return (
    <RecordList
      page={page}
      empty={NO_APPROVAL}
      columns={[
        { id: "claim", label: "Claim", part: "name" },
        { id: "approval", label: "Approval", part: "fact" },
        { id: "progress", label: "Progress", part: "fact" },
        { id: "start", label: "Start", part: "fact", labelled: true },
      ]}
      items={[
        {
          key: "claim",
          cells: {
            claim: appointment.claimTypeName ?? "—",
            approval: appointment.approvalTypeName ?? "—",
            progress: formatApprovalProgress(appointment.appointmentsAttended ?? 0, appointment.appointmentsApproved),
            start: formatDate(appointment.fundingApprovalStartDate) || "—",
          },
        },
      ]}
    />
  )
}

/** An appointment on another page: when it is, and what it opens. */
export type AppointmentSummaryRow = {
  id: string
  when: string
  about: string | null
  /** With these, its fee and funding are in the card too (LS-11). */
  appointment?: Appointment
}

/** One appointment in short, whose arrow opens its details in the side panel (PN-2). */
export function AppointmentSummary({
  row,
  page,
  href,
}: {
  row: AppointmentSummaryRow
  page: PageRegistryKey
  href: string
}) {
  return (
    <RecordList
      page={page}
      empty={emptyList("appointment", { yet: false })}
      columns={[
        { id: "when", label: "Date", part: "name" },
        { id: "about", label: "Details", part: "fact" },
      ]}
      items={[
        {
          key: row.id,
          href,
          cells: { when: row.when, about: row.about ?? "" },
          parts: row.appointment ? feeAndFunding(row.appointment) : [],
        },
      ]}
    />
  )
}
