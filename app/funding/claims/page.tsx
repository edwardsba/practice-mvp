
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { getClaims } from "@/lib/actions/funding"
import { requirePractitionerContext } from "@/lib/auth"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { emptyList } from "@/lib/ui/message-words"
import { formatDate } from "@/lib/dates/format"
import { panelHref } from "@/lib/navigation/panel-url"

export default async function ClaimsPage() {
  const context = await requirePractitionerContext()
  const claims = await getClaims(context.practiceId)

  return (
    <AppShell>
      <PageBody page="/funding/claims">
        <PageHeader
          page="/funding/claims"
          title="Claims"
          action={
            <ButtonRow main={<Button kind="main" href={panelHref("/funding/claims", "new-claim")}>+ Add claim</Button>} />
          }
        />

        <RecordList
          page="/funding/claims"
          empty={emptyList("claims")}
          columns={[
            { id: "client", label: "Client", part: "name" },
            { id: "type", label: "Claim type", part: "fact" },
            { id: "start", label: "Start date", part: "fact" },
            { id: "end", label: "End date", part: "hidden" },
          ]}
          items={claims.map((claim) => ({
            key: claim.claimId,
            href: `/funding/claims/${claim.claimId}`,
            cells: {
              client: `${clientNameOnScreen({ firstName: claim.clientFirstName, preferredName: claim.clientPreferredName, lastName: claim.clientLastName })}`,
              type: claim.claimTypeName,
              start: formatDate(claim.startDate) || "—",
              end: formatDate(claim.endDate) || "—",
            },
          }))}
        />
      </PageBody>
    </AppShell>
  )
}
