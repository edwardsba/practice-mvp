import Link from "next/link"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { Button } from "@/components/ui/button"
import { getClaims } from "@/lib/actions/funding"
import { formatDisplayDate } from "@/lib/funding/format"
import { requirePractitionerContext } from "@/lib/auth"
import { clientNameOnScreen } from "@/lib/clients/client-name"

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
            <Button asChild>
              <Link href="/funding/claims/new">Add claim</Link>
            </Button>
          }
        />

        <RecordList
          page="/funding/claims"
          empty="No claims yet."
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
              start: formatDisplayDate(claim.startDate),
              end: formatDisplayDate(claim.endDate),
            },
          }))}
        />
      </PageBody>
    </AppShell>
  )
}
