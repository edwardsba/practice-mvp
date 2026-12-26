import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { ClaimTypesManager } from "@/components/funding/claim-types-manager"
import { getClaimTypes } from "@/lib/actions/funding"
import { requirePractitionerContext } from "@/lib/auth"

export default async function ClaimTypesPage() {
  const context = await requirePractitionerContext()
  const claimTypes = await getClaimTypes(context.practiceId)

  return (
    <AppShell>
      <PageBody page="/funding/claim-types">
        <PageHeader page="/funding/claim-types" title="Claim types" />

        <ClaimTypesManager
          practiceId={context.practiceId}
          claimTypes={claimTypes.map((type) => ({
            claimTypeId: type.claimTypeId,
            claimTypeName: type.claimTypeName,
          }))}
        />
      </PageBody>
    </AppShell>
  )
}
