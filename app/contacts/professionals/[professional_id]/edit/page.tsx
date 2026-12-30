import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { ProfessionalForm } from "@/components/contacts/professional-form"
import {
  getProfessionalById,
  getProfessions,
  saveProfessionalAction,
  deleteProfessional,
} from "@/lib/actions/contacts"
import { formatProfessionalName } from "@/lib/contacts/format"
import { requirePractitionerContext } from "@/lib/auth"
import { pickerRow } from "@/lib/pickers/rows"
import { EntityDeleteSection } from "@/components/entity-delete-section"

export default async function EditProfessionalPage({
  params,
}: {
  params: Promise<{ professional_id: string }>
}) {
  const { professional_id: professionalId } = await params
  const context = await requirePractitionerContext()

  const [data, professions] = await Promise.all([
    getProfessionalById(professionalId),
    getProfessions(context.practiceId),
  ])

  if (!data) {
    notFound()
  }

  const organisations = (
    await Promise.all(
      data.organisationLinks.map((link) =>
        pickerRow("organisation", link.organisationId, context.practiceId)
      )
    )
  ).filter((row) => row !== null)

  const displayName = formatProfessionalName(
    data.professional.title,
    data.professional.firstName,
    data.professional.lastName,
  )

  return (
    <AppShell>
      <PageBody page="/contacts/professionals/[professional_id]/edit">
        <PageHeader
          page="/contacts/professionals/[professional_id]/edit"
          data={{ professionalId, professionalName: displayName }}
          kicker="Edit professional"
          title={displayName}
        />

        <ProfessionalForm
          action={saveProfessionalAction.bind(
            null,
            context.practiceId,
            professionalId,
          )}
          professions={professions}
          organisations={organisations}
          initialValues={{
            title: data.professional.title,
            firstName: data.professional.firstName,
            lastName: data.professional.lastName,
            professionId: data.professional.professionId,
            organisationLinks: data.organisationLinks.map((link) => ({
              linkId: link.linkId,
              organisationId: link.organisationId,
              medicareProviderNumber: link.medicareProviderNumber,
              directPhone: link.directPhone,
              directEmail: link.directEmail,
              directSecureMessaging: link.directSecureMessaging,
            })),
          }}
          cancelHref={`/contacts/professionals/${professionalId}`}
        />

        <EntityDeleteSection
          kind="professional"
          id={professionalId}
          deleteAction={deleteProfessional.bind(
            null,
            professionalId,
            context.practiceId,
          )}
        />
      </PageBody>
    </AppShell>
  )
}
