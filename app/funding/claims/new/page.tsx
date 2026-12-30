import { ClaimForm } from "@/components/funding/claim-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { getClaimTypes } from "@/lib/actions/funding"
import { requirePractitionerContext } from "@/lib/auth"
import { pickerRow } from "@/lib/pickers/rows"

export default async function NewClaimPage({
  searchParams,
}: {
  searchParams: Promise<{ client_id?: string }>
}) {
  const context = await requirePractitionerContext()
  const { client_id: searchParamsClientId } = await searchParams
  const clientId = searchParamsClientId?.trim() || undefined
  const cancelHref = clientId
    ? `/clients/${clientId}/claims`
    : "/funding/claims"
  const [client, claimTypes] = await Promise.all([
    pickerRow("client", clientId, context.practiceId),
    getClaimTypes(context.practiceId),
  ])

  return (
    <AppShell>
      <PageBody page="/funding/claims/new">
        <PageHeader
          page="/funding/claims/new"
          data={{ clientId, queryClientId: clientId }}
          identifyingSearchKeys={["client_id"]}
          title="New claim"
        />

        <ClaimForm
          client={client}
          claimTypes={claimTypes.map((type) => ({
            claimTypeId: type.claimTypeId,
            claimTypeName: type.claimTypeName,
            code: type.code,
          }))}
          initialValues={clientId ? { clientId } : undefined}
          lockClient={Boolean(clientId)}
          cancelHref={cancelHref}
        />
      </PageBody>
    </AppShell>
  )
}
