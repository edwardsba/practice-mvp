import Link from "next/link"
import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { PageHeader } from "@/components/shared/page-header"
import { ProfessionalDetails } from "@/components/contacts/professional-details"
import { Button } from "@/components/ui/button"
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
      <PageHeader
              page="/contacts/professionals/[professional_id]"
              data={{ professionalId, professionalName: displayName }}
              kicker="Professional"
              title={displayName}
              summary={professional.professionName ?? "No profession set"}
              action={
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
