import { notFound } from "next/navigation"

import { FundingApprovalForm } from "@/components/funding/funding-approval-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import {
  getClaimsForClientDropdown,
  getFundingApprovalById,
  getFundingApprovalTypesForForm,
  getReferralFundingCardData,
  deleteFundingApproval,
} from "@/lib/actions/funding"
import { requirePractitionerContext } from "@/lib/auth"
import { pickerRow } from "@/lib/pickers/rows"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { PRIVATE_CLAIM_TYPE_NAME } from "@/lib/funding/referral"
import { and, eq } from "drizzle-orm"
import { claimTypes } from "@/db/schema"
import { db } from "@/lib/db"
import { clientNameOnScreen } from "@/lib/clients/client-name"

export default async function EditFundingApprovalPage({
  params,
}: {
  params: Promise<{ approval_id: string }>
}) {
  const { approval_id: approvalId } = await params
  const context = await requirePractitionerContext()
  const approval = await getFundingApprovalById(approvalId)

  if (!approval) {
    notFound()
  }

  const detailHref = `/funding/approvals/${approvalId}`

  const [
    approvalTypes,
    claims,
    referrer,
    privateClaimType,
    cardData,
  ] = await Promise.all([
    getFundingApprovalTypesForForm(context.practiceId),
    getClaimsForClientDropdown(approval.clientId),
    pickerRow("professional", approval.referrerId, context.practiceId),
    db
      .select({ claimTypeId: claimTypes.claimTypeId })
      .from(claimTypes)
      .where(
        and(
          eq(claimTypes.practiceId, context.practiceId),
          eq(claimTypes.isActive, true),
          eq(claimTypes.claimTypeName, PRIVATE_CLAIM_TYPE_NAME),
        ),
      )
      .limit(1),
    getReferralFundingCardData(approval.clientId),
  ])

  return (
    <AppShell>
      <PageBody page="/funding/approvals/[approval_id]/edit">
        <PageHeader
          page="/funding/approvals/[approval_id]/edit"
          data={{
            clientId: approval.clientId,
            approvalId,
            claimId: approval.claimId ?? undefined,
          }}
          kicker="Edit funding approval"
          title={`${clientNameOnScreen({ firstName: approval.clientFirstName, preferredName: approval.clientPreferredName, lastName: approval.clientLastName })}`}
          summary={approval.approvalTypeName ?? undefined}
        />

        <FundingApprovalForm
          approvalTypes={approvalTypes}
          claims={claims.map((claim) => ({
            claimId: claim.claimId,
            clientId: approval.clientId,
            claimTypeId: claim.claimTypeId,
            claimTypeName: claim.claimTypeName,
            claimTypeCode: claim.claimTypeCode,
            startDate: claim.startDate,
          }))}
          referrer={referrer}
          relationships={cardData.relationships}
          privateClaimTypeId={privateClaimType[0]?.claimTypeId ?? null}
          lockClient
          initialValues={{
            fundingApprovalId: approval.fundingApprovalId,
            clientId: approval.clientId,
            fundingApprovalTypeId: approval.fundingApprovalTypeId,
            claimId: approval.claimId ?? undefined,
            referrerId: approval.referrerId,
            referralDate: approval.referralDate,
            referrerComments: approval.referrerComments,
            referralSource: approval.referralSource,
            referrerRelationshipId: approval.referrerRelationshipId,
            referrerOther: approval.referrerOther,
            startDate: approval.startDate,
            endDate: approval.endDate,
            appointmentsApproved: approval.appointmentsApproved,
            appointmentsAttended: approval.appointmentsAttended,
            approvalStatus: approval.approvalStatus,
            linkedAppointments: approval.linkedAppointments,
          }}
          cancelHref={detailHref}
        />

        <EntityDeleteSection
          kind="funding_approval"
          id={approvalId}
          deleteAction={deleteFundingApproval.bind(
            null,
            approvalId,
            context.practiceId,
          )}
        />
      </PageBody>
    </AppShell>
  )
}
