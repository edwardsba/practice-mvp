import Link from "next/link"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { Button } from "@/components/ui/button"
import { getFundingApprovalTypes } from "@/lib/actions/funding"
import { requirePractitionerContext } from "@/lib/auth"

export default async function FundingApprovalTypesPage() {
  const context = await requirePractitionerContext()
  const types = await getFundingApprovalTypes(context.practiceId)

  return (
    <AppShell>
      <PageBody page="/funding/approval-types">
        <PageHeader
          page="/funding/approval-types"
          title="Funding approval types"
          action={
            <Button asChild>
              <Link href="/funding/approval-types/new">
                Add funding approval type
              </Link>
            </Button>
          }
        />

        <RecordList
          page="/funding/approval-types"
          empty="No funding approval types yet."
          columns={[
            { id: "name", label: "Name", part: "name" },
            { id: "claim", label: "Claim type", part: "fact" },
            { id: "sessions", label: "Sessions", part: "hidden" },
            { id: "duration", label: "Duration (months)", part: "hidden" },
          ]}
          items={types.map((type) => ({
            key: type.fundingApprovalTypeId,
            href: `/funding/approval-types/${type.fundingApprovalTypeId}`,
            cells: {
              name: type.name,
              claim: type.claimTypeName ?? "—",
              sessions: type.appointmentsApproved ?? "—",
              duration: type.durationMonths ?? "No limit",
            },
          }))}
        />
      </PageBody>
    </AppShell>
  )
}
