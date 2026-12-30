import { AppShell } from "@/components/app-shell"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { FindList } from "@/components/shared/record-list"
import { findList } from "@/lib/lists/find-lists"
import { LIST_SHOWN } from "@/lib/lists/shown"
import { panelHref } from "@/lib/navigation/panel-url"

export default async function FundingApprovalsPage() {
  const first = await findList("fundingApprovals", { count: LIST_SHOWN })

  return (
    <AppShell>
      <PageBody page="/funding/approvals">
        <PageHeader
          page="/funding/approvals"
          title="Funding approvals"
          action={
            <ButtonRow main={<Button kind="main" href={panelHref("/funding/approvals", "new-funding-approval")}>+ Add funding approval</Button>} />
          }
        />
        <FindList first={first} />
      </PageBody>
    </AppShell>
  )
}
