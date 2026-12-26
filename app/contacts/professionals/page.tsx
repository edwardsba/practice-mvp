
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { getProfessionals } from "@/lib/actions/contacts"
import { formatOrganisationAddress } from "@/lib/contacts/format"
import { requirePractitionerContext } from "@/lib/auth"
import { emptyList } from "@/lib/ui/message-words"

export default async function ProfessionalsPage() {
  const context = await requirePractitionerContext()
  const professionals = await getProfessionals(context.practiceId)

  return (
    <AppShell>
      <PageBody page="/contacts/professionals">
        <PageHeader
          page="/contacts/professionals"
          title="Professionals"
          action={
            <ButtonRow main={<Button kind="main" href="/contacts/professionals/new">+ Add professional</Button>} />
          }
        />

        <RecordList
          page="/contacts/professionals"
          empty={emptyList("professionals")}
          columns={[
            { id: "name", label: "Name", part: "name" },
            { id: "profession", label: "Profession", part: "fact" },
            { id: "orgs", label: "Organisation(s)", part: "fact" },
            { id: "address", label: "Address", part: "hidden" },
          ]}
          items={professionals.map((professional) => ({
            key: professional.professionalId,
            href: `/contacts/professionals/${professional.professionalId}`,
            cells: {
              name: `${professional.lastName}, ${professional.firstName}`,
              profession: professional.professionName ?? "—",
              orgs:
                professional.organisations.length === 0
                  ? "—"
                  : professional.organisations
                      .map((org) => org.name)
                      .join(", "),
              address:
                professional.organisations.length === 0
                  ? "—"
                  : professional.organisations
                      .map((org) =>
                        org.streetAddress || org.postalAddress
                          ? formatOrganisationAddress(
                              org.streetAddress,
                              org.postalAddress,
                            )
                          : "",
                      )
                      .filter(Boolean)
                      .join(" · ") || "—",
            },
          }))}
        />
      </PageBody>
    </AppShell>
  )
}
