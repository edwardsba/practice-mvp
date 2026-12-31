import { formatCurrency } from "@/lib/appointment-types/format"
import type { loadAppointmentForPractice } from "@/lib/appointments/load"
import { formatApprovalProgress } from "@/lib/funding/format"
import { emptyList } from "@/lib/ui/message-words"

type Appointment = NonNullable<Awaited<ReturnType<typeof loadAppointmentForPractice>>>

export const NO_TYPE = emptyList("appointment type selected", { yet: false })
export const NO_APPROVAL = emptyList("funding approval linked to this appointment", { yet: false })

/** The fee and who pays, a line each: "$250.00 · Item 80110", "Medicare · MHTP Initial · 3/6 sessions used". */
export function feeAndFunding(appointment: Appointment): { label: string; value: string }[] {
  const line = (...facts: (string | null | undefined | false)[]) => facts.filter(Boolean).join(" · ")
  const item = appointment.appointmentTypeReferenceNumber?.trim()
  const tax = Number(appointment.appointmentTypeTax ?? 0)
  return [
    {
      label: "Fee",
      value: appointment.appointmentTypeId
        ? line(
            formatCurrency(appointment.appointmentTypeTotal),
            tax > 0 && `includes ${formatCurrency(appointment.appointmentTypeTax)} tax`,
            item && `Item ${item}`
          )
        : NO_TYPE,
    },
    {
      label: "Funding",
      value: appointment.fundingApprovalId
        ? line(
            appointment.claimTypeName,
            appointment.approvalTypeName,
            `${formatApprovalProgress(appointment.appointmentsAttended ?? 0, appointment.appointmentsApproved)} sessions used`
          )
        : NO_APPROVAL,
    },
  ]
}
