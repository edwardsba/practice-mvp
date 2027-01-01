import { notFound } from "next/navigation"

import { ClaimsFundingPage } from "@/components/funding/claims-funding-page"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { loadClaimsPageForClient } from "@/lib/funding/load-claims-page"
import { loadFundingClient } from "@/lib/record-panels/load"
import { asTyped } from "@/lib/ui/title-words"

export default async function ClientClaimsPage({
  params,
}: {
  params: Promise<{ client_id: string }>
}) {
  const { client_id: clientId } = await params

  const [loaded, { relationships }] = await Promise.all([
    loadClaimsPageForClient(clientId),
    loadFundingClient(clientId),
  ])

  if (!loaded) {
    notFound()
  }

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/claims">
        <PageHeader
          page="/clients/[client_id]/claims"
          data={{ clientId, clientName: loaded.clientName }}
          kicker="Claims, referrals and funding"
          title={asTyped(loaded.clientName)}
        />

        <ClaimsFundingPage
          clientId={clientId}
          model={loaded.model}
          relationships={relationships}
        />
      </PageBody>
    </AppShell>
  )
}
