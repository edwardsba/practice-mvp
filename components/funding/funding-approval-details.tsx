import { CardEditLink } from "@/components/shared/card-corner"
import { DetailLine, DetailList, EmptyValue, ValueLink } from "@/components/shared/details"
import { SectionCard, SectionCards } from "@/components/shared/section-card"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDate } from "@/lib/dates/format"
import { formatMedicareCardDisplay, isInsurerClaim, isMedicareClaim } from "@/lib/funding/format"
import type { loadFundingApproval } from "@/lib/record-panels/load"
import { formatProfessionalName } from "@/lib/contacts/format"

function shown(value: string | null | undefined) {
  const trimmed = value?.trim()
  return trimmed && trimmed !== "—" ? trimmed : <EmptyValue />
}

function shownDate(value: string | null | undefined) {
  if (!value?.trim()) return <EmptyValue />
  return formatDate(value)
}

/** A referral's or funding approval's own details, and its claim's, on its page and in the panel. */
export function FundingApprovalDetails({
  approval,
  editHref,
}: {
  approval: NonNullable<Awaited<ReturnType<typeof loadFundingApproval>>>
  editHref?: string
}) {
  const showMedicare = isMedicareClaim(approval.claimTypeCode)
  const showInsurance = isInsurerClaim(approval.claimTypeCode)
  return (
    <SectionCards>
      <SectionCard
        title="Approval details"
        corner={editHref ? <CardEditLink href={editHref} /> : undefined}
      >
        <DetailList>
          <DetailLine
            label="Client"
            value={
              <ValueLink href={`/clients/${approval.clientId}`}>
                {clientNameOnScreen({
                  firstName: approval.clientFirstName,
                  preferredName: approval.clientPreferredName,
                  lastName: approval.clientLastName,
                })}
              </ValueLink>
            }
          />
          <DetailLine
            label="Funding approval type"
            value={shown(approval.approvalTypeName)}
          />
          <DetailLine
            label="Referrer"
            value={
              approval.referrerFirstName ? (
                `${formatProfessionalName(approval.referrerTitle, approval.referrerFirstName, approval.referrerLastName ?? "")}${
                  approval.referrerOrganisationName
                    ? ` — ${approval.referrerOrganisationName}`
                    : ""
                }`
              ) : (
                <EmptyValue />
              )
            }
          />
          <DetailLine
            label="Start date"
            value={shownDate(approval.startDate)}
          />
          <DetailLine label="End date" value={shownDate(approval.endDate)} />
          <DetailLine
            label="Appointments approved"
            value={
              approval.appointmentsApproved != null ? (
                approval.appointmentsApproved
              ) : (
                <EmptyValue />
              )
            }
          />
          <DetailLine
            label="Appointments attended"
            value={approval.appointmentsAttended}
          />
        </DetailList>
      </SectionCard>

      <SectionCard title="Claim details">
        <DetailList>
          <DetailLine
            label="Claim type"
            value={shown(approval.claimTypeName)}
          />
          {showMedicare ? (
            <DetailLine
              label="Medicare card no."
              value={shown(
                formatMedicareCardDisplay(
                  approval.medicareCardNumber,
                  approval.medicareIrn,
                ),
              )}
            />
          ) : null}
          {showInsurance ? (
            <>
              <DetailLine
                label="Insurance organisation"
                value={shown(approval.insuranceOrganisationName)}
              />
              <DetailLine
                label="Insurance reference no."
                value={shown(approval.insuranceReferenceNumber)}
              />
            </>
          ) : null}
        </DetailList>
      </SectionCard>
    </SectionCards>
  )
}
