import Link from "next/link"
import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { PageHeader } from "@/components/shared/page-header"
import { OrganisationDetails } from "@/components/contacts/organisation-details"
import { Button } from "@/components/ui/button"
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
      <PageHeader
              page="/contacts/organisations/[organisation_id]"
              data={{ organisationId, organisationName: organisation.organisationName }}
              kicker="Professional organisation"
              title={organisation.organisationName}
              summary={organisation.organisationType ?? "No organisation type set"}
              action={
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
