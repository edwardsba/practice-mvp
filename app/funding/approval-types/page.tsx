
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { getFundingApprovalTypes } from "@/lib/actions/funding"
import { requirePractitionerContext } from "@/lib/auth"
import { emptyList } from "@/lib/ui/message-words"
import { panelHref } from "@/lib/navigation/panel-url"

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
            <ButtonRow main={<Button kind="main" href={panelHref("/funding/approval-types", "new-approval-type")}>+ Add funding approval type</Button>} />
          }
        />

        <RecordList
          page="/funding/approval-types"
          empty={emptyList("funding approval types")}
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
