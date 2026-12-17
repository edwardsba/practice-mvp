import Link from "next/link"
import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { OrganisationDetails } from "@/components/contacts/organisation-details"
import { BackButton } from "@/components/ui/back-button"
import { Button } from "@/components/ui/button"
import { EntityPageHeader } from "@/components/ui/entity-page-header"
import { getProfessionalOrganisationById } from "@/lib/actions/contacts"

export default async function OrganisationDetailPage({
  params,
}: {
  params: Promise<{ organisation_id: string }>
}) {
  const { organisation_id: organisationId } = await params
  const data = await getProfessionalOrganisationById(organisationId)

  if (!data) {
    notFound()
  }

  const { organisation } = data

  return (
    <AppShell>
      <div className="mb-6">
        <BackButton
          page="/contacts/organisations/[organisation_id]"
          data={{ organisationId, organisationName: organisation.organisationName }}
        />
      </div>
      <EntityPageHeader
        kicker="Professional organisation"
        name={organisation.organisationName}
        subheading={organisation.organisationType ?? "No organisation type set"}
        subheadingAction={
          <Button variant="outline" size="sm" asChild>
            <Link href={`/contacts/organisations/${organisationId}/edit`}>
              Edit
            </Link>
          </Button>
        }
      />

      <OrganisationDetails data={data} />
    </AppShell>
  )
}
