import Link from "next/link"
import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { ProfessionalDetails } from "@/components/contacts/professional-details"
import { BackButton } from "@/components/ui/back-button"
import { Button } from "@/components/ui/button"
import { EntityPageHeader } from "@/components/ui/entity-page-header"
import { getProfessionalById } from "@/lib/actions/contacts"
import { formatProfessionalName } from "@/lib/contacts/format"

export default async function ProfessionalDetailPage({
  params,
}: {
  params: Promise<{ professional_id: string }>
}) {
  const { professional_id: professionalId } = await params
  const data = await getProfessionalById(professionalId)

  if (!data) {
    notFound()
  }

  const { professional } = data
  const displayName = formatProfessionalName(
    professional.title,
    professional.firstName,
    professional.lastName
  )

  return (
    <AppShell>
      <div className="mb-6">
        <BackButton
          page="/contacts/professionals/[professional_id]"
          data={{ professionalId, professionalName: displayName }}
        />
      </div>
      <EntityPageHeader
        kicker="Professional"
        name={displayName}
        subheading={professional.professionName ?? "No profession set"}
        subheadingAction={
          <Button variant="outline" size="sm" asChild>
            <Link href={`/contacts/professionals/${professionalId}/edit`}>
              Edit
            </Link>
          </Button>
        }
      />

      <ProfessionalDetails data={data} />
    </AppShell>
  )
}
