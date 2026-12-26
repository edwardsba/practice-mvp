import { notFound } from "next/navigation"

import { getActiveClients } from "@/app/clients/actions"
import { ClaimForm } from "@/components/funding/claim-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { getClaimById, getClaimTypes, deleteClaim } from "@/lib/actions/funding"
import { getProfessionalOrganisations } from "@/lib/actions/contacts"
import { requirePractitionerContext } from "@/lib/auth"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { clientNameOnScreen } from "@/lib/clients/client-name"

export default async function EditClaimPage({
  params,
}: {
  params: Promise<{ claim_id: string }>
}) {
  const { claim_id: claimId } = await params
  const context = await requirePractitionerContext()
  const [claim, clients, claimTypes, organisations] = await Promise.all([
    getClaimById(claimId),
    getActiveClients(),
    getClaimTypes(context.practiceId),
    getProfessionalOrganisations(context.practiceId),
  ])

  if (!claim) {
    notFound()
  }

  const detailHref = `/funding/claims/${claimId}`

  return (
    <AppShell>
      <PageBody page="/funding/claims/[claim_id]/edit">
        <PageHeader
          page="/funding/claims/[claim_id]/edit"
          data={{ clientId: claim.clientId, claimId }}
          kicker="Edit claim"
          title={`${clientNameOnScreen({ firstName: claim.clientFirstName, preferredName: claim.clientPreferredName, lastName: claim.clientLastName })}`}
          summary={claim.claimTypeName}
        />

        <ClaimForm
          clients={clients}
          claimTypes={claimTypes.map((type) => ({
            claimTypeId: type.claimTypeId,
            claimTypeName: type.claimTypeName,
            code: type.code,
          }))}
          organisations={organisations.map((org) => ({
            organisationId: org.organisationId,
            organisationName: org.organisationName,
          }))}
          initialValues={{
            claimId: claim.claimId,
            clientId: claim.clientId,
            claimTypeId: claim.claimTypeId,
            medicareCardNumber: claim.medicareCardNumber,
            medicareIrn: claim.medicareIrn,
            medicareExpiry: claim.medicareExpiry,
            insuranceOrganisationId: claim.insuranceOrganisationId,
            insuranceReferenceNumber: claim.insuranceReferenceNumber,
            planManagement: claim.planManagement,
            startDate: claim.startDate,
            endDate: claim.endDate,
          }}
          cancelHref={detailHref}
        />

        <EntityDeleteSection
          kind="claim"
          id={claimId}
          deleteAction={deleteClaim.bind(null, claimId, context.practiceId)}
        />
      </PageBody>
    </AppShell>
  )
}
