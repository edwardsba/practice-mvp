import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { ProfessionalDetails } from "@/components/contacts/professional-details"
import { getProfessionalById } from "@/lib/actions/contacts"
import { professionalName } from "@/lib/client-background/professionals"
import { panelHref } from "@/lib/navigation/panel-url"
import { asTyped } from "@/lib/ui/title-words"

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
  const displayName = professionalName(professional)

  return (
    <AppShell>
      <PageBody page="/contacts/professionals/[professional_id]">
        <PageHeader
          page="/contacts/professionals/[professional_id]"
          data={{ professionalId, professionalName: displayName }}
          kicker="Professional"
          title={asTyped(displayName)}
          summary={professional.professionName ?? "No profession set"}
        />

        <ProfessionalDetails
          data={data}
          page="/contacts/professionals/[professional_id]"
          editHref={panelHref(`/contacts/professionals/${professionalId}`, "edit-professional", { id: professionalId })}
        />
      </PageBody>
    </AppShell>
  )
}
