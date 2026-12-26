import { ApprovalTypeForm } from "@/components/funding/approval-type-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { getClaimTypes } from "@/lib/actions/funding"
import { getReportTypes } from "@/lib/actions/report-types"
import { requirePractitionerContext } from "@/lib/auth"

export default async function NewFundingApprovalTypePage() {
  const context = await requirePractitionerContext()
  const [claimTypes, reportTypes] = await Promise.all([
    getClaimTypes(context.practiceId),
    getReportTypes(context.practiceId),
  ])

  return (
    <AppShell>
      <PageBody page="/funding/approval-types/new">
        <PageHeader
          page="/funding/approval-types/new"
          title="New funding approval type"
        />

        <ApprovalTypeForm
          practiceId={context.practiceId}
          claimTypes={claimTypes.map((type) => ({
            claimTypeId: type.claimTypeId,
            claimTypeName: type.claimTypeName,
          }))}
          reportTypes={reportTypes}
          cancelHref="/funding/approval-types"
        />
      </PageBody>
    </AppShell>
  )
}
