import { FundingApprovalForm } from "@/components/funding/funding-approval-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import {
  getClaimById,
  getClaims,
  getClaimsForClientDropdown,
  getFundingApprovalTypesForForm,
  getReferralFundingCardData,
} from "@/lib/actions/funding"
import { requirePractitionerContext } from "@/lib/auth"
import { PRIVATE_CLAIM_TYPE_NAME } from "@/lib/funding/referral"
import { and, eq } from "drizzle-orm"
import { claimTypes } from "@/db/schema"
import { db } from "@/lib/db"

export default async function NewFundingApprovalPage({
  searchParams,
}: {
  searchParams: Promise<{
    client_id?: string
    clientId?: string
    claim_id?: string
    claimId?: string
    kind?: string
  }>
}) {
  const context = await requirePractitionerContext()
  const {
    client_id: clientIdSnake,
    clientId: clientIdCamel,
    claim_id: claimIdSnake,
    claimId: claimIdCamel,
    kind,
  } = await searchParams

  const claimIdParam = claimIdSnake ?? claimIdCamel

  const claimFromParam = claimIdParam ? await getClaimById(claimIdParam) : null

  const initialClientId =
    clientIdSnake ?? clientIdCamel ?? claimFromParam?.clientId ?? undefined
  const initialClaimId = claimFromParam?.claimId ?? undefined
  const cancelHref = initialClaimId
    ? `/funding/claims/${initialClaimId}`
    : "/funding/approvals"

  const [
    approvalTypes,
    allClaims,
    clientClaims,
    privateClaimType,
    clientCardData,
  ] = await Promise.all([
    getFundingApprovalTypesForForm(context.practiceId),
    initialClientId ? Promise.resolve([]) : getClaims(context.practiceId),
    initialClientId
      ? getClaimsForClientDropdown(initialClientId)
      : Promise.resolve([]),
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
    initialClientId
      ? getReferralFundingCardData(initialClientId)
      : Promise.resolve(null),
  ])

  const claims = initialClientId
    ? clientClaims.map((claim) => ({
        claimId: claim.claimId,
        clientId: initialClientId,
        claimTypeId: claim.claimTypeId,
        claimTypeName: claim.claimTypeName,
        claimTypeCode: claim.claimTypeCode,
        startDate: claim.startDate,
      }))
    : allClaims.map((claim) => ({
        claimId: claim.claimId,
        clientId: claim.clientId,
        claimTypeId: claim.claimTypeId,
        claimTypeName: claim.claimTypeName,
        claimTypeCode: claim.claimTypeCode,
        startDate: claim.startDate,
      }))

  const heading =
    kind?.trim().toLowerCase() === "referral"
      ? "New referral"
      : "New funding approval"

  return (
    <AppShell>
      <PageBody page="/funding/approvals/new">
        <PageHeader
          page="/funding/approvals/new"
          data={{
            clientId: initialClientId,
            queryClientId: initialClientId,
            claimId: initialClaimId,
          }}
          identifyingSearchKeys={[
            "claimId",
            "claim_id",
            "clientId",
            "client_id",
          ]}
          title={heading}
        />

        <FundingApprovalForm
          approvalTypes={approvalTypes}
          claims={claims}
          relationships={clientCardData?.relationships ?? []}
          privateClaimTypeId={privateClaimType[0]?.claimTypeId ?? null}
          lockClient={Boolean(initialClientId)}
          initialKind={kind}
          initialValues={
            initialClientId || initialClaimId
              ? {
                  clientId: initialClientId,
                  claimId: initialClaimId,
                }
              : undefined
          }
          cancelHref={cancelHref}
        />
      </PageBody>
    </AppShell>
  )
}
