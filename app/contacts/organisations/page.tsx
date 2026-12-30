
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { getProfessionalOrganisations } from "@/lib/actions/contacts"
import { formatOrganisationAddress } from "@/lib/contacts/format"
import { requirePractitionerContext } from "@/lib/auth"
import { emptyList } from "@/lib/ui/message-words"
import { panelHref } from "@/lib/navigation/panel-url"

export default async function OrganisationsPage() {
  const context = await requirePractitionerContext()
  const organisations = await getProfessionalOrganisations(context.practiceId)

  return (
    <AppShell>
      <PageBody page="/contacts/organisations">
        <PageHeader
          page="/contacts/organisations"
          title="Professional organisations"
          action={
            <ButtonRow main={<Button kind="main" href={panelHref("/contacts/organisations", "new-organisation")}>+ Add organisation</Button>} />
          }
        />

        <RecordList
          page="/contacts/organisations"
          empty={emptyList("organisations")}
          columns={[
            { id: "name", label: "Name", part: "name" },
            { id: "type", label: "Organisation type", part: "fact" },
            { id: "address", label: "Address", part: "hidden" },
          ]}
          items={organisations.map((organisation) => ({
            key: organisation.organisationId,
            href: `/contacts/organisations/${organisation.organisationId}`,
            cells: {
              name: organisation.organisationName,
              type: organisation.organisationType ?? "—",
              address: formatOrganisationAddress(
                organisation.streetAddress,
                organisation.postalAddress,
              ),
            },
          }))}
        />
      </PageBody>
    </AppShell>
  )
}
