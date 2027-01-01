import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { getFundingApprovalTypeById } from "@/lib/actions/funding"
import { ApprovalTypeDetails } from "@/components/funding/approval-type-details"
import { panelHref } from "@/lib/navigation/panel-url"
import { requirePractitionerContext } from "@/lib/auth"
import { asTyped } from "@/lib/ui/title-words"

export default async function FundingApprovalTypeDetailPage({
  params,
}: {
  params: Promise<{ type_id: string }>
}) {
  const { type_id: typeId } = await params
  const context = await requirePractitionerContext()
  const type = await getFundingApprovalTypeById(context.practiceId, typeId)

  if (!type) {
    notFound()
  }

  return (
    <AppShell>
      <PageBody page="/funding/approval-types/[type_id]">
        <PageHeader
          page="/funding/approval-types/[type_id]"
          data={{ typeId, typeName: type.name }}
          kicker="Funding approval type"
          title={asTyped(type.name)}
          summary={type.claimTypeName ?? "No claim type set"}
        />

        <ApprovalTypeDetails
          page="/funding/approval-types/[type_id]"
          type={type}
          editHref={panelHref(`/funding/approval-types/${typeId}`, "edit-approval-type", { id: typeId })}
        />
      </PageBody>
    </AppShell>
  )
}
