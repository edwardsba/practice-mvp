import { CardEditLink } from "@/components/shared/card-corner"
import { DetailLine, DetailList, EmptyValue, ValueLink } from "@/components/shared/details"
import { SectionCard, SectionCards } from "@/components/shared/section-card"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDate } from "@/lib/dates/format"
import {
  formatMedicareCardDisplay,
  formatMedicareExpiry,
  isInsurerClaim,
  isMedicareClaim,
  isNdisClaim,
} from "@/lib/funding/format"
import type { loadClaim } from "@/lib/record-panels/load"

function shown(value: string | null | undefined) {
  const trimmed = value?.trim()
  return trimmed && trimmed !== "—" ? trimmed : <EmptyValue />
}

function shownDate(value: string | null | undefined) {
  if (!value?.trim()) return <EmptyValue />
  return formatDate(value)
}

/** A claim's own details, on its page and in the panel. */
export function ClaimDetails({
  claim,
  editHref,
}: {
  claim: NonNullable<Awaited<ReturnType<typeof loadClaim>>>
  editHref?: string
}) {
  const showMedicare = isMedicareClaim(claim.claimTypeCode)
  const showInsurance = isInsurerClaim(claim.claimTypeCode)
  const showNdis = isNdisClaim(claim.claimTypeCode)
  return (
    <SectionCards>
      <SectionCard title="Overview" corner={editHref ? <CardEditLink href={editHref} /> : undefined}>
        <DetailList>
          <DetailLine
            label="Client"
            value={
              <ValueLink href={`/clients/${claim.clientId}`}>
                {clientNameOnScreen({
                  firstName: claim.clientFirstName,
                  preferredName: claim.clientPreferredName,
                  lastName: claim.clientLastName,
                })}
              </ValueLink>
            }
          />
          <DetailLine label="Claim type" value={claim.claimTypeName} />
          {showMedicare ? (
            <>
              <DetailLine
                label="Medicare card no."
                value={shown(
                  formatMedicareCardDisplay(
                    claim.medicareCardNumber,
                    claim.medicareIrn,
                  ),
                )}
              />
              <DetailLine
                label="Expiry"
                value={shown(formatMedicareExpiry(claim.medicareExpiry))}
              />
            </>
          ) : null}
          {showNdis ? (
            <>
              <DetailLine
                label="NDIS number"
                value={shown(claim.insuranceReferenceNumber)}
              />
              <DetailLine
                label="Plan management"
                value={
                  claim.planManagement === "plan_managed" ? (
                    "Plan managed"
                  ) : claim.planManagement === "self_managed" ? (
                    "Self-managed"
                  ) : (
                    <EmptyValue />
                  )
                }
              />
              <DetailLine
                label="Plan manager"
                value={shown(claim.insuranceOrganisationName)}
              />
            </>
          ) : null}
          {showInsurance ? (
            <>
              <DetailLine
                label="Insurance organisation"
                value={shown(claim.insuranceOrganisationName)}
              />
              <DetailLine
                label="Insurance reference no."
                value={shown(claim.insuranceReferenceNumber)}
              />
            </>
          ) : null}
          <DetailLine label="Start date" value={shownDate(claim.startDate)} />
          <DetailLine label="End date" value={shownDate(claim.endDate)} />
        </DetailList>
      </SectionCard>
    </SectionCards>
  )
}
